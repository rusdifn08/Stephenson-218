pub mod ocr;
pub use ocr::{
    download_ocr_models, extract_text_from_image, get_ocr_models_dir, get_ocr_models_status,
    OcrDownloadEvent, OcrModelsStatus, OcrResult, OCR_DETECTION_MODEL_FILE,
    OCR_RECOGNITION_MODEL_FILE,
};

use image::codecs::jpeg::JpegEncoder;
use image::{DynamicImage, GenericImageView, ImageBuffer, Luma, Rgb, RgbImage};
use imageproc::contrast::otsu_level;
use imageproc::geometric_transformations::{warp, Interpolation, Projection};
use lopdf::content::{Content, Operation};
use lopdf::{dictionary, Document, Object, Stream};
use omni_core::OmniError;
use omni_pdf::{inspect_pdf, PdfInfo};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ScanFilter {
    Original,
    Grayscale,
    BlackAndWhite,
    MagicColor,
    HighContrast,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CornerPoints {
    pub top_left: (f32, f32),
    pub top_right: (f32, f32),
    pub bottom_right: (f32, f32),
    pub bottom_left: (f32, f32),
}

impl CornerPoints {
    pub fn full_frame() -> Self {
        Self {
            top_left: (0.0, 0.0),
            top_right: (1.0, 0.0),
            bottom_right: (1.0, 1.0),
            bottom_left: (0.0, 1.0),
        }
    }

    fn is_nearly_full_frame(&self) -> bool {
        let eps = 0.015f32;
        self.top_left.0 < eps
            && self.top_left.1 < eps
            && (1.0 - self.top_right.0) < eps
            && self.top_right.1 < eps
            && (1.0 - self.bottom_right.0) < eps
            && (1.0 - self.bottom_right.1) < eps
            && self.bottom_left.0 < eps
            && (1.0 - self.bottom_left.1) < eps
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanPageResult {
    pub input_path: String,
    pub output_path: String,
    pub width: u32,
    pub height: u32,
    pub output_bytes: u64,
    pub filter: ScanFilter,
    pub cropped: bool,
}

fn default_safe_bounds() -> CornerPoints {
    CornerPoints {
        top_left: (0.04, 0.04),
        top_right: (0.96, 0.04),
        bottom_right: (0.96, 0.96),
        bottom_left: (0.04, 0.96),
    }
}

/// Detects approximate normalized 4-corner document bounds on a contrasting background.
pub fn detect_document_bounds(input_path: &Path) -> Result<CornerPoints, OmniError> {
    let img = image::open(input_path).map_err(|e| OmniError::Processing {
        message: format!("Failed to open image '{}': {e}", input_path.display()),
    })?;
    Ok(detect_bounds_from_image(&img))
}

fn detect_bounds_from_image(img: &DynamicImage) -> CornerPoints {
    let (orig_w, orig_h) = img.dimensions();
    if orig_w < 16 || orig_h < 16 {
        return default_safe_bounds();
    }

    // Downsample for fast deterministic edge/paper bounding detection
    let thumb = img.thumbnail(320, 320).to_luma8();
    let (w, h) = thumb.dimensions();
    let threshold = otsu_level(&thumb).max(90);

    // Find extreme foreground (bright paper) pixels using (x+y) and (x-y) diagonals
    let mut found = 0usize;
    let mut tl = (w, h);
    let mut tr = (0u32, h);
    let mut br = (0u32, 0u32);
    let mut bl = (w, 0u32);

    let mut min_sum = i64::MAX;
    let mut max_sum = i64::MIN;
    let mut max_diff = i64::MIN;
    let mut min_diff = i64::MAX;

    for y in 0..h {
        for x in 0..w {
            if thumb.get_pixel(x, y)[0] >= threshold {
                found += 1;
                let xi = x as i64;
                let yi = y as i64;
                let sum = xi + yi;
                let diff = xi - yi;
                if sum < min_sum {
                    min_sum = sum;
                    tl = (x, y);
                }
                if sum > max_sum {
                    max_sum = sum;
                    br = (x, y);
                }
                if diff > max_diff {
                    max_diff = diff;
                    tr = (x, y);
                }
                if diff < min_diff {
                    min_diff = diff;
                    bl = (x, y);
                }
            }
        }
    }

    let total = (w * h) as usize;
    // Reject degenerate masks (flat dark or flat white scenes)
    if found < total / 10 || found > (total * 96) / 100 {
        return default_safe_bounds();
    }

    let wf = (w - 1).max(1) as f32;
    let hf = (h - 1).max(1) as f32;

    let corners = CornerPoints {
        top_left: (tl.0 as f32 / wf, tl.1 as f32 / hf),
        top_right: (tr.0 as f32 / wf, tr.1 as f32 / hf),
        bottom_right: (br.0 as f32 / wf, br.1 as f32 / hf),
        bottom_left: (bl.0 as f32 / wf, bl.1 as f32 / hf),
    };

    // Sanity check span
    let span_x = (corners.top_right.0 - corners.top_left.0).max(corners.bottom_right.0 - corners.bottom_left.0);
    let span_y = (corners.bottom_left.1 - corners.top_left.1).max(corners.bottom_right.1 - corners.top_right.1);
    if span_x < 0.25 || span_y < 0.25 {
        return default_safe_bounds();
    }
    corners
}

fn dist(a: (f32, f32), b: (f32, f32)) -> f32 {
    ((a.0 - b.0).powi(2) + (a.1 - b.1).powi(2)).sqrt()
}

fn warp_document(img: &RgbImage, corners: &CornerPoints) -> RgbImage {
    let (w, h) = img.dimensions();
    let wf = (w - 1).max(1) as f32;
    let hf = (h - 1).max(1) as f32;

    let from = [
        (corners.top_left.0.clamp(0.0, 1.0) * wf, corners.top_left.1.clamp(0.0, 1.0) * hf),
        (corners.top_right.0.clamp(0.0, 1.0) * wf, corners.top_right.1.clamp(0.0, 1.0) * hf),
        (corners.bottom_right.0.clamp(0.0, 1.0) * wf, corners.bottom_right.1.clamp(0.0, 1.0) * hf),
        (corners.bottom_left.0.clamp(0.0, 1.0) * wf, corners.bottom_left.1.clamp(0.0, 1.0) * hf),
    ];

    let out_w = dist(from[0], from[1]).max(dist(from[3], from[2])).round().max(16.0) as u32;
    let out_h = dist(from[0], from[3]).max(dist(from[1], from[2])).round().max(16.0) as u32;

    let to = [
        (0.0, 0.0),
        ((out_w - 1) as f32, 0.0),
        ((out_w - 1) as f32, (out_h - 1) as f32),
        (0.0, (out_h - 1) as f32),
    ];

    if let Some(proj) = Projection::from_control_points(from, to) {
        let warped = warp(img, &proj, Interpolation::Bilinear, Rgb([255, 255, 255]));
        // imageproc::warp keeps source dimensions; crop to destination rectangle
        let cw = out_w.min(warped.width());
        let ch = out_h.min(warped.height());
        let mut out = RgbImage::new(cw, ch);
        for y in 0..ch {
            for x in 0..cw {
                out.put_pixel(x, y, *warped.get_pixel(x, y));
            }
        }
        out
    } else {
        img.clone()
    }
}

fn apply_filter(img: RgbImage, filter: ScanFilter) -> RgbImage {
    match filter {
        ScanFilter::Original => img,
        ScanFilter::Grayscale => {
            let mut out = RgbImage::new(img.width(), img.height());
            for (x, y, px) in img.enumerate_pixels() {
                let l = (0.299 * px[0] as f32 + 0.587 * px[1] as f32 + 0.114 * px[2] as f32) as u8;
                out.put_pixel(x, y, Rgb([l, l, l]));
            }
            out
        }
        ScanFilter::BlackAndWhite => {
            let gray: ImageBuffer<Luma<u8>, Vec<u8>> = DynamicImage::ImageRgb8(img).to_luma8();
            let thresh = otsu_level(&gray);
            let mut out = RgbImage::new(gray.width(), gray.height());
            for (x, y, px) in gray.enumerate_pixels() {
                let v = if px[0] >= thresh { 255 } else { 0 };
                out.put_pixel(x, y, Rgb([v, v, v]));
            }
            out
        }
        ScanFilter::MagicColor => {
            let mut out = RgbImage::new(img.width(), img.height());
            for (x, y, px) in img.enumerate_pixels() {
                let boost = |c: u8| -> u8 {
                    // Gently lift paper whites and deepen ink shadows
                    let v = (c as f32 - 128.0) * 1.28 + 146.0;
                    v.clamp(0.0, 255.0) as u8
                };
                out.put_pixel(x, y, Rgb([boost(px[0]), boost(px[1]), boost(px[2])]));
            }
            out
        }
        ScanFilter::HighContrast => {
            let mut out = RgbImage::new(img.width(), img.height());
            for (x, y, px) in img.enumerate_pixels() {
                let l = 0.299 * px[0] as f32 + 0.587 * px[1] as f32 + 0.114 * px[2] as f32;
                let v = ((l - 128.0) * 1.7 + 135.0).clamp(0.0, 255.0) as u8;
                out.put_pixel(x, y, Rgb([v, v, v]));
            }
            out
        }
    }
}

/// Processes a scanned document page (optional perspective crop + document enhancement filter).
pub fn process_scan_page(
    input_path: &Path,
    output_path: &Path,
    corners: Option<CornerPoints>,
    filter: ScanFilter,
) -> Result<ScanPageResult, OmniError> {
    let img = image::open(input_path).map_err(|e| OmniError::Processing {
        message: format!("Failed to decode image '{}': {e}", input_path.display()),
    })?;
    let rgb = img.to_rgb8();

    let (warped, cropped) = match corners {
        Some(c) if !c.is_nearly_full_frame() => (warp_document(&rgb, &c), true),
        _ => (rgb, false),
    };

    let processed = apply_filter(warped, filter);
    let width = processed.width();
    let height = processed.height();

    if let Some(parent) = output_path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    processed.save(output_path).map_err(|e| OmniError::Io {
        message: format!("Failed to save scanned page '{}': {e}", output_path.display()),
    })?;

    let output_bytes = std::fs::metadata(output_path)?.len();
    Ok(ScanPageResult {
        input_path: input_path.display().to_string(),
        output_path: output_path.display().to_string(),
        width,
        height,
        output_bytes,
        filter,
        cropped,
    })
}

/// Exports one or more scanned images into a clean, watermark-free multi-page A4 PDF.
pub fn export_scans_to_pdf(image_paths: &[PathBuf], output_pdf: &Path) -> Result<PdfInfo, OmniError> {
    if image_paths.is_empty() {
        return Err(OmniError::InvalidInput {
            message: "At least one scanned image is required to export PDF".into(),
        });
    }

    let mut doc = Document::with_version("1.5");
    let pages_id = doc.new_object_id();
    let mut kids = Vec::with_capacity(image_paths.len());

    // Standard A4 in PDF points (72 DPI)
    const A4_W: f32 = 595.0;
    const A4_H: f32 = 842.0;

    for img_path in image_paths {
        let img = image::open(img_path).map_err(|e| OmniError::Processing {
            message: format!("Failed to read scan '{}': {e}", img_path.display()),
        })?;
        let rgb = img.to_rgb8();
        let (w, h) = rgb.dimensions();

        let mut jpeg_bytes = Vec::new();
        let mut encoder = JpegEncoder::new_with_quality(&mut jpeg_bytes, 86);
        encoder
            .encode_image(&DynamicImage::ImageRgb8(rgb))
            .map_err(|e| OmniError::Processing {
                message: format!("JPEG encoding failed: {e}"),
            })?;

        let image_stream = Stream::new(
            dictionary! {
                "Type" => "XObject",
                "Subtype" => "Image",
                "Width" => w as i64,
                "Height" => h as i64,
                "ColorSpace" => "DeviceRGB",
                "BitsPerComponent" => 8,
                "Filter" => "DCTDecode",
                "Length" => jpeg_bytes.len() as i64,
            },
            jpeg_bytes,
        );
        let img_id = doc.add_object(image_stream);

        // Fit image proportionally inside A4 with small margin
        let margin = 18.0f32;
        let max_w = A4_W - margin * 2.0;
        let max_h = A4_H - margin * 2.0;
        let scale = (max_w / w as f32).min(max_h / h as f32);
        let draw_w = w as f32 * scale;
        let draw_h = h as f32 * scale;
        let x = (A4_W - draw_w) / 2.0;
        let y = (A4_H - draw_h) / 2.0;

        let content = Content {
            operations: vec![
                Operation::new("q", vec![]),
                Operation::new(
                    "cm",
                    vec![
                        draw_w.into(),
                        0.into(),
                        0.into(),
                        draw_h.into(),
                        x.into(),
                        y.into(),
                    ],
                ),
                Operation::new("Do", vec![Object::Name(b"Im1".to_vec())]),
                Operation::new("Q", vec![]),
            ],
        };
        let content_bytes = content.encode().map_err(|e| OmniError::Processing {
            message: format!("PDF content encode failed: {e}"),
        })?;
        let content_id = doc.add_object(Stream::new(dictionary! {}, content_bytes));

        let resources = dictionary! {
            "XObject" => dictionary! {
                "Im1" => img_id,
            },
        };
        let page_id = doc.add_object(dictionary! {
            "Type" => "Page",
            "Parent" => pages_id,
            "MediaBox" => vec![0.into(), 0.into(), A4_W.into(), A4_H.into()],
            "Resources" => resources,
            "Contents" => content_id,
        });
        kids.push(page_id.into());
    }

    let pages = dictionary! {
        "Type" => "Pages",
        "Kids" => kids,
        "Count" => image_paths.len() as i64,
    };
    doc.objects.insert(pages_id, Object::Dictionary(pages));

    let catalog_id = doc.add_object(dictionary! {
        "Type" => "Catalog",
        "Pages" => pages_id,
    });
    doc.trailer.set("Root", catalog_id);

    if let Some(parent) = output_pdf.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    doc.save(output_pdf).map_err(|e| OmniError::Io {
        message: format!("Failed to save scanned PDF '{}': {e}", output_pdf.display()),
    })?;

    inspect_pdf(output_pdf)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_synthetic_doc(path: &Path) {
        let mut img = RgbImage::from_pixel(240, 320, Rgb([25, 25, 30]));
        for y in 40..280 {
            for x in 30..210 {
                img.put_pixel(x, y, Rgb([242, 240, 236]));
            }
        }
        // Fake dark text bars
        for y in (80..220).step_by(24) {
            for x in 55..185 {
                for dy in 0..4 {
                    img.put_pixel(x, y + dy, Rgb([20, 20, 25]));
                }
            }
        }
        img.save(path).unwrap();
    }

    #[test]
    fn test_detect_process_and_export_multipage_pdf() {
        let dir = std::env::temp_dir().join(format!("omniforge-scan-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let raw1 = dir.join("raw1.png");
        let raw2 = dir.join("raw2.png");
        let scan1 = dir.join("scan1.png");
        let scan2 = dir.join("scan2.png");
        let pdf_out = dir.join("scanned.pdf");

        make_synthetic_doc(&raw1);
        make_synthetic_doc(&raw2);

        let bounds = detect_document_bounds(&raw1).unwrap();
        assert!(bounds.top_left.0 > 0.05 && bounds.top_left.0 < 0.25);
        assert!(bounds.bottom_right.0 > 0.75 && bounds.bottom_right.0 < 0.95);

        let r1 = process_scan_page(&raw1, &scan1, Some(bounds), ScanFilter::BlackAndWhite).unwrap();
        assert!(r1.cropped);
        assert!(r1.output_bytes > 0);

        let r2 = process_scan_page(&raw2, &scan2, Some(bounds), ScanFilter::MagicColor).unwrap();
        assert!(r2.output_bytes > 0);

        let pdf = export_scans_to_pdf(&[scan1, scan2], &pdf_out).unwrap();
        assert_eq!(pdf.page_count, 2);
        assert!(pdf.file_size_bytes > 500);

        let _ = std::fs::remove_dir_all(&dir);
    }
}
