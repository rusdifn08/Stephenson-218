use omni_core::{sha256_file, validate_archive_entry_path, OmniError};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::net::{Ipv4Addr, SocketAddr};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream, UdpSocket};
use tokio::task::JoinHandle;
use uuid::Uuid;

pub const LOCALSEND_MULTICAST_ADDR: &str = "224.0.0.167";
pub const LOCALSEND_DEFAULT_PORT: u16 = 53317;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PeerInfo {
    pub fingerprint: String,
    pub alias: String,
    pub device_model: String,
    pub device_type: String,
    pub ip: String,
    pub port: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReceivedFileRecord {
    pub file_name: String,
    pub saved_path: String,
    pub size_bytes: u64,
    pub sha256: String,
    pub received_at_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReceiverStatus {
    pub running: bool,
    pub alias: String,
    pub port: u16,
    pub local_ip: String,
    pub save_dir: String,
    pub received_files: Vec<ReceivedFileRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransferResult {
    pub peer: String,
    pub file_name: String,
    pub size_bytes: u64,
    pub sha256: String,
    pub verified: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct MulticastAnnounce {
    alias: String,
    fingerprint: String,
    device_model: String,
    device_type: String,
    port: u16,
    protocol: String,
    announce: bool,
}

pub struct LocalSendReceiver {
    pub alias: String,
    pub fingerprint: String,
    pub port: u16,
    pub save_dir: PathBuf,
    received: Arc<Mutex<Vec<ReceivedFileRecord>>>,
    tcp_task: JoinHandle<()>,
    udp_task: Option<JoinHandle<()>>,
}

impl LocalSendReceiver {
    pub fn status(&self) -> ReceiverStatus {
        let received_files = self
            .received
            .lock()
            .map(|v| v.clone())
            .unwrap_or_default();
        ReceiverStatus {
            running: true,
            alias: self.alias.clone(),
            port: self.port,
            local_ip: detect_local_ip(),
            save_dir: self.save_dir.display().to_string(),
            received_files,
        }
    }

    pub fn stop(self) {
        self.tcp_task.abort();
        if let Some(udp) = self.udp_task {
            udp.abort();
        }
    }
}

pub fn detect_local_ip() -> String {
    if let Ok(sock) = std::net::UdpSocket::bind("0.0.0.0:0") {
        if sock.connect("8.8.8.8:80").is_ok() {
            if let Ok(addr) = sock.local_addr() {
                return addr.ip().to_string();
            }
        }
    }
    "127.0.0.1".to_string()
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn sanitize_incoming_filename(raw: &str) -> String {
    let base = raw.rsplit(['/', '\\']).next().unwrap_or("received.bin").trim();
    if base.is_empty() {
        return "received.bin".to_string();
    }
    validate_archive_entry_path(Path::new(base))
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|_| "received.bin".to_string())
}

fn parse_headers(header_block: &str) -> (String, String, HashMap<String, String>) {
    let mut lines = header_block.split("\r\n");
    let first = lines.next().unwrap_or("");
    let mut parts = first.split_whitespace();
    let method = parts.next().unwrap_or("").to_string();
    let path = parts.next().unwrap_or("/").to_string();

    let mut headers = HashMap::new();
    for line in lines {
        if let Some((k, v)) = line.split_once(':') {
            headers.insert(k.trim().to_ascii_lowercase(), v.trim().to_string());
        }
    }
    (method, path, headers)
}

async fn write_json_response(stream: &mut TcpStream, status: &str, body: &serde_json::Value) {
    let text = serde_json::to_string(body).unwrap_or_else(|_| "{}".into());
    let resp = format!(
        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{text}",
        text.len()
    );
    let _ = stream.write_all(resp.as_bytes()).await;
}

async fn handle_client(
    mut stream: TcpStream,
    alias: String,
    fingerprint: String,
    port: u16,
    save_dir: PathBuf,
    received: Arc<Mutex<Vec<ReceivedFileRecord>>>,
) {
    let mut buf = Vec::with_capacity(8192);
    let mut tmp = [0u8; 4096];
    let header_end = loop {
        match stream.read(&mut tmp).await {
            Ok(0) => return,
            Ok(n) => {
                buf.extend_from_slice(&tmp[..n]);
                if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                    break pos;
                }
                if buf.len() > 64 * 1024 {
                    return;
                }
            }
            Err(_) => return,
        }
    };

    let header_str = String::from_utf8_lossy(&buf[..header_end]).to_string();
    let body_prefix = buf[header_end + 4..].to_vec();
    let (method, path, headers) = parse_headers(&header_str);

    if method == "GET" && path.starts_with("/api/localsend/v2/info") {
        let info = serde_json::json!({
            "alias": alias,
            "fingerprint": fingerprint,
            "deviceModel": std::env::consts::OS,
            "deviceType": if cfg!(any(target_os = "android", target_os = "ios")) { "mobile" } else { "desktop" },
            "port": port,
            "protocol": "http",
        });
        write_json_response(&mut stream, "200 OK", &info).await;
        return;
    }

    if method == "POST" && path.starts_with("/api/localsend/v2/upload") {
        let content_length: u64 = headers
            .get("content-length")
            .and_then(|v| v.parse().ok())
            .unwrap_or(0);
        let raw_name = headers
            .get("x-omniforge-filename")
            .map(|s| s.as_str())
            .unwrap_or("received.bin");
        let expected_sha = headers.get("x-omniforge-sha256").cloned();
        let file_name = sanitize_incoming_filename(raw_name);

        if std::fs::create_dir_all(&save_dir).is_err() {
            write_json_response(
                &mut stream,
                "500 Internal Server Error",
                &serde_json::json!({ "ok": false, "error": "Cannot create save_dir" }),
            )
            .await;
            return;
        }

        let part_path = save_dir.join(format!(".{file_name}.{}.part", Uuid::new_v4()));
        let mut out_file = match tokio::fs::File::create(&part_path).await {
            Ok(f) => f,
            Err(_) => {
                write_json_response(
                    &mut stream,
                    "500 Internal Server Error",
                    &serde_json::json!({ "ok": false, "error": "Cannot create temp file" }),
                )
                .await;
                return;
            }
        };

        let mut written: u64 = 0;
        let take = (body_prefix.len() as u64).min(content_length) as usize;
        if take > 0 && out_file.write_all(&body_prefix[..take]).await.is_err() {
            let _ = tokio::fs::remove_file(&part_path).await;
            return;
        }
        written += take as u64;

        let mut chunk = vec![0u8; 32 * 1024];
        while written < content_length {
            let rem = (content_length - written).min(chunk.len() as u64) as usize;
            match stream.read(&mut chunk[..rem]).await {
                Ok(0) => break,
                Ok(n) => {
                    if out_file.write_all(&chunk[..n]).await.is_err() {
                        let _ = tokio::fs::remove_file(&part_path).await;
                        return;
                    }
                    written += n as u64;
                }
                Err(_) => {
                    let _ = tokio::fs::remove_file(&part_path).await;
                    return;
                }
            }
        }
        let _ = out_file.flush().await;
        drop(out_file);

        let sha_path = part_path.clone();
        let actual_sha = match tokio::task::spawn_blocking(move || sha256_file(&sha_path)).await {
            Ok(Ok(s)) => s,
            _ => {
                let _ = tokio::fs::remove_file(&part_path).await;
                return;
            }
        };

        if let Some(exp) = expected_sha {
            if exp.trim().to_ascii_lowercase() != actual_sha {
                let _ = tokio::fs::remove_file(&part_path).await;
                write_json_response(
                    &mut stream,
                    "400 Bad Request",
                    &serde_json::json!({ "ok": false, "error": "SHA-256 mismatch" }),
                )
                .await;
                return;
            }
        }

        let final_path = save_dir.join(&file_name);
        if final_path.exists() {
            let _ = tokio::fs::remove_file(&final_path).await;
        }
        if tokio::fs::rename(&part_path, &final_path).await.is_err() {
            let _ = tokio::fs::remove_file(&part_path).await;
            return;
        }

        if let Ok(mut list) = received.lock() {
            list.insert(
                0,
                ReceivedFileRecord {
                    file_name: file_name.clone(),
                    saved_path: final_path.display().to_string(),
                    size_bytes: written,
                    sha256: actual_sha.clone(),
                    received_at_ms: now_ms(),
                },
            );
            list.truncate(50);
        }

        write_json_response(
            &mut stream,
            "200 OK",
            &serde_json::json!({ "ok": true, "fileName": file_name, "sha256": actual_sha, "sizeBytes": written }),
        )
        .await;
        return;
    }

    write_json_response(
        &mut stream,
        "404 Not Found",
        &serde_json::json!({ "ok": false, "error": "Not found" }),
    )
    .await;
}

pub async fn start_receiver(
    alias: String,
    save_dir: PathBuf,
    port: u16,
) -> Result<LocalSendReceiver, OmniError> {
    std::fs::create_dir_all(&save_dir)?;
    let listener = TcpListener::bind(("0.0.0.0", port))
        .await
        .map_err(|e| OmniError::Io {
            message: format!("Failed to bind LAN receiver on port {port}: {e}"),
        })?;
    let bound_port = listener.local_addr()?.port();
    let fingerprint = Uuid::new_v4().to_string();
    let received = Arc::new(Mutex::new(Vec::new()));

    let alias_c = alias.clone();
    let fp_c = fingerprint.clone();
    let dir_c = save_dir.clone();
    let rec_c = received.clone();

    let tcp_task = tokio::spawn(async move {
        loop {
            match listener.accept().await {
                Ok((stream, _)) => {
                    let a = alias_c.clone();
                    let f = fp_c.clone();
                    let d = dir_c.clone();
                    let r = rec_c.clone();
                    tokio::spawn(async move {
                        handle_client(stream, a, f, bound_port, d, r).await;
                    });
                }
                Err(_) => break,
            }
        }
    });

    // Best-effort UDP multicast responder (keeps TCP receiver alive even if multicast is blocked)
    let udp_alias = alias.clone();
    let udp_fp = fingerprint.clone();
    let udp_task = tokio::spawn(async move {
        let Ok(sock) = UdpSocket::bind(("0.0.0.0", LOCALSEND_DEFAULT_PORT)).await else {
            return;
        };
        let multi: Ipv4Addr = LOCALSEND_MULTICAST_ADDR.parse().unwrap();
        let _ = sock.join_multicast_v4(multi, Ipv4Addr::UNSPECIFIED);

        let reply = MulticastAnnounce {
            alias: udp_alias,
            fingerprint: udp_fp.clone(),
            device_model: std::env::consts::OS.to_string(),
            device_type: if cfg!(any(target_os = "android", target_os = "ios")) {
                "mobile".into()
            } else {
                "desktop".into()
            },
            port: bound_port,
            protocol: "http".into(),
            announce: false,
        };
        let reply_bytes = serde_json::to_vec(&reply).unwrap_or_default();

        let mut buf = [0u8; 2048];
        loop {
            let Ok((n, src)) = sock.recv_from(&mut buf).await else { break };
            if let Ok(msg) = serde_json::from_slice::<MulticastAnnounce>(&buf[..n]) {
                if msg.announce && msg.fingerprint != udp_fp {
                    let _ = sock.send_to(&reply_bytes, src).await;
                }
            }
        }
    });

    Ok(LocalSendReceiver {
        alias,
        fingerprint,
        port: bound_port,
        save_dir,
        received,
        tcp_task,
        udp_task: Some(udp_task),
    })
}

pub async fn discover_peers(timeout_ms: u64) -> Result<Vec<PeerInfo>, OmniError> {
    let sock = UdpSocket::bind("0.0.0.0:0").await.map_err(|e| OmniError::Io {
        message: format!("Failed to open UDP discovery socket: {e}"),
    })?;
    let _ = sock.set_broadcast(true);

    let self_fp = Uuid::new_v4().to_string();
    let announce = MulticastAnnounce {
        alias: "OmniForge-Probe".into(),
        fingerprint: self_fp.clone(),
        device_model: std::env::consts::OS.to_string(),
        device_type: if cfg!(any(target_os = "android", target_os = "ios")) {
            "mobile".into()
        } else {
            "desktop".into()
        },
        port: LOCALSEND_DEFAULT_PORT,
        protocol: "http".into(),
        announce: true,
    };
    let bytes = serde_json::to_vec(&announce).unwrap_or_default();

    let multi_addr: SocketAddr = format!("{LOCALSEND_MULTICAST_ADDR}:{LOCALSEND_DEFAULT_PORT}")
        .parse()
        .unwrap();
    let _ = sock.send_to(&bytes, multi_addr).await;
    let _ = sock
        .send_to(&bytes, format!("255.255.255.255:{LOCALSEND_DEFAULT_PORT}"))
        .await;

    let mut peers: HashMap<String, PeerInfo> = HashMap::new();
    let mut buf = [0u8; 2048];
    let deadline = tokio::time::Instant::now() + Duration::from_millis(timeout_ms.clamp(200, 5000));

    loop {
        let now = tokio::time::Instant::now();
        if now >= deadline {
            break;
        }
        match tokio::time::timeout(deadline - now, sock.recv_from(&mut buf)).await {
            Ok(Ok((n, src))) => {
                if let Ok(msg) = serde_json::from_slice::<MulticastAnnounce>(&buf[..n]) {
                    if msg.fingerprint != self_fp {
                        peers.insert(
                            msg.fingerprint.clone(),
                            PeerInfo {
                                fingerprint: msg.fingerprint,
                                alias: msg.alias,
                                device_model: msg.device_model,
                                device_type: msg.device_type,
                                ip: src.ip().to_string(),
                                port: msg.port,
                            },
                        );
                    }
                }
            }
            _ => break,
        }
    }

    Ok(peers.into_values().collect())
}

pub async fn send_file_to_peer(ip: &str, port: u16, file_path: &Path) -> Result<TransferResult, OmniError> {
    if !file_path.is_file() {
        return Err(OmniError::NotFound {
            item: file_path.display().to_string(),
        });
    }
    let meta = tokio::fs::metadata(file_path).await?;
    let size_bytes = meta.len();
    let file_name = file_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file.bin")
        .to_string();

    let sha_path = file_path.to_path_buf();
    let sha256 = tokio::task::spawn_blocking(move || sha256_file(&sha_path))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("SHA-256 worker failed: {e}"),
        })??;

    let addr = format!("{ip}:{port}");
    let mut stream = TcpStream::connect(&addr)
        .await
        .map_err(|e| OmniError::Io {
            message: format!("Failed to connect to peer {addr}: {e}"),
        })?;

    let req_header = format!(
        "POST /api/localsend/v2/upload HTTP/1.1\r\nHost: {addr}\r\nContent-Type: application/octet-stream\r\nContent-Length: {size_bytes}\r\nX-OmniForge-Filename: {file_name}\r\nX-OmniForge-Sha256: {sha256}\r\nConnection: close\r\n\r\n"
    );
    stream.write_all(req_header.as_bytes()).await?;

    let mut file = tokio::fs::File::open(file_path).await?;
    let mut buf = vec![0u8; 32 * 1024];
    loop {
        let n = file.read(&mut buf).await?;
        if n == 0 {
            break;
        }
        stream.write_all(&buf[..n]).await?;
    }
    stream.flush().await?;

    let mut resp_bytes = Vec::new();
    stream.read_to_end(&mut resp_bytes).await?;
    let resp_text = String::from_utf8_lossy(&resp_bytes);
    let Some((_, body)) = resp_text.split_once("\r\n\r\n") else {
        return Err(OmniError::Processing {
            message: "Invalid HTTP response from peer".into(),
        });
    };

    let json: serde_json::Value = serde_json::from_str(body).map_err(|e| OmniError::Processing {
        message: format!("Invalid JSON response from peer: {e}"),
    })?;
    let ok = json.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
    let remote_sha = json.get("sha256").and_then(|v| v.as_str()).unwrap_or("");
    if !ok {
        return Err(OmniError::Processing {
            message: format!("Peer rejected file: {body}"),
        });
    }

    let verified = remote_sha == sha256;
    Ok(TransferResult {
        peer: addr,
        file_name,
        size_bytes,
        sha256,
        verified,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_receiver_and_sender_loopback_sha256_verified() {
        let dir = std::env::temp_dir().join(format!("omniforge-ls-{}", Uuid::new_v4()));
        let recv_dir = dir.join("inbox");
        std::fs::create_dir_all(&dir).unwrap();

        let sample = dir.join("note.txt");
        let payload = b"LocalSend loopback transfer payload - OmniForge Wave 2!";
        std::fs::write(&sample, payload).unwrap();

        let receiver = start_receiver("TestPC".into(), recv_dir.clone(), 0).await.unwrap();
        let port = receiver.port;

        let res = send_file_to_peer("127.0.0.1", port, &sample).await.unwrap();
        assert!(res.verified);
        assert_eq!(res.size_bytes, payload.len() as u64);

        let saved = recv_dir.join("note.txt");
        assert_eq!(std::fs::read(&saved).unwrap(), payload);

        let status = receiver.status();
        assert_eq!(status.received_files.len(), 1);
        assert_eq!(status.received_files[0].sha256, res.sha256);

        receiver.stop();
        let _ = std::fs::remove_dir_all(&dir);
    }
}
