use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs::File;
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::sync::RwLock;
use thiserror::Error;
use uuid::Uuid;

#[derive(Debug, Error, Serialize, Deserialize, Clone)]
#[serde(tag = "code", content = "details", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OmniError {
    #[error("Permission denied for resource: {resource}")]
    PermissionDenied { resource: String },

    #[error("Invalid file handle: {handle_id}")]
    InvalidHandle { handle_id: String },

    #[error("Not found: {item}")]
    NotFound { item: String },

    #[error("SHA-256 checksum mismatch (expected {expected}, got {actual})")]
    ChecksumMismatch { expected: String, actual: String },

    #[error("Unsafe archive path rejected (Zip-Slip protection): {path}")]
    UnsafeArchivePath { path: String },

    #[error("Unsupported platform for feature: {feature}")]
    UnsupportedPlatform { feature: String },

    #[error("Invalid input: {message}")]
    InvalidInput { message: String },

    #[error("Operation cancelled")]
    Cancelled,

    #[error("I/O error: {message}")]
    Io { message: String },

    #[error("Processing error: {message}")]
    Processing { message: String },
}

impl From<std::io::Error> for OmniError {
    fn from(err: std::io::Error) -> Self {
        Self::Io {
            message: err.to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "event", content = "data", rename_all = "camelCase")]
pub enum JobEvent {
    Started {
        job_id: String,
        total: usize,
    },
    Progress {
        job_id: String,
        completed: usize,
        total: usize,
        current_item: String,
        percent: f32,
    },
    Completed {
        job_id: String,
        total: usize,
    },
    Failed {
        job_id: String,
        message: String,
    },
    Cancelled {
        job_id: String,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpaqueFileHandle {
    pub handle_id: String,
    pub name: String,
    pub size_bytes: u64,
    pub readonly: bool,
}

/// Maps opaque handle IDs to real OS paths so untrusted micro-apps never see raw filesystem paths.
#[derive(Default)]
pub struct HandleRegistry {
    entries: RwLock<HashMap<String, PathBuf>>,
}

impl HandleRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn register(&self, path: PathBuf, readonly: bool) -> Result<OpaqueFileHandle, OmniError> {
        let meta = std::fs::metadata(&path).map_err(|_| OmniError::NotFound {
            item: path.display().to_string(),
        })?;
        let handle_id = Uuid::new_v4().to_string();
        let name = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("file")
            .to_string();
        let mut map = self
            .entries
            .write()
            .map_err(|_| OmniError::Processing {
                message: "HandleRegistry lock poisoned".into(),
            })?;
        map.insert(handle_id.clone(), path);
        Ok(OpaqueFileHandle {
            handle_id,
            name,
            size_bytes: meta.len(),
            readonly,
        })
    }

    pub fn resolve(&self, handle_id: &str) -> Result<PathBuf, OmniError> {
        let map = self.entries.read().map_err(|_| OmniError::Processing {
            message: "HandleRegistry lock poisoned".into(),
        })?;
        map.get(handle_id)
            .cloned()
            .ok_or_else(|| OmniError::InvalidHandle {
                handle_id: handle_id.to_string(),
            })
    }

    pub fn remove(&self, handle_id: &str) -> bool {
        self.entries
            .write()
            .map(|mut map| map.remove(handle_id).is_some())
            .unwrap_or(false)
    }
}

pub fn sha256_bytes(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex::encode(hasher.finalize())
}

pub fn sha256_file(path: &Path) -> Result<String, OmniError> {
    let mut file = File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        let n = file.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hex::encode(hasher.finalize()))
}

pub fn verify_sha256(path: &Path, expected_hex: &str) -> Result<(), OmniError> {
    let expected = expected_hex.trim().to_ascii_lowercase();
    if expected.len() != 64 || !expected.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err(OmniError::InvalidInput {
            message: format!("Expected SHA-256 must be 64 hex chars, got '{}'", expected_hex),
        });
    }
    let actual = sha256_file(path)?;
    if actual != expected {
        return Err(OmniError::ChecksumMismatch { expected, actual });
    }
    Ok(())
}

/// Validates a relative archive entry path against Zip-Slip traversal attacks.
pub fn validate_archive_entry_path(rel: &Path) -> Result<PathBuf, OmniError> {
    let raw = rel.to_string_lossy().to_string();
    if raw.is_empty() || raw.contains('\0') {
        return Err(OmniError::UnsafeArchivePath { path: raw });
    }
    let mut clean = PathBuf::new();
    for component in rel.components() {
        match component {
            Component::Normal(part) => {
                // Reject raw Windows drive or backslash traversal embedded inside a POSIX path string
                let s = part.to_string_lossy();
                if s.contains("..") && (s.contains('/') || s.contains('\\')) {
                    return Err(OmniError::UnsafeArchivePath { path: raw });
                }
                clean.push(part);
            }
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(OmniError::UnsafeArchivePath { path: raw });
            }
        }
    }
    // Additional check for POSIX strings containing literal Windows backslashes like "..\..\evil.exe"
    if raw.split('\\').any(|seg| seg == "..") || raw.starts_with('/') || raw.starts_with('\\') {
        return Err(OmniError::UnsafeArchivePath { path: raw });
    }
    if clean.as_os_str().is_empty() {
        return Err(OmniError::UnsafeArchivePath { path: raw });
    }
    Ok(clean)
}

/// Safely extracts a ZIP archive into `dest_dir`, rejecting any Zip-Slip traversal entries.
pub fn extract_zip_safe(archive_path: &Path, dest_dir: &Path) -> Result<Vec<PathBuf>, OmniError> {
    let file = File::open(archive_path).map_err(|e| OmniError::Io {
        message: format!("Failed to open ZIP '{}': {e}", archive_path.display()),
    })?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| OmniError::Processing {
        message: format!("Invalid ZIP archive '{}': {e}", archive_path.display()),
    })?;

    std::fs::create_dir_all(dest_dir)?;
    let mut extracted = Vec::new();

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| OmniError::Processing {
            message: format!("Failed to read ZIP entry #{i}: {e}"),
        })?;
        let name = entry.name().to_string();
        let trimmed = name.trim_end_matches(['/', '\\']);
        if trimmed.is_empty() {
            continue;
        }
        let safe_rel = validate_archive_entry_path(Path::new(trimmed))?;
        let out_path = dest_dir.join(&safe_rel);

        if entry.is_dir() {
            std::fs::create_dir_all(&out_path)?;
        } else {
            if let Some(parent) = out_path.parent() {
                std::fs::create_dir_all(parent)?;
            }
            let mut out_file = File::create(&out_path)?;
            std::io::copy(&mut entry, &mut out_file)?;
            extracted.push(out_path);
        }
    }

    Ok(extracted)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sha256_known_vector() {
        assert_eq!(
            sha256_bytes(b"hello"),
            "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
        );
    }

    #[test]
    fn test_handle_registry_lifecycle() {
        let temp_file = std::env::temp_dir().join(format!("omniforge-core-test-{}.txt", Uuid::new_v4()));
        std::fs::write(&temp_file, b"payload").unwrap();

        let reg = HandleRegistry::new();
        let handle = reg.register(temp_file.clone(), true).unwrap();
        assert_eq!(handle.size_bytes, 7);
        assert_eq!(reg.resolve(&handle.handle_id).unwrap(), temp_file);
        assert!(reg.remove(&handle.handle_id));
        assert!(reg.resolve(&handle.handle_id).is_err());

        let _ = std::fs::remove_file(&temp_file);
    }

    #[test]
    fn test_zip_slip_validation() {
        assert!(validate_archive_entry_path(Path::new("bin/tool.exe")).is_ok());
        assert!(validate_archive_entry_path(Path::new("./assets/index.html")).is_ok());
        assert!(validate_archive_entry_path(Path::new("../../evil.exe")).is_err());
        assert!(validate_archive_entry_path(Path::new("foo/../../../evil.exe")).is_err());
        assert!(validate_archive_entry_path(Path::new("..\\..\\evil.exe")).is_err());
        assert!(validate_archive_entry_path(Path::new("/etc/passwd")).is_err());
    }

    #[test]
    fn test_extract_zip_safe_and_blocks_traversal() {
        use std::io::Write;
        let dir = std::env::temp_dir().join(format!("omniforge-zip-test-{}", Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();

        // 1. Valid ZIP
        let good_zip = dir.join("good.zip");
        {
            let f = File::create(&good_zip).unwrap();
            let mut zw = zip::ZipWriter::new(f);
            let opts = zip::write::SimpleFileOptions::default();
            zw.start_file("sub/hello.txt", opts).unwrap();
            zw.write_all(b"safe content").unwrap();
            zw.finish().unwrap();
        }
        let good_out = dir.join("good_out");
        let files = extract_zip_safe(&good_zip, &good_out).unwrap();
        assert_eq!(files.len(), 1);
        assert_eq!(std::fs::read_to_string(&files[0]).unwrap(), "safe content");

        // 2. Malicious Zip-Slip archive
        let bad_zip = dir.join("bad.zip");
        {
            let f = File::create(&bad_zip).unwrap();
            let mut zw = zip::ZipWriter::new(f);
            let opts = zip::write::SimpleFileOptions::default();
            zw.start_file("../../evil.txt", opts).unwrap();
            zw.write_all(b"pwned").unwrap();
            zw.finish().unwrap();
        }
        let bad_out = dir.join("bad_out");
        let err = extract_zip_safe(&bad_zip, &bad_out).unwrap_err();
        assert!(matches!(err, OmniError::UnsafeArchivePath { .. }));

        let _ = std::fs::remove_dir_all(&dir);
    }
}
