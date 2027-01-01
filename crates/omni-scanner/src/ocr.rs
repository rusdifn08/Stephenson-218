use ocrs::{ImageSource, OcrEngine, OcrEngineParams};
use omni_core::OmniError;
use omni_downloader::download_file;
use rten::Model;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};
use std::time::Instant;

pub const OCR_DETECTION_MODEL_FILE: &str = "text-detection.onnx";
pub const OCR_RECOGNITION_MODEL_FILE: &str = "text-recognition.onnx";

pub const OCR_DETECTION_MODEL_URL: &str =
    "https://ocrs-models.s3-accelerate.amazonaws.com/text-detection.onnx";
pub const OCR_RECOGNITION_MODEL_URL: &str =
    "https://ocrs-models.s3-accelerate.amazonaws.com/text-recognition.onnx";

const MIN_MODEL_BYTES: u64 = 100_000;
const TOTAL_EXPECTED_MB: f32 = 11.6;

/// Resolves the cross-platform on-demand OCR model directory (`0 MB` in base installer).
pub fn get_ocr_models_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        return PathBuf::from(local).join("OmniForge").join("models").join("ocrs");
    }
    #[cfg(target_os = "macos")]
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home)
            .join("Library")
            .join("Application Support")
            .join("OmniForge")
            .join("models")
            .join("ocrs");
    }
    if let Ok(xdg) = std::env::var("XDG_DATA_HOME") {
        return PathBuf::from(xdg).join("omniforge").join("models").join("ocrs");
    }
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home)
            .join(".local")
            .join("share")
            .join("omniforge")
            .join("models")
            .join("ocrs");
    }
    PathBuf::from("models").join("ocrs")
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OcrModelsStatus {
    pub ready: bool,
    pub models_dir: String,
    pub detection_installed: bool,
    pub detection_bytes: u64,
    pub recognition_installed: bool,
    pub recognition_bytes: u64,
    pub total_expected_mb: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OcrDownloadEvent {
    pub model_name: String,
    pub step: u8,
    pub total_steps: u8,
    pub percent: f32,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OcrResult {
    pub input_path: String,
    pub text: String,
    pub line_count: usize,
    pub word_count: usize,
    pub elapsed_ms: u64,
}

fn file_size_if_valid(path: &Path) -> (bool, u64) {
    match std::fs::metadata(path) {
        Ok(meta) if meta.is_file() => {
            let len = meta.len();
            (len >= MIN_MODEL_BYTES, len)
        }
        _ => (false, 0),
    }
}

/// Checks whether the on-demand `ocrs` ONNX models exist and pass a minimum size check.
pub fn get_ocr_models_status(models_dir: &Path) -> OcrModelsStatus {
    let det_path = models_dir.join(OCR_DETECTION_MODEL_FILE);
    let rec_path = models_dir.join(OCR_RECOGNITION_MODEL_FILE);
    let (detection_installed, detection_bytes) = file_size_if_valid(&det_path);
    let (recognition_installed, recognition_bytes) = file_size_if_valid(&rec_path);

    OcrModelsStatus {
        ready: detection_installed && recognition_installed,
        models_dir: models_dir.display().to_string(),
        detection_installed,
        detection_bytes,
        recognition_installed,
        recognition_bytes,
        total_expected_mb: TOTAL_EXPECTED_MB,
    }
}

/// Downloads the official `ocrs` ONNX models on demand into `models_dir`.
///
/// The models are pure data files (~11.6 MB total), so they remain W^X compliant
/// on Android and keep the base OmniForge installer small.
pub async fn download_ocr_models<F>(
    models_dir: &Path,
    cancel_flag: Arc<AtomicBool>,
    on_event: F,
) -> Result<OcrModelsStatus, OmniError>
where
    F: FnMut(OcrDownloadEvent) + Send + 'static,
{
    std::fs::create_dir_all(models_dir)?;
    let callback = Arc::new(Mutex::new(on_event));

    let targets: [(u8, &str, &str); 2] = [
        (1, OCR_DETECTION_MODEL_FILE, OCR_DETECTION_MODEL_URL),
        (2, OCR_RECOGNITION_MODEL_FILE, OCR_RECOGNITION_MODEL_URL),
    ];

    for (step, file_name, url) in targets {
        let final_path = models_dir.join(file_name);
        let (installed, bytes) = file_size_if_valid(&final_path);
        if installed {
            if let Ok(mut cb) = callback.lock() {
                cb(OcrDownloadEvent {
                    model_name: file_name.to_string(),
                    step,
                    total_steps: 2,
                    percent: 100.0,
                    downloaded_bytes: bytes,
                    total_bytes: Some(bytes),
                });
            }
            continue;
        }

        let part_path = models_dir.join(format!("{file_name}.part"));
        let cb_clone = callback.clone();
        let name_owned = file_name.to_string();
        download_file(
            &format!("ocr-model-{step}"),
            url,
            &part_path,
            4,
            cancel_flag.clone(),
            move |p| {
                if let Ok(mut cb) = cb_clone.lock() {
                    cb(OcrDownloadEvent {
                        model_name: name_owned.clone(),
                        step,
                        total_steps: 2,
                        percent: p.percent,
                        downloaded_bytes: p.downloaded_bytes,
                        total_bytes: p.total_bytes,
                    });
                }
            },
        )
        .await?;

        // On Windows, `rename` fails if the destination already exists.
        if final_path.exists() {
            let _ = std::fs::remove_file(&final_path);
        }
        std::fs::rename(&part_path, &final_path)?;
    }

    Ok(get_ocr_models_status(models_dir))
}

/// Runs 100% offline text detection & recognition on an image using `ocrs` + `rten`.
pub fn extract_text_from_image(
    image_path: &Path,
    models_dir: &Path,
) -> Result<OcrResult, OmniError> {
    let started = Instant::now();
    let det_path = models_dir.join(OCR_DETECTION_MODEL_FILE);
    let rec_path = models_dir.join(OCR_RECOGNITION_MODEL_FILE);
    let (det_ok, _) = file_size_if_valid(&det_path);
    let (rec_ok, _) = file_size_if_valid(&rec_path);

    if !det_ok || !rec_ok {
        return Err(OmniError::NotFound {
            item: "Model OCR (text-detection.onnx / text-recognition.onnx) belum diunduh. Unduh model dulu di panel OCR Offline.".into(),
        });
    }

    let det_model = Model::load_file(&det_path).map_err(|e| OmniError::Processing {
        message: format!("Failed to load OCR detection model: {e}"),
    })?;
    let rec_model = Model::load_file(&rec_path).map_err(|e| OmniError::Processing {
        message: format!("Failed to load OCR recognition model: {e}"),
    })?;

    let params = OcrEngineParams {
        detection_model: Some(det_model),
        recognition_model: Some(rec_model),
        ..Default::default()
    };
    let engine = OcrEngine::new(params).map_err(|e| OmniError::Processing {
        message: format!("Failed to initialize ocrs engine: {e}"),
    })?;

    let rgb = image::open(image_path)
        .map_err(|e| OmniError::Processing {
            message: format!("Failed to open image '{}': {e}", image_path.display()),
        })?
        .into_rgb8();

    let img_source =
        ImageSource::from_bytes(rgb.as_raw(), rgb.dimensions()).map_err(|e| OmniError::Processing {
            message: format!("Failed to prepare OCR image source: {e}"),
        })?;
    let ocr_input = engine.prepare_input(img_source).map_err(|e| OmniError::Processing {
        message: format!("Failed to preprocess OCR input: {e}"),
    })?;
    let word_rects = engine.detect_words(&ocr_input).map_err(|e| OmniError::Processing {
        message: format!("OCR text detection failed: {e}"),
    })?;
    let line_rects = engine.find_text_lines(&ocr_input, &word_rects);
    let line_texts = engine
        .recognize_text(&ocr_input, &line_rects)
        .map_err(|e| OmniError::Processing {
            message: format!("OCR text recognition failed: {e}"),
        })?;

    let lines: Vec<String> = line_texts
        .iter()
        .flatten()
        .map(|l| l.to_string().trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();

    let line_count = lines.len();
    let text = lines.join("\n");
    let word_count = text.split_whitespace().count();

    Ok(OcrResult {
        input_path: image_path.display().to_string(),
        text,
        line_count,
        word_count,
        elapsed_ms: started.elapsed().as_millis() as u64,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_ocr_models_status_empty_dir() {
        let dir = std::env::temp_dir().join(format!("omniforge-ocr-empty-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();

        let status = get_ocr_models_status(&dir);
        assert!(!status.ready);
        assert!(!status.detection_installed);
        assert!(!status.recognition_installed);
        assert_eq!(status.detection_bytes, 0);
        assert_eq!(status.recognition_bytes, 0);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_ocr_extract_returns_not_found_without_models() {
        let dir = std::env::temp_dir().join(format!("omniforge-ocr-missing-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let dummy_img = dir.join("sample.png");

        let err = extract_text_from_image(&dummy_img, &dir).unwrap_err();
        match err {
            OmniError::NotFound { .. } => {}
            other => panic!("Expected OmniError::NotFound, got {other:?}"),
        }

        let _ = std::fs::remove_dir_all(&dir);
    }
}
