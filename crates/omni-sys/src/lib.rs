use omni_core::{sha256_bytes, sha256_file, OmniError};
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::io::Read;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

const PARTIAL_HASH_BYTES: usize = 4096;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateGroup {
    pub sha256: String,
    pub size_bytes: u64,
    pub files: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateScanReport {
    pub scanned_files: usize,
    pub total_groups: usize,
    pub duplicate_files: usize,
    pub reclaimable_bytes: u64,
    pub groups: Vec<DuplicateGroup>,
}

fn partial_hash(path: &Path) -> Result<String, OmniError> {
    let mut f = File::open(path)?;
    let mut buf = vec![0u8; PARTIAL_HASH_BYTES];
    let n = f.read(&mut buf)?;
    Ok(sha256_bytes(&buf[..n]))
}

/// Two-stage fast duplicate finder inspired by czkawka_core (size -> 4KB partial hash -> full SHA-256).
pub fn find_duplicates(root_dir: &Path, min_size_bytes: u64) -> Result<DuplicateScanReport, OmniError> {
    if !root_dir.is_dir() {
        return Err(OmniError::NotFound {
            item: root_dir.display().to_string(),
        });
    }

    let mut by_size: HashMap<u64, Vec<PathBuf>> = HashMap::new();
    let mut scanned_files = 0usize;

    for entry in WalkDir::new(root_dir).into_iter().filter_map(Result::ok) {
        if !entry.file_type().is_file() {
            continue;
        }
        let Ok(meta) = entry.metadata() else { continue };
        let size = meta.len();
        scanned_files += 1;
        if size >= min_size_bytes {
            by_size.entry(size).or_default().push(entry.into_path());
        }
    }

    // Stage 1: only hash candidates sharing the exact same byte size
    let size_candidates: Vec<(u64, PathBuf)> = by_size
        .into_iter()
        .filter(|(_, paths)| paths.len() >= 2)
        .flat_map(|(size, paths)| paths.into_iter().map(move |p| (size, p)))
        .collect();

    let partial_hashed: Vec<((u64, String), PathBuf)> = size_candidates
        .par_iter()
        .filter_map(|(size, path)| partial_hash(path).ok().map(|h| ((*size, h), path.clone())))
        .collect();

    let mut by_partial: HashMap<(u64, String), Vec<PathBuf>> = HashMap::new();
    for (key, path) in partial_hashed {
        by_partial.entry(key).or_default().push(path);
    }

    // Stage 2: full SHA-256 only for files matching both size and 4KB prefix hash
    let full_candidates: Vec<(u64, PathBuf)> = by_partial
        .into_iter()
        .filter(|(_, paths)| paths.len() >= 2)
        .flat_map(|((size, _), paths)| paths.into_iter().map(move |p| (size, p)))
        .collect();

    let full_hashed: Vec<((u64, String), PathBuf)> = full_candidates
        .par_iter()
        .filter_map(|(size, path)| sha256_file(path).ok().map(|h| ((*size, h), path.clone())))
        .collect();

    let mut by_full: HashMap<(u64, String), Vec<String>> = HashMap::new();
    for (key, path) in full_hashed {
        by_full.entry(key).or_default().push(path.display().to_string());
    }

    let mut groups: Vec<DuplicateGroup> = by_full
        .into_iter()
        .filter_map(|((size_bytes, sha256), mut files)| {
            if files.len() < 2 {
                return None;
            }
            files.sort();
            Some(DuplicateGroup {
                sha256,
                size_bytes,
                files,
            })
        })
        .collect();

    groups.sort_by_key(|g| std::cmp::Reverse(g.size_bytes * (g.files.len() as u64 - 1)));

    let duplicate_files: usize = groups.iter().map(|g| g.files.len() - 1).sum();
    let reclaimable_bytes: u64 = groups
        .iter()
        .map(|g| g.size_bytes * (g.files.len() as u64 - 1))
        .sum();

    Ok(DuplicateScanReport {
        scanned_files,
        total_groups: groups.len(),
        duplicate_files,
        reclaimable_bytes,
        groups,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameRule {
    pub find: String,
    pub replace: String,
    pub prefix: String,
    pub suffix: String,
    pub add_numbering: bool,
    pub start_number: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenamePlanItem {
    pub original_path: String,
    pub new_path: String,
    pub original_name: String,
    pub new_name: String,
    pub changed: bool,
    pub conflict: Option<String>,
}

pub fn preview_bulk_rename(paths: &[PathBuf], rule: &RenameRule) -> Vec<RenamePlanItem> {
    let mut plan: Vec<RenamePlanItem> = paths
        .iter()
        .enumerate()
        .map(|(idx, path)| {
            let original_name = path
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_string();
            let stem = path
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_string();
            let ext = path
                .extension()
                .and_then(|s| s.to_str())
                .map(|e| format!(".{e}"))
                .unwrap_or_default();

            let mut new_stem = if !rule.find.is_empty() {
                stem.replace(&rule.find, &rule.replace)
            } else {
                stem
            };
            new_stem = format!("{}{}{}", rule.prefix, new_stem, rule.suffix);
            if rule.add_numbering {
                let num = rule.start_number.saturating_add(idx as u32);
                new_stem = format!("{new_stem}_{num:03}");
            }

            let new_name = format!("{new_stem}{ext}");
            let new_path = path
                .parent()
                .map(|p| p.join(&new_name))
                .unwrap_or_else(|| PathBuf::from(&new_name));
            let changed = new_name != original_name;

            RenamePlanItem {
                original_path: path.display().to_string(),
                new_path: new_path.display().to_string(),
                original_name,
                new_name,
                changed,
                conflict: None,
            }
        })
        .collect();

    // Detect target collisions within the batch or against existing files on disk
    let mut seen: HashMap<String, usize> = HashMap::new();
    let originals: HashSet<String> = plan
        .iter()
        .map(|i| i.original_path.to_ascii_lowercase())
        .collect();

    for item in &plan {
        let key = item.new_path.to_ascii_lowercase();
        *seen.entry(key).or_insert(0) += 1;
    }

    for item in &mut plan {
        let key = item.new_path.to_ascii_lowercase();
        if seen.get(&key).copied().unwrap_or(0) > 1 {
            item.conflict = Some("Duplicate target filename in batch".into());
        } else if item.changed && !originals.contains(&key) && Path::new(&item.new_path).exists() {
            item.conflict = Some("Target file already exists on disk".into());
        }
    }

    plan
}

pub fn apply_bulk_rename(items: &[RenamePlanItem]) -> Result<usize, OmniError> {
    if let Some(c) = items.iter().find(|i| i.conflict.is_some()) {
        return Err(OmniError::InvalidInput {
            message: format!(
                "Cannot apply rename due to conflict on '{}': {}",
                c.new_name,
                c.conflict.clone().unwrap_or_default()
            ),
        });
    }

    let mut renamed = 0usize;
    for item in items {
        if !item.changed {
            continue;
        }
        std::fs::rename(&item.original_path, &item.new_path)?;
        renamed += 1;
    }
    Ok(renamed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_duplicate_finder_detects_identical_files() {
        let dir = std::env::temp_dir().join(format!("omniforge-dup-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let data = b"identical-file-contents-1234567890";
        std::fs::write(dir.join("a.txt"), data).unwrap();
        std::fs::write(dir.join("b.txt"), data).unwrap();
        std::fs::write(dir.join("unique.txt"), b"different-content").unwrap();

        let report = find_duplicates(&dir, 1).unwrap();
        assert_eq!(report.scanned_files, 3);
        assert_eq!(report.total_groups, 1);
        assert_eq!(report.duplicate_files, 1);
        assert_eq!(report.reclaimable_bytes, data.len() as u64);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_bulk_renamer_preview_conflict_and_apply() {
        let dir = std::env::temp_dir().join(format!("omniforge-ren-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let f1 = dir.join("photo_a.png");
        let f2 = dir.join("photo_b.png");
        std::fs::write(&f1, b"1").unwrap();
        std::fs::write(&f2, b"2").unwrap();

        // Collision check when both collapse to same target name
        let bad_rule = RenameRule {
            find: "photo_a".into(),
            replace: "photo_b".into(),
            prefix: String::new(),
            suffix: String::new(),
            add_numbering: false,
            start_number: 1,
        };
        let bad_plan = preview_bulk_rename(&[f1.clone(), f2.clone()], &bad_rule);
        assert!(bad_plan.iter().any(|p| p.conflict.is_some()));
        assert!(apply_bulk_rename(&bad_plan).is_err());

        // Valid rename with numbering
        let good_rule = RenameRule {
            find: "photo_".into(),
            replace: "img_".into(),
            prefix: "2026_".into(),
            suffix: "_ok".into(),
            add_numbering: true,
            start_number: 1,
        };
        let good_plan = preview_bulk_rename(&[f1, f2], &good_rule);
        assert!(good_plan.iter().all(|p| p.conflict.is_none()));
        let count = apply_bulk_rename(&good_plan).unwrap();
        assert_eq!(count, 2);
        assert!(dir.join("2026_img_a_ok_001.png").exists());
        assert!(dir.join("2026_img_b_ok_002.png").exists());

        let _ = std::fs::remove_dir_all(&dir);
    }
}
