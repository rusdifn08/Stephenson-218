use omni_core::{extract_zip_safe, OmniError};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::io;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

const MAX_INSPECT_ENTRIES: usize = 2_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskBucket {
    pub label: String,
    pub bytes: u64,
    pub file_count: usize,
    pub percent: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LargeFileEntry {
    pub path: String,
    pub name: String,
    pub bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskUsageReport {
    pub root_dir: String,
    pub total_bytes: u64,
    pub total_files: usize,
    pub total_dirs: usize,
    pub empty_files: usize,
    pub top_folders: Vec<DiskBucket>,
    pub top_extensions: Vec<DiskBucket>,
    pub largest_files: Vec<LargeFileEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveEntryInfo {
    pub name: String,
    pub is_dir: bool,
    pub uncompressed_bytes: u64,
    pub compressed_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveSummary {
    pub output_path: String,
    pub entry_count: usize,
    pub original_bytes: u64,
    pub archive_bytes: u64,
    pub saved_percent: f32,
}

fn to_sorted_buckets(
    map: HashMap<String, (u64, usize)>,
    total_bytes: u64,
    limit: usize,
) -> Vec<DiskBucket> {
    let mut items: Vec<DiskBucket> = map
        .into_iter()
        .map(|(label, (bytes, file_count))| DiskBucket {
            label,
            bytes,
            file_count,
            percent: if total_bytes > 0 {
                (bytes as f64 / total_bytes as f64 * 100.0) as f32
            } else {
                0.0
            },
        })
        .collect();
    items.sort_by(|a, b| b.bytes.cmp(&a.bytes).then_with(|| a.label.cmp(&b.label)));
    items.truncate(limit);
    items
}

/// Scans `root_dir` and summarizes storage usage by top-level subfolder, file extension,
/// empty file count, and largest files.
pub fn analyze_disk_usage(root_dir: &Path, top_n: usize) -> Result<DiskUsageReport, OmniError> {
    if !root_dir.is_dir() {
        return Err(OmniError::NotFound {
            item: root_dir.display().to_string(),
        });
    }

    let limit = top_n.clamp(5, 50);
    let mut total_bytes: u64 = 0;
    let mut total_files: usize = 0;
    let mut total_dirs: usize = 0;
    let mut empty_files: usize = 0;

    let mut folder_map: HashMap<String, (u64, usize)> = HashMap::new();
    let mut ext_map: HashMap<String, (u64, usize)> = HashMap::new();
    let mut largest: Vec<LargeFileEntry> = Vec::new();

    for entry in WalkDir::new(root_dir).into_iter().filter_map(Result::ok) {
        let path = entry.path();
        if path == root_dir {
            continue;
        }
        let ft = entry.file_type();
        if ft.is_dir() {
            total_dirs += 1;
            continue;
        }
        if !ft.is_file() {
            continue;
        }

        let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
        total_files += 1;
        total_bytes = total_bytes.saturating_add(size);
        if size == 0 {
            empty_files += 1;
        }

        // Immediate child folder relative to `root_dir`, or "(root)" for top-level files
        let rel = path.strip_prefix(root_dir).unwrap_or(path);
        let folder_label = {
            let mut comps = rel.components();
            match (comps.next(), comps.next()) {
                (Some(first), Some(_)) => first.as_os_str().to_string_lossy().to_string(),
                _ => "(root)".to_string(),
            }
        };
        let f_entry = folder_map.entry(folder_label).or_insert((0, 0));
        f_entry.0 = f_entry.0.saturating_add(size);
        f_entry.1 += 1;

        let ext_label = path
            .extension()
            .and_then(|e| e.to_str())
            .filter(|s| !s.is_empty())
            .map(|s| format!(".{}", s.to_ascii_lowercase()))
            .unwrap_or_else(|| "(no ext)".to_string());
        let e_entry = ext_map.entry(ext_label).or_insert((0, 0));
        e_entry.0 = e_entry.0.saturating_add(size);
        e_entry.1 += 1;

        let name = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();
        largest.push(LargeFileEntry {
            path: path.display().to_string(),
            name,
            bytes: size,
        });
    }

    largest.sort_by(|a, b| b.bytes.cmp(&a.bytes).then_with(|| a.path.cmp(&b.path)));
    largest.truncate(limit);

    Ok(DiskUsageReport {
        root_dir: root_dir.display().to_string(),
        total_bytes,
        total_files,
        total_dirs,
        empty_files,
        top_folders: to_sorted_buckets(folder_map, total_bytes, limit),
        top_extensions: to_sorted_buckets(ext_map, total_bytes, limit),
        largest_files: largest,
    })
}

/// Lists entries inside a `.zip` archive (capped to 2,000 entries for responsive UI display).
pub fn inspect_zip_archive(zip_path: &Path) -> Result<Vec<ArchiveEntryInfo>, OmniError> {
    if !zip_path.is_file() {
        return Err(OmniError::NotFound {
            item: zip_path.display().to_string(),
        });
    }
    let file = File::open(zip_path)?;
    let mut archive = ZipArchive::new(file).map_err(|e| OmniError::Processing {
        message: format!("Invalid ZIP archive '{}': {e}", zip_path.display()),
    })?;

    let count = archive.len().min(MAX_INSPECT_ENTRIES);
    let mut entries = Vec::with_capacity(count);
    for i in 0..count {
        let entry = archive.by_index(i).map_err(|e| OmniError::Processing {
            message: format!("Failed to read ZIP entry #{i}: {e}"),
        })?;
        entries.push(ArchiveEntryInfo {
            name: entry.name().to_string(),
            is_dir: entry.is_dir(),
            uncompressed_bytes: entry.size(),
            compressed_bytes: entry.compressed_size(),
        });
    }
    Ok(entries)
}

fn unique_entry_name(desired: String, used: &mut HashSet<String>) -> String {
    if used.insert(desired.clone()) {
        return desired;
    }
    let (base, ext) = match desired.rsplit_once('.') {
        Some((b, e)) if !b.ends_with('/') => (b.to_string(), format!(".{e}")),
        _ => (desired.clone(), String::new()),
    };
    let mut idx = 2usize;
    loop {
        let candidate = format!("{base}_{idx}{ext}");
        if used.insert(candidate.clone()) {
            return candidate;
        }
        idx += 1;
    }
}

fn normalize_zip_rel_path(path: &Path) -> String {
    path.components()
        .map(|c| c.as_os_str().to_string_lossy().to_string())
        .collect::<Vec<_>>()
        .join("/")
}

/// Creates a DEFLATE-compressed `.zip` archive from one or more files and/or directories.
pub fn create_zip_archive(inputs: &[PathBuf], output_zip: &Path) -> Result<ArchiveSummary, OmniError> {
    if inputs.is_empty() {
        return Err(OmniError::InvalidInput {
            message: "At least one file or folder is required to create a ZIP archive".into(),
        });
    }

    if let Some(parent) = output_zip.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }

    let out_file = File::create(output_zip)?;
    let mut writer = ZipWriter::new(out_file);
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

    let mut used_names = HashSet::new();
    let mut entry_count = 0usize;
    let mut original_bytes = 0u64;

    for input in inputs {
        if !input.exists() {
            return Err(OmniError::NotFound {
                item: input.display().to_string(),
            });
        }
        if input.is_file() {
            let file_name = input
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("file")
                .to_string();
            let entry_name = unique_entry_name(file_name, &mut used_names);
            writer
                .start_file(&entry_name, options)
                .map_err(|e| OmniError::Processing {
                    message: format!("Failed to add ZIP entry '{entry_name}': {e}"),
                })?;
            let mut src = File::open(input)?;
            let copied = io::copy(&mut src, &mut writer)?;
            original_bytes = original_bytes.saturating_add(copied);
            entry_count += 1;
        } else if input.is_dir() {
            let root_name = input
                .file_name()
                .and_then(|n| n.to_str())
                .filter(|s| !s.is_empty())
                .unwrap_or("folder")
                .to_string();

            for walk_entry in WalkDir::new(input).into_iter().filter_map(Result::ok) {
                let p = walk_entry.path();
                if !walk_entry.file_type().is_file() {
                    continue;
                }
                let rel = p.strip_prefix(input).unwrap_or(p);
                let rel_str = normalize_zip_rel_path(rel);
                if rel_str.is_empty() {
                    continue;
                }
                let raw_entry_name = format!("{root_name}/{rel_str}");
                let entry_name = unique_entry_name(raw_entry_name, &mut used_names);
                writer
                    .start_file(&entry_name, options)
                    .map_err(|e| OmniError::Processing {
                        message: format!("Failed to add ZIP entry '{entry_name}': {e}"),
                    })?;
                let mut src = File::open(p)?;
                let copied = io::copy(&mut src, &mut writer)?;
                original_bytes = original_bytes.saturating_add(copied);
                entry_count += 1;
            }
        }
    }

    writer.finish().map_err(|e| OmniError::Processing {
        message: format!("Failed to finalize ZIP archive: {e}"),
    })?;

    let archive_bytes = std::fs::metadata(output_zip)?.len();
    let saved_percent = if original_bytes > 0 {
        ((original_bytes as f64 - archive_bytes as f64) / original_bytes as f64 * 100.0) as f32
    } else {
        0.0
    };

    Ok(ArchiveSummary {
        output_path: output_zip.display().to_string(),
        entry_count,
        original_bytes,
        archive_bytes,
        saved_percent,
    })
}

/// Extracts a `.zip` archive safely using `omni_core::extract_zip_safe` (Zip-Slip protected).
pub fn extract_zip_archive(zip_path: &Path, dest_dir: &Path) -> Result<usize, OmniError> {
    let extracted = extract_zip_safe(zip_path, dest_dir)?;
    Ok(extracted.len())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_analyze_disk_usage_folders_extensions_and_empty_files() {
        let dir = std::env::temp_dir().join(format!("omniforge-disk-{}", uuid::Uuid::new_v4()));
        let sub_a = dir.join("docs");
        let sub_b = dir.join("assets");
        std::fs::create_dir_all(&sub_a).unwrap();
        std::fs::create_dir_all(&sub_b).unwrap();

        std::fs::write(dir.join("root.txt"), vec![b'r'; 100]).unwrap();
        std::fs::write(dir.join("empty.txt"), b"").unwrap();
        std::fs::write(sub_a.join("notes.txt"), vec![b'a'; 300]).unwrap();
        std::fs::write(sub_b.join("blob.bin"), vec![1u8; 600]).unwrap();

        let report = analyze_disk_usage(&dir, 10).unwrap();
        assert_eq!(report.total_files, 4);
        assert_eq!(report.total_dirs, 2);
        assert_eq!(report.empty_files, 1);
        assert_eq!(report.total_bytes, 1_000);
        assert_eq!(report.top_folders[0].label, "assets");
        assert_eq!(report.top_folders[0].bytes, 600);
        assert_eq!(report.top_extensions[0].label, ".bin");
        assert_eq!(report.largest_files[0].name, "blob.bin");
        assert_eq!(report.largest_files[0].bytes, 600);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_zip_create_inspect_and_safe_extract_roundtrip() {
        let dir = std::env::temp_dir().join(format!("omniforge-zip-{}", uuid::Uuid::new_v4()));
        let nested = dir.join("bundle");
        let extracted = dir.join("out");
        std::fs::create_dir_all(&nested).unwrap();

        let single_file = dir.join("hello.txt");
        let nested_file = nested.join("data.txt");
        let single_bytes = b"Hello OmniForge Archive Manager!".repeat(20);
        let nested_bytes = b"Nested file payload 1234567890".repeat(15);
        std::fs::write(&single_file, &single_bytes).unwrap();
        std::fs::write(&nested_file, &nested_bytes).unwrap();

        let zip_path = dir.join("test.zip");
        let summary = create_zip_archive(&[single_file, nested], &zip_path).unwrap();
        assert_eq!(summary.entry_count, 2);
        assert_eq!(summary.original_bytes, (single_bytes.len() + nested_bytes.len()) as u64);
        assert!(summary.archive_bytes > 0);
        assert!(summary.saved_percent > 50.0);

        let entries = inspect_zip_archive(&zip_path).unwrap();
        assert_eq!(entries.len(), 2);
        assert!(entries.iter().any(|e| e.name == "hello.txt"));
        assert!(entries.iter().any(|e| e.name == "bundle/data.txt"));

        let extracted_count = extract_zip_archive(&zip_path, &extracted).unwrap();
        assert_eq!(extracted_count, 2);
        assert_eq!(std::fs::read(extracted.join("hello.txt")).unwrap(), single_bytes);
        assert_eq!(
            std::fs::read(extracted.join("bundle").join("data.txt")).unwrap(),
            nested_bytes
        );

        let _ = std::fs::remove_dir_all(&dir);
    }
}
