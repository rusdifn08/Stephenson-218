use omni_core::{JobEvent, OmniError};
use omni_crypto::{
    decrypt_file, encrypt_file, generate_password, generate_qr_svg, hash_and_verify_file,
    save_qr_svg, HashVerifyResult, PasswordOptions, VaultResult,
};
use omni_downloader::{download_file, probe_url, DownloadProgress, DownloadResult, ProbeInfo};
use omni_image::{
    compress_png_batch, convert_image_batch, ImageConvertOptions, ImageConvertResult,
    PngCompressOptions, PngCompressResult,
};
use omni_localsend::{
    detect_local_ip, discover_peers, send_file_to_peer, start_receiver, LocalSendReceiver,
    PeerInfo, ReceiverStatus, TransferResult,
};
use omni_notes::{
    delete_note, export_note_to_html, get_notes_root_dir, list_notes, read_note,
    render_markdown_to_html, save_note, MarkdownRenderResult, NoteSummary,
};
use omni_pdf::{inspect_pdf, merge_pdfs, rotate_pdf_pages, split_pdf, watermark_pdf, PdfInfo};
use omni_scanner::{
    detect_document_bounds, download_ocr_models, export_scans_to_pdf, extract_text_from_image,
    get_ocr_models_dir, get_ocr_models_status, process_scan_page, CornerPoints, OcrDownloadEvent,
    OcrModelsStatus, OcrResult, ScanFilter, ScanPageResult,
};
use omni_sys::{
    analyze_disk_usage, apply_bulk_rename, create_zip_archive, extract_zip_archive,
    find_duplicates, inspect_zip_archive, preview_bulk_rename, search_files, search_text,
    ArchiveEntryInfo, ArchiveSummary, DiskUsageReport, DuplicateScanReport, FileSearchHit,
    RenamePlanItem, RenameRule, TextSearchHit,
};
use serde::Serialize;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::ipc::Channel;
use tauri::{AppHandle, State};

#[derive(Default)]
pub struct AppState {
    pub download_cancels: Mutex<HashMap<String, Arc<AtomicBool>>>,
    pub localsend_receiver: Mutex<Option<LocalSendReceiver>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellCapabilities {
    pub os: String,
    pub arch: String,
    pub is_mobile: bool,
    pub version: String,
    pub license: String,
    pub packs_dir: String,
    pub desktop_launcher_supported: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModulePackStatus {
    pub pack_id: String,
    pub installed: bool,
    pub pack_path: Option<String>,
    pub submodule_present: bool,
    pub protocol_url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherCatalogResponse {
    pub desktop_only: bool,
    pub apps_root: String,
    pub apps: serde_json::Value,
}

pub fn resolve_packs_root(app: Option<&AppHandle>) -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        let p = PathBuf::from(local).join("OmniForge").join("packs");
        if p.exists() {
            return p;
        }
    }
    if let Some(app_handle) = app {
        if let Ok(dir) = tauri::Manager::path(app_handle).app_data_dir() {
            let p = dir.join("packs");
            if p.exists() {
                return p;
            }
        }
    }
    let cwd_packs = PathBuf::from("packs");
    if cwd_packs.exists() {
        return cwd_packs;
    }
    let parent_packs = PathBuf::from("../../..").join("packs");
    if parent_packs.exists() {
        return parent_packs;
    }
    #[cfg(target_os = "windows")]
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        return PathBuf::from(local).join("OmniForge").join("packs");
    }
    cwd_packs
}

#[tauri::command]
pub fn shell_get_capabilities(app: AppHandle) -> ShellCapabilities {
    let is_mobile = cfg!(any(target_os = "android", target_os = "ios"));
    ShellCapabilities {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        is_mobile,
        version: env!("CARGO_PKG_VERSION").to_string(),
        license: "MIT OR Apache-2.0".to_string(),
        packs_dir: resolve_packs_root(Some(&app)).display().to_string(),
        desktop_launcher_supported: !is_mobile,
    }
}

#[tauri::command]
pub async fn image_compress_png(
    inputs: Vec<String>,
    level: u8,
    output_dir: Option<String>,
    on_event: Channel<JobEvent>,
) -> Result<Vec<PngCompressResult>, OmniError> {
    if inputs.is_empty() {
        return Err(OmniError::InvalidInput {
            message: "Please select at least one PNG file".into(),
        });
    }

    let items: Vec<(PathBuf, PathBuf)> = inputs
        .into_iter()
        .map(|p| {
            let input = PathBuf::from(p);
            let stem = input
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("output");
            let target_dir = output_dir
                .as_ref()
                .map(PathBuf::from)
                .unwrap_or_else(|| {
                    input
                        .parent()
                        .map(PathBuf::from)
                        .unwrap_or_else(|| PathBuf::from("."))
                });
            let output = target_dir.join(format!("{stem}.min.png"));
            (input, output)
        })
        .collect();

    let total = items.len();
    let job_id = "png-compress".to_string();
    let _ = on_event.send(JobEvent::Started {
        job_id: job_id.clone(),
        total,
    });

    let opts = PngCompressOptions {
        level: level.clamp(0, 6),
        strip_safe: true,
    };

    let event_chan = on_event.clone();
    let job_id_inner = job_id.clone();

    let raw_results = tokio::task::spawn_blocking(move || {
        compress_png_batch(&items, &opts, |completed, total, current_item| {
            let percent = if total > 0 {
                (completed as f32 / total as f32) * 100.0
            } else {
                100.0
            };
            let _ = event_chan.send(JobEvent::Progress {
                job_id: job_id_inner.clone(),
                completed,
                total,
                current_item: current_item.to_string(),
                percent,
            });
        })
    })
    .await
    .map_err(|e| OmniError::Processing {
        message: format!("Worker join error: {e}"),
    })?;

    let mut ok_results = Vec::with_capacity(raw_results.len());
    for res in raw_results {
        match res {
            Ok(r) => ok_results.push(r),
            Err(e) => {
                let _ = on_event.send(JobEvent::Failed {
                    job_id,
                    message: e.to_string(),
                });
                return Err(e);
            }
        }
    }

    let _ = on_event.send(JobEvent::Completed { job_id, total });
    Ok(ok_results)
}

#[tauri::command]
pub async fn image_convert_batch(
    inputs: Vec<String>,
    options: ImageConvertOptions,
    output_dir: Option<String>,
) -> Result<Vec<ImageConvertResult>, OmniError> {
    if inputs.is_empty() {
        return Err(OmniError::InvalidInput {
            message: "Please select at least one image file".into(),
        });
    }
    let ext = options.format.extension().to_string();
    let items: Vec<(PathBuf, PathBuf)> = inputs
        .into_iter()
        .map(|p| {
            let input = PathBuf::from(p);
            let stem = input
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("converted");
            let dir = output_dir
                .as_ref()
                .map(PathBuf::from)
                .unwrap_or_else(|| input.parent().map(PathBuf::from).unwrap_or_else(|| PathBuf::from(".")));
            let output = dir.join(format!("{stem}.converted.{ext}"));
            (input, output)
        })
        .collect();

    let raw = tokio::task::spawn_blocking(move || convert_image_batch(&items, &options))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?;

    let mut out = Vec::with_capacity(raw.len());
    for r in raw {
        out.push(r?);
    }
    Ok(out)
}

#[tauri::command]
pub async fn pdf_rotate(input: String, output: String, degrees: i64) -> Result<PdfInfo, OmniError> {
    let inp = PathBuf::from(input);
    let out = PathBuf::from(output);
    tokio::task::spawn_blocking(move || rotate_pdf_pages(&inp, &out, degrees))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn pdf_watermark(input: String, output: String, text: String) -> Result<PdfInfo, OmniError> {
    let inp = PathBuf::from(input);
    let out = PathBuf::from(output);
    tokio::task::spawn_blocking(move || watermark_pdf(&inp, &out, &text))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub fn pdf_info(path: String) -> Result<PdfInfo, OmniError> {
    inspect_pdf(&PathBuf::from(path))
}

#[tauri::command]
pub async fn pdf_merge(inputs: Vec<String>, output: String) -> Result<PdfInfo, OmniError> {
    let input_paths: Vec<PathBuf> = inputs.into_iter().map(PathBuf::from).collect();
    let out_path = PathBuf::from(output);
    tokio::task::spawn_blocking(move || merge_pdfs(&input_paths, &out_path))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn pdf_split(
    input: String,
    start_page: u32,
    end_page: u32,
    output: String,
) -> Result<PdfInfo, OmniError> {
    let in_path = PathBuf::from(input);
    let out_path = PathBuf::from(output);
    tokio::task::spawn_blocking(move || split_pdf(&in_path, start_page, end_page, &out_path))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn download_probe(url: String) -> Result<ProbeInfo, OmniError> {
    probe_url(&url).await
}

#[tauri::command]
pub async fn download_start(
    job_id: String,
    url: String,
    output_path: String,
    connections: u8,
    on_event: Channel<DownloadProgress>,
    state: State<'_, AppState>,
) -> Result<DownloadResult, OmniError> {
    let cancel_flag = Arc::new(AtomicBool::new(false));
    {
        let mut map = state.download_cancels.lock().map_err(|_| OmniError::Processing {
            message: "Download state lock poisoned".into(),
        })?;
        map.insert(job_id.clone(), cancel_flag.clone());
    }

    let out = PathBuf::from(output_path);
    let event_chan = on_event.clone();
    let res = download_file(&job_id, &url, &out, connections, cancel_flag, move |p| {
        let _ = event_chan.send(p);
    })
    .await;

    if let Ok(mut map) = state.download_cancels.lock() {
        map.remove(&job_id);
    }
    res
}

#[tauri::command]
pub fn download_cancel(job_id: String, state: State<'_, AppState>) -> Result<bool, OmniError> {
    let map = state.download_cancels.lock().map_err(|_| OmniError::Processing {
        message: "Download state lock poisoned".into(),
    })?;
    if let Some(flag) = map.get(&job_id) {
        flag.store(true, Ordering::Relaxed);
        Ok(true)
    } else {
        Ok(false)
    }
}

#[tauri::command]
pub async fn sys_find_duplicates(
    root_dir: String,
    min_size_bytes: u64,
) -> Result<DuplicateScanReport, OmniError> {
    let dir = PathBuf::from(root_dir);
    tokio::task::spawn_blocking(move || find_duplicates(&dir, min_size_bytes))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub fn sys_preview_bulk_rename(paths: Vec<String>, rule: RenameRule) -> Vec<RenamePlanItem> {
    let path_bufs: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).collect();
    preview_bulk_rename(&path_bufs, &rule)
}

#[tauri::command]
pub fn sys_apply_bulk_rename(items: Vec<RenamePlanItem>) -> Result<usize, OmniError> {
    apply_bulk_rename(&items)
}

#[tauri::command]
pub async fn sys_search_files(
    root_dir: String,
    query: String,
    max_results: usize,
) -> Result<Vec<FileSearchHit>, OmniError> {
    let dir = PathBuf::from(root_dir);
    tokio::task::spawn_blocking(move || search_files(&dir, &query, max_results))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn sys_search_text(
    root_dir: String,
    pattern: String,
    case_insensitive: bool,
    max_matches: usize,
) -> Result<Vec<TextSearchHit>, OmniError> {
    let dir = PathBuf::from(root_dir);
    tokio::task::spawn_blocking(move || search_text(&dir, &pattern, case_insensitive, max_matches))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn sys_analyze_disk_usage(
    root_dir: String,
    top_n: usize,
) -> Result<DiskUsageReport, OmniError> {
    let dir = PathBuf::from(root_dir);
    tokio::task::spawn_blocking(move || analyze_disk_usage(&dir, top_n))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn sys_zip_inspect(zip_path: String) -> Result<Vec<ArchiveEntryInfo>, OmniError> {
    let p = PathBuf::from(zip_path);
    tokio::task::spawn_blocking(move || inspect_zip_archive(&p))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn sys_zip_create(
    inputs: Vec<String>,
    output_zip: String,
) -> Result<ArchiveSummary, OmniError> {
    let paths: Vec<PathBuf> = inputs.into_iter().map(PathBuf::from).collect();
    let out = PathBuf::from(output_zip);
    tokio::task::spawn_blocking(move || create_zip_archive(&paths, &out))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn sys_zip_extract(zip_path: String, dest_dir: String) -> Result<usize, OmniError> {
    let z = PathBuf::from(zip_path);
    let d = PathBuf::from(dest_dir);
    tokio::task::spawn_blocking(move || extract_zip_archive(&z, &d))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub fn notes_list() -> Result<Vec<NoteSummary>, OmniError> {
    list_notes(&get_notes_root_dir())
}

#[tauri::command]
pub fn notes_read(slug: String) -> Result<String, OmniError> {
    read_note(&get_notes_root_dir(), &slug)
}

#[tauri::command]
pub fn notes_save(slug: String, content: String) -> Result<NoteSummary, OmniError> {
    save_note(&get_notes_root_dir(), &slug, &content)
}

#[tauri::command]
pub fn notes_delete(slug: String) -> Result<(), OmniError> {
    delete_note(&get_notes_root_dir(), &slug)
}

#[tauri::command]
pub fn notes_render(markdown: String) -> MarkdownRenderResult {
    render_markdown_to_html(&markdown)
}

#[tauri::command]
pub fn notes_export_html(title: String, markdown: String, output_path: String) -> Result<u64, OmniError> {
    export_note_to_html(&title, &markdown, &PathBuf::from(output_path))
}

#[tauri::command]
pub async fn crypto_encrypt_file(
    input_path: String,
    output_path: String,
    passphrase: String,
) -> Result<VaultResult, OmniError> {
    let inp = PathBuf::from(input_path);
    let out = PathBuf::from(output_path);
    tokio::task::spawn_blocking(move || encrypt_file(&inp, &out, &passphrase))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn crypto_decrypt_file(
    input_path: String,
    output_path: String,
    passphrase: String,
) -> Result<VaultResult, OmniError> {
    let inp = PathBuf::from(input_path);
    let out = PathBuf::from(output_path);
    tokio::task::spawn_blocking(move || decrypt_file(&inp, &out, &passphrase))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn crypto_hash_file(
    path: String,
    expected_sha256: Option<String>,
) -> Result<HashVerifyResult, OmniError> {
    let p = PathBuf::from(path);
    tokio::task::spawn_blocking(move || hash_and_verify_file(&p, expected_sha256.as_deref()))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub fn crypto_generate_password(options: PasswordOptions) -> Result<String, OmniError> {
    generate_password(&options)
}

#[tauri::command]
pub fn crypto_generate_qr_svg(content: String) -> Result<String, OmniError> {
    generate_qr_svg(&content)
}

#[tauri::command]
pub fn crypto_save_qr_svg(content: String, output_path: String) -> Result<u64, OmniError> {
    save_qr_svg(&content, &PathBuf::from(output_path))
}

#[tauri::command]
pub async fn scanner_detect_bounds(input_path: String) -> Result<CornerPoints, OmniError> {
    let p = PathBuf::from(input_path);
    tokio::task::spawn_blocking(move || detect_document_bounds(&p))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn scanner_process_page(
    input_path: String,
    output_path: String,
    corners: Option<CornerPoints>,
    filter: ScanFilter,
) -> Result<ScanPageResult, OmniError> {
    let inp = PathBuf::from(input_path);
    let out = PathBuf::from(output_path);
    tokio::task::spawn_blocking(move || process_scan_page(&inp, &out, corners, filter))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub async fn scanner_export_pdf(
    image_paths: Vec<String>,
    output_pdf: String,
) -> Result<PdfInfo, OmniError> {
    let paths: Vec<PathBuf> = image_paths.into_iter().map(PathBuf::from).collect();
    let out = PathBuf::from(output_pdf);
    tokio::task::spawn_blocking(move || export_scans_to_pdf(&paths, &out))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub fn scanner_ocr_status() -> OcrModelsStatus {
    let dir = get_ocr_models_dir();
    get_ocr_models_status(&dir)
}

#[tauri::command]
pub async fn scanner_ocr_download_models(
    on_progress: Channel<OcrDownloadEvent>,
) -> Result<OcrModelsStatus, OmniError> {
    let dir = get_ocr_models_dir();
    let chan = on_progress.clone();
    let cancel = Arc::new(AtomicBool::new(false));
    download_ocr_models(&dir, cancel, move |p| {
        let _ = chan.send(p);
    })
    .await
}

#[tauri::command]
pub async fn scanner_ocr_extract(image_path: String) -> Result<OcrResult, OmniError> {
    let img = PathBuf::from(image_path);
    let models_dir = get_ocr_models_dir();
    tokio::task::spawn_blocking(move || extract_text_from_image(&img, &models_dir))
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?
}

#[tauri::command]
pub fn localsend_get_status(state: State<'_, AppState>) -> Result<ReceiverStatus, OmniError> {
    let guard = state.localsend_receiver.lock().map_err(|_| OmniError::Processing {
        message: "LocalSend state lock poisoned".into(),
    })?;
    if let Some(rx) = guard.as_ref() {
        Ok(rx.status())
    } else {
        Ok(ReceiverStatus {
            running: false,
            alias: "OmniForge-Device".into(),
            port: omni_localsend::LOCALSEND_DEFAULT_PORT,
            local_ip: detect_local_ip(),
            save_dir: String::new(),
            received_files: Vec::new(),
        })
    }
}

#[tauri::command]
pub async fn localsend_start_receiver(
    alias: String,
    save_dir: String,
    port: u16,
    state: State<'_, AppState>,
) -> Result<ReceiverStatus, OmniError> {
    // Stop existing receiver if any before rebinding
    if let Ok(mut guard) = state.localsend_receiver.lock() {
        if let Some(old) = guard.take() {
            old.stop();
        }
    }
    let rx = start_receiver(alias, PathBuf::from(save_dir), port).await?;
    let status = rx.status();
    let mut guard = state.localsend_receiver.lock().map_err(|_| OmniError::Processing {
        message: "LocalSend state lock poisoned".into(),
    })?;
    *guard = Some(rx);
    Ok(status)
}

#[tauri::command]
pub fn localsend_stop_receiver(state: State<'_, AppState>) -> Result<(), OmniError> {
    let mut guard = state.localsend_receiver.lock().map_err(|_| OmniError::Processing {
        message: "LocalSend state lock poisoned".into(),
    })?;
    if let Some(old) = guard.take() {
        old.stop();
    }
    Ok(())
}

#[tauri::command]
pub async fn localsend_discover(timeout_ms: u64) -> Result<Vec<PeerInfo>, OmniError> {
    discover_peers(timeout_ms).await
}

#[tauri::command]
pub async fn localsend_send_file(
    ip: String,
    port: u16,
    file_path: String,
) -> Result<TransferResult, OmniError> {
    send_file_to_peer(&ip, port, &PathBuf::from(file_path)).await
}

#[tauri::command]
pub fn sidecar_list() -> Result<serde_json::Value, OmniError> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let root = omni_sidecar::get_sidecars_root_dir();
        let list = omni_sidecar::list_sidecars_with_status(&root)?;
        return serde_json::to_value(list).map_err(|e| OmniError::Processing {
            message: e.to_string(),
        });
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        Err(OmniError::UnsupportedPlatform {
            feature: "sidecar_list".into(),
        })
    }
}

#[tauri::command]
pub fn sidecar_install_offline(id: String, source_path: String) -> Result<String, OmniError> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let root = omni_sidecar::get_sidecars_root_dir();
        let path = omni_sidecar::install_sidecar_offline(&root, &id, &PathBuf::from(source_path), None)?;
        return Ok(path.display().to_string());
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (id, source_path);
        Err(OmniError::UnsupportedPlatform {
            feature: "sidecar_install_offline".into(),
        })
    }
}

#[tauri::command]
pub async fn sidecar_run_yt_dlp(
    url: String,
    output_dir: String,
    audio_only: bool,
    on_log: Channel<String>,
) -> Result<String, OmniError> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let root = omni_sidecar::get_sidecars_root_dir();
        let (exe, _) = omni_sidecar::find_sidecar_executable(&root, "yt-dlp").ok_or_else(|| {
            OmniError::NotFound {
                item: "yt-dlp sidecar not found (import offline pack in Settings or install yt-dlp in PATH)".into(),
            }
        })?;
        let out_dir = PathBuf::from(output_dir);
        let chan = on_log.clone();
        return tokio::task::spawn_blocking(move || {
            omni_sidecar::run_yt_dlp(&exe, &url, &out_dir, audio_only, |line| {
                let _ = chan.send(line.to_string());
            })
        })
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?;
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (url, output_dir, audio_only, on_log);
        Err(OmniError::UnsupportedPlatform {
            feature: "sidecar_run_yt_dlp".into(),
        })
    }
}

#[tauri::command]
pub async fn sidecar_run_ffmpeg(
    input_path: String,
    output_path: String,
    on_log: Channel<String>,
) -> Result<String, OmniError> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let root = omni_sidecar::get_sidecars_root_dir();
        let (exe, _) = omni_sidecar::find_sidecar_executable(&root, "ffmpeg-lgpl").ok_or_else(|| {
            OmniError::NotFound {
                item: "FFmpeg sidecar not found (import offline pack in Settings or install ffmpeg in PATH)".into(),
            }
        })?;
        let inp = PathBuf::from(input_path);
        let out = PathBuf::from(output_path);
        let chan = on_log.clone();
        return tokio::task::spawn_blocking(move || {
            omni_sidecar::run_ffmpeg_convert(&exe, &inp, &out, |line| {
                let _ = chan.send(line.to_string());
            })
        })
        .await
        .map_err(|e| OmniError::Processing {
            message: format!("Worker join error: {e}"),
        })?;
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (input_path, output_path, on_log);
        Err(OmniError::UnsupportedPlatform {
            feature: "sidecar_run_ffmpeg".into(),
        })
    }
}

#[tauri::command]
pub fn launcher_list_catalog() -> Result<LauncherCatalogResponse, OmniError> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let root = omni_launcher::get_apps_root_dir();
        let apps = omni_launcher::list_catalog_with_status(&root)?;
        return Ok(LauncherCatalogResponse {
            desktop_only: false,
            apps_root: root.display().to_string(),
            apps: serde_json::to_value(apps).unwrap_or_else(|_| serde_json::json!([])),
        });
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        Ok(LauncherCatalogResponse {
            desktop_only: true,
            apps_root: String::new(),
            apps: serde_json::json!([]),
        })
    }
}

#[tauri::command]
pub fn launcher_register_existing(app_id: String, executable_path: String) -> Result<serde_json::Value, OmniError> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let root = omni_launcher::get_apps_root_dir();
        let status = omni_launcher::register_existing_app(&root, &app_id, &PathBuf::from(executable_path))?;
        return serde_json::to_value(status).map_err(|e| OmniError::Processing {
            message: e.to_string(),
        });
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (app_id, executable_path);
        Err(OmniError::UnsupportedPlatform {
            feature: "launcher_register_existing".into(),
        })
    }
}

#[tauri::command]
pub fn launcher_unregister(app_id: String) -> Result<(), OmniError> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let root = omni_launcher::get_apps_root_dir();
        return omni_launcher::unregister_app(&root, &app_id);
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = app_id;
        Err(OmniError::UnsupportedPlatform {
            feature: "launcher_unregister".into(),
        })
    }
}

#[tauri::command]
pub fn launcher_launch(app_id: String, file_args: Vec<String>) -> Result<u32, OmniError> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let root = omni_launcher::get_apps_root_dir();
        return omni_launcher::launch_app(&root, &app_id, &file_args);
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (app_id, file_args);
        Err(OmniError::UnsupportedPlatform {
            feature: "launcher_launch".into(),
        })
    }
}

#[tauri::command]
pub fn launcher_install_offline_zip(app_id: String, zip_path: String) -> Result<serde_json::Value, OmniError> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let root = omni_launcher::get_apps_root_dir();
        let status = omni_launcher::install_portable_offline_zip(&root, &app_id, &PathBuf::from(zip_path))?;
        return serde_json::to_value(status).map_err(|e| OmniError::Processing {
            message: e.to_string(),
        });
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (app_id, zip_path);
        Err(OmniError::UnsupportedPlatform {
            feature: "launcher_install_offline_zip".into(),
        })
    }
}

#[tauri::command]
pub fn module_pack_status(app: AppHandle, pack_id: String) -> Result<ModulePackStatus, OmniError> {
    let safe_id = omni_core::validate_archive_entry_path(std::path::Path::new(&pack_id))?
        .to_string_lossy()
        .to_string();
    let packs_root = resolve_packs_root(Some(&app));
    let pack_index = packs_root.join(&safe_id).join("index.html");
    let installed = pack_index.is_file();

    let submodule_rel = PathBuf::from("modules").join(&safe_id);
    let submodule_alt = PathBuf::from("../../..").join("modules").join(&safe_id);
    let submodule_present = submodule_rel.is_dir() || submodule_alt.is_dir();

    let protocol_url = if cfg!(target_os = "windows") {
        format!("http://omniforge-pack.localhost/{safe_id}/index.html")
    } else {
        format!("omniforge-pack://localhost/{safe_id}/index.html")
    };

    Ok(ModulePackStatus {
        pack_id: safe_id,
        installed,
        pack_path: if installed {
            Some(pack_index.display().to_string())
        } else {
            None
        },
        submodule_present,
        protocol_url,
    })
}
