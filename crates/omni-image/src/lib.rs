use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageFormat};
use omni_core::OmniError;
use oxipng::{optimize_from_memory, Options, StripChunks};
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PngCompressOptions {
    /// Optimization preset 1 (fastest) ..= 6 (maximum)
    pub level: u8,
    /// Strip safe non-essential metadata chunks
    pub strip_safe: bool,
}

impl Default for PngCompressOptions {
    fn default() -> Self {
        Self {
            level: 3,
            strip_safe: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PngCompressResult {
    pub input_path: String,
    pub output_path: String,
    pub original_bytes: u64,
    pub optimized_bytes: u64,
    pub saved_bytes: i64,
    pub saved_percent: f64,
}

fn build_oxipng_options(opts: &PngCompressOptions) -> Options {
    let level = opts.level.clamp(0, 6);
    let mut ox = Options::from_preset(level);
    if opts.strip_safe {
        ox.strip = StripChunks::Safe;
    }
    ox
}

pub fn compress_png_bytes(data: &[u8], opts: &PngCompressOptions) -> Result<Vec<u8>, OmniError> {
    if !data.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err(OmniError::InvalidInput {
            message: "Input data is not a valid PNG file header".into(),
        });
    }
    let ox_opts = build_oxipng_options(opts);
    optimize_from_memory(data, &ox_opts).map_err(|e| OmniError::Processing {
        message: format!("oxipng failed: {e}"),
    })
}

pub fn compress_png_file(
    input: &Path,
    output: &Path,
    opts: &PngCompressOptions,
) -> Result<PngCompressResult, OmniError> {
    let raw = std::fs::read(input).map_err(|e| OmniError::Io {
        message: format!("Failed to read {}: {e}", input.display()),
    })?;
    let original_bytes = raw.len() as u64;
    let optimized = compress_png_bytes(&raw, opts)?;
    let optimized_bytes = optimized.len() as u64;

    if let Some(parent) = output.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    std::fs::write(output, &optimized).map_err(|e| OmniError::Io {
        message: format!("Failed to write {}: {e}", output.display()),
    })?;

    let saved_bytes = original_bytes as i64 - optimized_bytes as i64;
    let saved_percent = if original_bytes > 0 {
        (saved_bytes as f64 / original_bytes as f64) * 100.0
    } else {
        0.0
    };

    Ok(PngCompressResult {
        input_path: input.display().to_string(),
        output_path: output.display().to_string(),
        original_bytes,
        optimized_bytes,
        saved_bytes,
        saved_percent,
    })
}

pub fn compress_png_batch<F>(
    items: &[(PathBuf, PathBuf)],
    opts: &PngCompressOptions,
    on_progress: F,
) -> Vec<Result<PngCompressResult, OmniError>>
where
    F: Fn(usize, usize, &str) + Sync + Send,
{
    let total = items.len();
    let done = AtomicUsize::new(0);
    items
        .par_iter()
        .map(|(input, output)| {
            let res = compress_png_file(input, output, opts);
            let completed = done.fetch_add(1, Ordering::Relaxed) + 1;
            let name = input
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("image.png");
            on_progress(completed, total, name);
            res
        })
        .collect()
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum TargetImageFormat {
    Png,
    Jpeg,
    Webp,
    Bmp,
    Ico,
}

impl TargetImageFormat {
    pub fn extension(&self) -> &'static str {
        match self {
            Self::Png => "png",
            Self::Jpeg => "jpg",
            Self::Webp => "webp",
            Self::Bmp => "bmp",
            Self::Ico => "ico",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageConvertOptions {
    pub format: TargetImageFormat,
    pub max_width: Option<u32>,
    pub max_height: Option<u32>,
    pub jpeg_quality: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageConvertResult {
    pub input_path: String,
    pub output_path: String,
    pub width: u32,
    pub height: u32,
    pub original_bytes: u64,
    pub output_bytes: u64,
    pub format: TargetImageFormat,
}

pub fn convert_image_file(
    input: &Path,
    output: &Path,
    opts: &ImageConvertOptions,
) -> Result<ImageConvertResult, OmniError> {
    let original_bytes = std::fs::metadata(input)
        .map_err(|_| OmniError::NotFound {
            item: input.display().to_string(),
        })?
        .len();
    let mut img = image::open(input).map_err(|e| OmniError::Processing {
        message: format!("Failed to decode image '{}': {e}", input.display()),
    })?;

    if opts.max_width.is_some() || opts.max_height.is_some() {
        let mw = opts.max_width.unwrap_or(img.width()).max(1);
        let mh = opts.max_height.unwrap_or(img.height()).max(1);
        if img.width() > mw || img.height() > mh {
            img = img.resize(mw, mh, FilterType::Lanczos3);
        }
    }

    if opts.format == TargetImageFormat::Ico && (img.width() > 256 || img.height() > 256) {
        img = img.resize(256, 256, FilterType::Lanczos3);
    }

    if let Some(parent) = output.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }

    let width = img.width();
    let height = img.height();

    match opts.format {
        TargetImageFormat::Jpeg => {
            let mut out_bytes = Vec::new();
            let quality = opts.jpeg_quality.clamp(1, 100);
            let mut encoder = JpegEncoder::new_with_quality(&mut out_bytes, quality);
            encoder
                .encode_image(&DynamicImage::ImageRgb8(img.to_rgb8()))
                .map_err(|e| OmniError::Processing {
                    message: format!("JPEG encode error: {e}"),
                })?;
            std::fs::write(output, &out_bytes)?;
        }
        TargetImageFormat::Png => {
            img.save_with_format(output, ImageFormat::Png)
                .map_err(|e| OmniError::Processing {
                    message: format!("PNG encode error: {e}"),
                })?;
        }
        TargetImageFormat::Webp => {
            img.save_with_format(output, ImageFormat::WebP)
                .map_err(|e| OmniError::Processing {
                    message: format!("WebP encode error: {e}"),
                })?;
        }
        TargetImageFormat::Bmp => {
            img.save_with_format(output, ImageFormat::Bmp)
                .map_err(|e| OmniError::Processing {
                    message: format!("BMP encode error: {e}"),
                })?;
        }
        TargetImageFormat::Ico => {
            img.save_with_format(output, ImageFormat::Ico)
                .map_err(|e| OmniError::Processing {
                    message: format!("ICO encode error: {e}"),
                })?;
        }
    }

    let output_bytes = std::fs::metadata(output)?.len();
    Ok(ImageConvertResult {
        input_path: input.display().to_string(),
        output_path: output.display().to_string(),
        width,
        height,
        original_bytes,
        output_bytes,
        format: opts.format,
    })
}

pub fn convert_image_batch(
    items: &[(PathBuf, PathBuf)],
    opts: &ImageConvertOptions,
) -> Vec<Result<ImageConvertResult, OmniError>> {
    items
        .par_iter()
        .map(|(inp, out)| convert_image_file(inp, out, opts))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn crc32(data: &[u8]) -> u32 {
        let mut crc: u32 = 0xFFFF_FFFF;
        for &b in data {
            crc ^= b as u32;
            for _ in 0..8 {
                let mask = (crc & 1).wrapping_neg() & 0xEDB8_8320;
                crc = (crc >> 1) ^ mask;
            }
        }
        !crc
    }

    fn adler32(data: &[u8]) -> u32 {
        let mut a: u32 = 1;
        let mut b: u32 = 0;
        for &byte in data {
            a = (a + byte as u32) % 65521;
            b = (b + a) % 65521;
        }
        (b << 16) | a
    }

    fn push_chunk(out: &mut Vec<u8>, tag: &[u8; 4], data: &[u8]) {
        out.extend_from_slice(&(data.len() as u32).to_be_bytes());
        let start = out.len();
        out.extend_from_slice(tag);
        out.extend_from_slice(data);
        let crc = crc32(&out[start..]);
        out.extend_from_slice(&crc.to_be_bytes());
    }

    /// Generates a valid uncompressed 16x16 RGB PNG using pure stdlib (RFC 1950 stored deflate block).
    fn make_test_png_16x16() -> Vec<u8> {
        let width: u32 = 16;
        let height: u32 = 16;
        let mut png = Vec::new();
        png.extend_from_slice(b"\x89PNG\r\n\x1a\n");

        let mut ihdr = Vec::with_capacity(13);
        ihdr.extend_from_slice(&width.to_be_bytes());
        ihdr.extend_from_slice(&height.to_be_bytes());
        ihdr.extend_from_slice(&[8, 2, 0, 0, 0]); // 8-bit RGB
        push_chunk(&mut png, b"IHDR", &ihdr);

        let mut raw = Vec::new();
        for y in 0..height {
            raw.push(0); // filter type 0
            for x in 0..width {
                raw.push(((x * 16) & 0xFF) as u8);
                raw.push(((y * 16) & 0xFF) as u8);
                raw.push(120);
            }
        }
        let len = raw.len() as u16;
        let mut zlib = Vec::with_capacity(raw.len() + 11);
        zlib.extend_from_slice(&[0x78, 0x01, 0x01]);
        zlib.extend_from_slice(&len.to_le_bytes());
        zlib.extend_from_slice(&(!len).to_le_bytes());
        zlib.extend_from_slice(&raw);
        zlib.extend_from_slice(&adler32(&raw).to_be_bytes());
        push_chunk(&mut png, b"IDAT", &zlib);

        push_chunk(&mut png, b"IEND", &[]);
        png
    }

    #[test]
    fn test_compress_png_bytes_reduces_size() {
        let raw = make_test_png_16x16();
        let opt = compress_png_bytes(&raw, &PngCompressOptions { level: 3, strip_safe: true }).unwrap();
        assert!(opt.starts_with(b"\x89PNG\r\n\x1a\n"));
        assert!(opt.len() < raw.len(), "expected compressed {} < raw {}", opt.len(), raw.len());
    }

    #[test]
    fn test_rejects_invalid_png() {
        assert!(compress_png_bytes(b"not a png", &PngCompressOptions::default()).is_err());
    }

    #[test]
    fn test_convert_image_formats_and_resize() {
        let dir = std::env::temp_dir().join(format!("omniforge-imgconv-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let src = dir.join("src.png");
        std::fs::write(&src, make_test_png_16x16()).unwrap();

        for fmt in [TargetImageFormat::Jpeg, TargetImageFormat::Webp, TargetImageFormat::Ico] {
            let out = dir.join(format!("out.{}", fmt.extension()));
            let res = convert_image_file(
                &src,
                &out,
                &ImageConvertOptions {
                    format: fmt,
                    max_width: Some(8),
                    max_height: Some(8),
                    jpeg_quality: 85,
                },
            )
            .unwrap();
            assert_eq!(res.width, 8);
            assert_eq!(res.height, 8);
            assert!(res.output_bytes > 0);
        }

        let _ = std::fs::remove_dir_all(&dir);
    }
}
