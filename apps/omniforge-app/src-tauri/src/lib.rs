mod commands;

use std::path::Path;
use tauri::http::{header, Response, StatusCode};

fn guess_mime(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .as_deref()
    {
        Some("html") => "text/html; charset=utf-8",
        Some("js") | Some("mjs") => "application/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("json") => "application/json; charset=utf-8",
        Some("wasm") => "application/wasm",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("woff2") => "font/woff2",
        _ => "application/octet-stream",
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder.plugin(tauri_plugin_shell::init());
    }

    builder
        .manage(commands::AppState::default())
        .register_uri_scheme_protocol("omniforge-pack", |ctx, request| {
            let raw_path = request.uri().path().trim_start_matches('/');
            let decoded = if raw_path.is_empty() {
                "index.html".to_string()
            } else {
                raw_path.to_string()
            };

            let safe_rel = match omni_core::validate_archive_entry_path(Path::new(&decoded)) {
                Ok(p) => p,
                Err(_) => {
                    return Response::builder()
                        .status(StatusCode::FORBIDDEN)
                        .body(b"Forbidden path".to_vec())
                        .unwrap();
                }
            };

            let root = commands::resolve_packs_root(Some(ctx.app_handle()));
            let full_path = root.join(safe_rel);
            match std::fs::read(&full_path) {
                Ok(bytes) => Response::builder()
                    .status(StatusCode::OK)
                    .header(header::CONTENT_TYPE, guess_mime(&full_path))
                    .body(bytes)
                    .unwrap(),
                Err(_) => Response::builder()
                    .status(StatusCode::NOT_FOUND)
                    .body(b"Asset pack file not found".to_vec())
                    .unwrap(),
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::shell_get_capabilities,
            commands::image_compress_png,
            commands::image_convert_batch,
            commands::pdf_info,
            commands::pdf_merge,
            commands::pdf_split,
            commands::pdf_rotate,
            commands::pdf_watermark,
            commands::download_probe,
            commands::download_start,
            commands::download_cancel,
            commands::sys_find_duplicates,
            commands::sys_preview_bulk_rename,
            commands::sys_apply_bulk_rename,
            commands::sys_search_files,
            commands::sys_search_text,
            commands::sys_analyze_disk_usage,
            commands::sys_zip_inspect,
            commands::sys_zip_create,
            commands::sys_zip_extract,
            commands::notes_list,
            commands::notes_read,
            commands::notes_save,
            commands::notes_delete,
            commands::notes_render,
            commands::notes_export_html,
            commands::crypto_encrypt_file,
            commands::crypto_decrypt_file,
            commands::crypto_hash_file,
            commands::crypto_generate_password,
            commands::crypto_generate_qr_svg,
            commands::crypto_save_qr_svg,
            commands::scanner_detect_bounds,
            commands::scanner_process_page,
            commands::scanner_export_pdf,
            commands::scanner_ocr_status,
            commands::scanner_ocr_download_models,
            commands::scanner_ocr_extract,
            commands::localsend_get_status,
            commands::localsend_start_receiver,
            commands::localsend_stop_receiver,
            commands::localsend_discover,
            commands::localsend_send_file,
            commands::sidecar_list,
            commands::sidecar_install_offline,
            commands::sidecar_run_yt_dlp,
            commands::sidecar_run_ffmpeg,
            commands::launcher_list_catalog,
            commands::launcher_register_existing,
            commands::launcher_unregister,
            commands::launcher_launch,
            commands::launcher_install_offline_zip,
            commands::module_pack_status,
        ])
        .run(tauri::generate_context!())
        .expect("error while running OmniForge");
}
