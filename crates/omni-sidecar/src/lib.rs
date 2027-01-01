use omni_core::{extract_zip_safe, verify_sha256, OmniError};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

const DEFAULT_SIDECARS_JSON: &str = include_str!("../../../manifests/sidecars.json");

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SidecarEntry {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub license: String,
    pub platforms: Vec<String>,
    pub version: String,
    pub description: String,
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SidecarCatalog {
    pub schema_version: u32,
    pub items: Vec<SidecarEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SidecarView {
    #[serde(flatten)]
    pub entry: SidecarEntry,
    pub installed: bool,
    pub install_dir: Option<String>,
}

pub fn default_sidecars() -> Result<SidecarCatalog, OmniError> {
    serde_json::from_str(DEFAULT_SIDECARS_JSON).map_err(|e| OmniError::Processing {
        message: format!("Invalid sidecars manifest JSON: {e}"),
    })
}

pub fn get_sidecars_root_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        return PathBuf::from(local).join("OmniForge").join("sidecars");
    }
    #[cfg(target_os = "macos")]
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home)
            .join("Library")
            .join("Application Support")
            .join("OmniForge")
            .join("sidecars");
    }
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home)
            .join(".local")
            .join("share")
            .join("omniforge")
            .join("sidecars");
    }
    PathBuf::from("sidecars")
}

fn dir_has_files(dir: &Path) -> bool {
    std::fs::read_dir(dir)
        .map(|mut rd| rd.next().is_some())
        .unwrap_or(false)
}

pub fn list_sidecars_with_status(root: &Path) -> Result<Vec<SidecarView>, OmniError> {
    let catalog = default_sidecars()?;
    Ok(catalog
        .items
        .into_iter()
        .map(|entry| {
            let dir = root.join(&entry.id);
            let installed = dir.is_dir() && dir_has_files(&dir);
            SidecarView {
                entry,
                installed,
                install_dir: if installed {
                    Some(dir.display().to_string())
                } else {
                    None
                },
            }
        })
        .collect())
}

/// Imports a verified offline sidecar pack (.zip or raw binary/model file) into `root/<id>/`.
pub fn install_sidecar_offline(
    root: &Path,
    id: &str,
    source_path: &Path,
    expected_sha256: Option<&str>,
) -> Result<PathBuf, OmniError> {
    if !source_path.is_file() {
        return Err(OmniError::NotFound {
            item: source_path.display().to_string(),
        });
    }
    if let Some(expected) = expected_sha256 {
        verify_sha256(source_path, expected)?;
    }

    let safe_id = omni_core::validate_archive_entry_path(Path::new(id))?;
    let target_dir = root.join(safe_id);
    let staging = root.join(format!(".staging-{}", id));
    let _ = std::fs::remove_dir_all(&staging);
    std::fs::create_dir_all(&staging)?;

    let is_zip = source_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.eq_ignore_ascii_case("zip"))
        .unwrap_or(false);

    if is_zip {
        extract_zip_safe(source_path, &staging)?;
    } else {
        let file_name = source_path
            .file_name()
            .ok_or_else(|| OmniError::InvalidInput {
                message: "Source file has no filename".into(),
            })?;
        std::fs::copy(source_path, staging.join(file_name))?;
    }

    if target_dir.exists() {
        let _ = std::fs::remove_dir_all(&target_dir);
    }
    std::fs::rename(&staging, &target_dir)?;
    Ok(target_dir)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_default_sidecars_and_offline_install() {
        let catalog = default_sidecars().unwrap();
        assert!(catalog.items.iter().any(|s| s.id == "yt-dlp"));
        assert!(catalog.items.iter().any(|s| s.id == "ffmpeg-lgpl"));

        let dir = std::env::temp_dir().join(format!("omniforge-sc-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let src = dir.join("mock.rten");
        std::fs::write(&src, b"model-weights").unwrap();
        let sha = omni_core::sha256_bytes(b"model-weights");

        let root = dir.join("sidecars");
        install_sidecar_offline(&root, "ocrs-models", &src, Some(&sha)).unwrap();
        let views = list_sidecars_with_status(&root).unwrap();
        let ocrs = views.into_iter().find(|v| v.entry.id == "ocrs-models").unwrap();
        assert!(ocrs.installed);

        let _ = std::fs::remove_dir_all(&dir);
    }
}
