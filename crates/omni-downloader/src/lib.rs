use futures_util::StreamExt;
use omni_core::{sha256_file, OmniError};
use reqwest::header::{ACCEPT_RANGES, CONTENT_DISPOSITION, CONTENT_LENGTH, CONTENT_RANGE, CONTENT_TYPE, RANGE};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Instant;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

const MULTISTREAM_MIN_BYTES: u64 = 256 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProbeInfo {
    pub url: String,
    pub file_name: String,
    pub content_length: Option<u64>,
    pub accept_ranges: bool,
    pub content_type: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    pub job_id: String,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub speed_bps: f64,
    pub percent: f32,
    pub active_connections: u8,
    pub stage: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadResult {
    pub url: String,
    pub output_path: String,
    pub total_bytes: u64,
    pub sha256: String,
    pub elapsed_ms: u64,
    pub used_multistream: bool,
}

fn build_client() -> Result<Client, OmniError> {
    Client::builder()
        .user_agent("OmniForge/0.1 (Rust Multi-Stream Downloader)")
        .build()
        .map_err(|e| OmniError::Processing {
            message: format!("Failed to build HTTP client: {e}"),
        })
}

fn guess_file_name(url: &str, content_disposition: Option<&str>) -> String {
    if let Some(cd) = content_disposition {
        for part in cd.split(';') {
            let p = part.trim();
            if let Some(val) = p.strip_prefix("filename=") {
                let cleaned = val.trim_matches('"').trim_matches('\'').trim();
                if !cleaned.is_empty() {
                    return cleaned.to_string();
                }
            }
        }
    }
    let without_query = url.split(['?', '#']).next().unwrap_or(url);
    let candidate = without_query.rsplit('/').next().unwrap_or("download.bin");
    if candidate.is_empty() || !candidate.contains('.') && candidate.len() > 64 {
        "download.bin".to_string()
    } else {
        candidate.to_string()
    }
}

fn parse_total_from_content_range(value: &str) -> Option<u64> {
    let total_part = value.rsplit('/').next()?.trim();
    if total_part == "*" {
        return None;
    }
    total_part.parse::<u64>().ok()
}

pub async fn probe_url(url: &str) -> Result<ProbeInfo, OmniError> {
    let trimmed = url.trim();
    if !trimmed.starts_with("http://") && !trimmed.starts_with("https://") {
        return Err(OmniError::InvalidInput {
            message: "URL must start with http:// or https://".into(),
        });
    }

    let client = build_client()?;
    let mut content_length = None;
    let mut accept_ranges = false;
    let mut content_type = None;
    let mut cd = None;

    if let Ok(resp) = client.head(trimmed).send().await {
        if resp.status().is_success() {
            content_length = resp
                .headers()
                .get(CONTENT_LENGTH)
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.parse::<u64>().ok());
            accept_ranges = resp
                .headers()
                .get(ACCEPT_RANGES)
                .and_then(|v| v.to_str().ok())
                .map(|s| s.eq_ignore_ascii_case("bytes"))
                .unwrap_or(false);
            content_type = resp
                .headers()
                .get(CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .map(str::to_string);
            cd = resp
                .headers()
                .get(CONTENT_DISPOSITION)
                .and_then(|v| v.to_str().ok())
                .map(str::to_string);
        }
    }

    // Fallback: probe with a 1-byte Range GET when HEAD omits length or is rejected (405/403)
    if content_length.is_none() || !accept_ranges {
        if let Ok(resp) = client.get(trimmed).header(RANGE, "bytes=0-0").send().await {
            if resp.status().as_u16() == 206 {
                accept_ranges = true;
                if let Some(cr) = resp.headers().get(CONTENT_RANGE).and_then(|v| v.to_str().ok()) {
                    content_length = parse_total_from_content_range(cr).or(content_length);
                }
            } else if resp.status().is_success() && content_length.is_none() {
                content_length = resp
                    .headers()
                    .get(CONTENT_LENGTH)
                    .and_then(|v| v.to_str().ok())
                    .and_then(|s| s.parse::<u64>().ok());
            }
            if content_type.is_none() {
                content_type = resp
                    .headers()
                    .get(CONTENT_TYPE)
                    .and_then(|v| v.to_str().ok())
                    .map(str::to_string);
            }
            if cd.is_none() {
                cd = resp
                    .headers()
                    .get(CONTENT_DISPOSITION)
                    .and_then(|v| v.to_str().ok())
                    .map(str::to_string);
            }
        }
    }

    Ok(ProbeInfo {
        url: trimmed.to_string(),
        file_name: guess_file_name(trimmed, cd.as_deref()),
        content_length,
        accept_ranges,
        content_type,
    })
}

fn part_path(base: &Path, suffix: &str) -> PathBuf {
    let mut s = base.as_os_str().to_os_string();
    s.push(suffix);
    PathBuf::from(s)
}

pub async fn download_file<F>(
    job_id: &str,
    url: &str,
    output_path: &Path,
    connections: u8,
    cancel_flag: Arc<AtomicBool>,
    on_progress: F,
) -> Result<DownloadResult, OmniError>
where
    F: Fn(DownloadProgress) + Send + Sync + 'static,
{
    let start = Instant::now();
    let probe = probe_url(url).await?;
    let client = build_client()?;
    let conns = connections.clamp(1, 8);
    let on_progress = Arc::new(on_progress);

    if let Some(parent) = output_path.parent() {
        if !parent.as_os_str().is_empty() {
            tokio::fs::create_dir_all(parent).await?;
        }
    }

    let use_multistream =
        probe.accept_ranges && probe.content_length.unwrap_or(0) >= MULTISTREAM_MIN_BYTES && conns > 1;

    let final_part = part_path(output_path, ".part");

    if use_multistream {
        let total = probe.content_length.unwrap();
        let chunk_size = total / conns as u64;
        let downloaded = Arc::new(AtomicU64::new(0));
        let mut chunk_paths = Vec::with_capacity(conns as usize);
        let mut handles = Vec::with_capacity(conns as usize);

        for idx in 0..conns {
            let range_start = idx as u64 * chunk_size;
            let range_end = if idx == conns - 1 {
                total - 1
            } else {
                (idx as u64 + 1) * chunk_size - 1
            };
            let chunk_file = part_path(output_path, &format!(".part.{idx}"));
            chunk_paths.push(chunk_file.clone());

            let client_c = client.clone();
            let url_c = url.to_string();
            let job_c = job_id.to_string();
            let cancel_c = cancel_flag.clone();
            let dl_c = downloaded.clone();
            let cb_c = on_progress.clone();

            handles.push(tokio::spawn(async move {
                let resp = client_c
                    .get(&url_c)
                    .header(RANGE, format!("bytes={range_start}-{range_end}"))
                    .send()
                    .await
                    .map_err(|e| OmniError::Processing {
                        message: format!("Segment {idx} request failed: {e}"),
                    })?;

                if resp.status().as_u16() != 206 {
                    return Err(OmniError::Processing {
                        message: format!(
                            "Server returned {} instead of 206 for segment {idx}",
                            resp.status()
                        ),
                    });
                }

                let mut file = tokio::fs::File::create(&chunk_file).await?;
                let mut stream = resp.bytes_stream();
                let mut local_report: u64 = 0;

                while let Some(chunk) = stream.next().await {
                    if cancel_c.load(Ordering::Relaxed) {
                        return Err(OmniError::Cancelled);
                    }
                    let bytes = chunk.map_err(|e| OmniError::Processing {
                        message: format!("Segment {idx} read error: {e}"),
                    })?;
                    file.write_all(&bytes).await?;
                    let global_now = dl_c.fetch_add(bytes.len() as u64, Ordering::Relaxed) + bytes.len() as u64;
                    local_report += bytes.len() as u64;
                    if local_report >= 64 * 1024 || global_now >= total {
                        local_report = 0;
                        let elapsed = start.elapsed().as_secs_f64().max(0.001);
                        cb_c(DownloadProgress {
                            job_id: job_c.clone(),
                            downloaded_bytes: global_now,
                            total_bytes: Some(total),
                            speed_bps: global_now as f64 / elapsed,
                            percent: (global_now as f32 / total as f32 * 100.0).min(100.0),
                            active_connections: conns,
                            stage: "downloading".into(),
                        });
                    }
                }
                file.flush().await?;
                Ok::<(), OmniError>(())
            }));
        }

        let mut first_err: Option<OmniError> = None;
        for h in handles {
            match h.await {
                Ok(Ok(())) => {}
                Ok(Err(e)) => {
                    cancel_flag.store(true, Ordering::Relaxed);
                    if first_err.is_none() {
                        first_err = Some(e);
                    }
                }
                Err(e) => {
                    cancel_flag.store(true, Ordering::Relaxed);
                    if first_err.is_none() {
                        first_err = Some(OmniError::Processing {
                            message: format!("Download worker panicked: {e}"),
                        });
                    }
                }
            }
        }

        if let Some(err) = first_err {
            for p in &chunk_paths {
                let _ = tokio::fs::remove_file(p).await;
            }
            return Err(err);
        }

        on_progress(DownloadProgress {
            job_id: job_id.to_string(),
            downloaded_bytes: total,
            total_bytes: Some(total),
            speed_bps: total as f64 / start.elapsed().as_secs_f64().max(0.001),
            percent: 100.0,
            active_connections: 0,
            stage: "merging".into(),
        });

        // Merge segments sequentially into final .part file
        let mut merged = tokio::fs::File::create(&final_part).await?;
        let mut buf = vec![0u8; 64 * 1024];
        for p in &chunk_paths {
            let mut seg = tokio::fs::File::open(p).await?;
            loop {
                let n = seg.read(&mut buf).await?;
                if n == 0 {
                    break;
                }
                merged.write_all(&buf[..n]).await?;
            }
            drop(seg);
            let _ = tokio::fs::remove_file(p).await;
        }
        merged.flush().await?;
        drop(merged);
    } else {
        let resp = client.get(url).send().await.map_err(|e| OmniError::Processing {
            message: format!("Download request failed: {e}"),
        })?;
        if !resp.status().is_success() {
            return Err(OmniError::Processing {
                message: format!("Server returned HTTP {}", resp.status()),
            });
        }
        let total = resp
            .headers()
            .get(CONTENT_LENGTH)
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.parse::<u64>().ok())
            .or(probe.content_length);

        let mut file = tokio::fs::File::create(&final_part).await?;
        let mut stream = resp.bytes_stream();
        let mut downloaded: u64 = 0;

        while let Some(chunk) = stream.next().await {
            if cancel_flag.load(Ordering::Relaxed) {
                drop(file);
                let _ = tokio::fs::remove_file(&final_part).await;
                return Err(OmniError::Cancelled);
            }
            let bytes = chunk.map_err(|e| OmniError::Processing {
                message: format!("Stream read error: {e}"),
            })?;
            file.write_all(&bytes).await?;
            downloaded += bytes.len() as u64;
            let elapsed = start.elapsed().as_secs_f64().max(0.001);
            let percent = total
                .map(|t| if t > 0 { (downloaded as f32 / t as f32 * 100.0).min(100.0) } else { 0.0 })
                .unwrap_or(0.0);
            on_progress(DownloadProgress {
                job_id: job_id.to_string(),
                downloaded_bytes: downloaded,
                total_bytes: total,
                speed_bps: downloaded as f64 / elapsed,
                percent,
                active_connections: 1,
                stage: "downloading".into(),
            });
        }
        file.flush().await?;
        drop(file);
    }

    let total_bytes = tokio::fs::metadata(&final_part).await?.len();
    let sha_path = final_part.clone();
    let sha256 = tokio::task::spawn_blocking(move || sha256_file(&sha_path))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("SHA-256 worker failed: {e}"),
        })??;

    // Atomic replace on destination path
    if output_path.exists() {
        let _ = tokio::fs::remove_file(output_path).await;
    }
    tokio::fs::rename(&final_part, output_path).await?;

    on_progress(DownloadProgress {
        job_id: job_id.to_string(),
        downloaded_bytes: total_bytes,
        total_bytes: Some(total_bytes),
        speed_bps: total_bytes as f64 / start.elapsed().as_secs_f64().max(0.001),
        percent: 100.0,
        active_connections: 0,
        stage: "completed".into(),
    });

    Ok(DownloadResult {
        url: url.to_string(),
        output_path: output_path.display().to_string(),
        total_bytes,
        sha256,
        elapsed_ms: start.elapsed().as_millis() as u64,
        used_multistream: use_multistream,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use omni_core::sha256_bytes;
    use tokio::net::TcpListener;

    async fn spawn_mock_server(payload: Vec<u8>, support_ranges: bool) -> (String, tokio::task::JoinHandle<()>) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let url = format!("http://127.0.0.1:{}/sample.bin", addr.port());

        let handle = tokio::spawn(async move {
            loop {
                let Ok((mut socket, _)) = listener.accept().await else { break };
                let data = payload.clone();
                tokio::spawn(async move {
                    let mut req_buf = vec![0u8; 2048];
                    let Ok(n) = socket.read(&mut req_buf).await else { return };
                    if n == 0 { return; }
                    let req = String::from_utf8_lossy(&req_buf[..n]);
                    let first_line = req.lines().next().unwrap_or("");
                    let is_head = first_line.starts_with("HEAD ");
                    let range_hdr = req
                        .lines()
                        .find(|l| l.to_ascii_lowercase().starts_with("range:"))
                        .and_then(|l| l.split_once(':').map(|(_, v)| v.trim().to_string()));

                    if support_ranges {
                        if let Some(rv) = range_hdr {
                            if let Some(spec) = rv.strip_prefix("bytes=") {
                                let mut parts = spec.split('-');
                                let s: usize = parts.next().unwrap_or("0").parse().unwrap_or(0);
                                let e: usize = parts
                                    .next()
                                    .and_then(|v| if v.is_empty() { None } else { v.parse().ok() })
                                    .unwrap_or(data.len() - 1)
                                    .min(data.len() - 1);
                                let slice = &data[s..=e];
                                let hdr = format!(
                                    "HTTP/1.1 206 Partial Content\r\nAccept-Ranges: bytes\r\nContent-Range: bytes {s}-{e}/{}\r\nContent-Length: {}\r\nContent-Type: application/octet-stream\r\nConnection: close\r\n\r\n",
                                    data.len(),
                                    slice.len()
                                );
                                let _ = socket.write_all(hdr.as_bytes()).await;
                                if !is_head {
                                    let _ = socket.write_all(slice).await;
                                }
                                return;
                            }
                        }
                    }

                    let ar = if support_ranges { "Accept-Ranges: bytes\r\n" } else { "" };
                    let hdr = format!(
                        "HTTP/1.1 200 OK\r\n{ar}Content-Length: {}\r\nContent-Type: application/octet-stream\r\nConnection: close\r\n\r\n",
                        data.len()
                    );
                    let _ = socket.write_all(hdr.as_bytes()).await;
                    if !is_head {
                        let _ = socket.write_all(&data).await;
                    }
                });
            }
        });

        (url, handle)
    }

    #[tokio::test]
    async fn test_multistream_range_download_matches_sha256() {
        let payload: Vec<u8> = (0..(512 * 1024)).map(|i| (i % 251) as u8).collect();
        let expected_sha = sha256_bytes(&payload);
        let (url, server) = spawn_mock_server(payload, true).await;

        let out = std::env::temp_dir().join(format!("omniforge-dl-multi-{}.bin", uuid::Uuid::new_v4()));
        let res = download_file("job-1", &url, &out, 4, Arc::new(AtomicBool::new(false)), |_| {})
            .await
            .unwrap();

        assert!(res.used_multistream);
        assert_eq!(res.total_bytes, 512 * 1024);
        assert_eq!(res.sha256, expected_sha);

        server.abort();
        let _ = std::fs::remove_file(&out);
    }

    #[tokio::test]
    async fn test_single_stream_fallback_without_ranges() {
        let payload: Vec<u8> = (0..(128 * 1024)).map(|i| ((i * 7) % 256) as u8).collect();
        let expected_sha = sha256_bytes(&payload);
        let (url, server) = spawn_mock_server(payload, false).await;

        let out = std::env::temp_dir().join(format!("omniforge-dl-single-{}.bin", uuid::Uuid::new_v4()));
        let res = download_file("job-2", &url, &out, 4, Arc::new(AtomicBool::new(false)), |_| {})
            .await
            .unwrap();

        assert!(!res.used_multistream);
        assert_eq!(res.total_bytes, 128 * 1024);
        assert_eq!(res.sha256, expected_sha);

        server.abort();
        let _ = std::fs::remove_file(&out);
    }
}
