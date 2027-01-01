use omni_core::{extract_zip_safe, validate_archive_entry_path, verify_sha256, OmniError};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Command;

const DEFAULT_CATALOG_JSON: &str = include_str!("../../../manifests/launcher-catalog.json");

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformTarget {
    pub url: String,
    pub sha256: String,
    pub size_bytes: u64,
    pub archive_type: String,
    pub executable_rel_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherAppEntry {
    pub id: String,
    pub name: String,
    pub pillar: String,
    pub license: String,
    pub description: String,
    pub version: String,
    pub portable_strategy: String,
    pub file_associations: Vec<String>,
    pub homepage: String,
    pub targets: HashMap<String, PlatformTarget>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherCatalog {
    pub schema_version: u32,
    pub updated_at: String,
    pub apps: Vec<LauncherAppEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "state", rename_all = "camelCase")]
pub enum AppInstallStatus {
    NotInstalled,
    Installed {
        version: String,
        executable_path: String,
    },
    ExternalRegistered {
        executable_path: String,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherAppView {
    #[serde(flatten)]
    pub entry: LauncherAppEntry,
    pub status: AppInstallStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct InstalledRecord {
    version: String,
    executable_path: String,
    external: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct InstalledRegistry {
    entries: HashMap<String, InstalledRecord>,
}

fn registry_path(apps_root: &Path) -> PathBuf {
    apps_root.join("installed.json")
}

fn load_registry(apps_root: &Path) -> InstalledRegistry {
    let p = registry_path(apps_root);
    std::fs::read_to_string(p)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save_registry(apps_root: &Path, reg: &InstalledRegistry) -> Result<(), OmniError> {
    std::fs::create_dir_all(apps_root)?;
    let tmp = apps_root.join("installed.json.tmp");
    let final_path = registry_path(apps_root);
    let json = serde_json::to_string_pretty(reg).map_err(|e| OmniError::Processing {
        message: format!("Failed to serialize installed.json: {e}"),
    })?;
    std::fs::write(&tmp, json)?;
    if final_path.exists() {
        let _ = std::fs::remove_file(&final_path);
    }
    std::fs::rename(&tmp, &final_path)?;
    Ok(())
}

pub fn load_catalog_from_str(json: &str) -> Result<LauncherCatalog, OmniError> {
    serde_json::from_str(json).map_err(|e| OmniError::Processing {
        message: format!("Invalid launcher catalog JSON: {e}"),
    })
}

pub fn default_catalog() -> Result<LauncherCatalog, OmniError> {
    load_catalog_from_str(DEFAULT_CATALOG_JSON)
}

pub fn current_target_key() -> &'static str {
    #[cfg(all(target_os = "windows", target_arch = "x86_64"))]
    return "windows-x64";
    #[cfg(all(target_os = "windows", target_arch = "aarch64"))]
    return "windows-arm64";
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    return "linux-x64";
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    return "macos-arm64";
    #[cfg(not(any(
        all(target_os = "windows", target_arch = "x86_64"),
        all(target_os = "windows", target_arch = "aarch64"),
        all(target_os = "linux", target_arch = "x86_64"),
        all(target_os = "macos", target_arch = "aarch64")
    )))]
    return "unknown";
}

pub fn get_apps_root_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        return PathBuf::from(local).join("OmniForge").join("apps");
    }
    #[cfg(target_os = "macos")]
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home)
            .join("Library")
            .join("Application Support")
            .join("OmniForge")
            .join("apps");
    }
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home)
            .join(".local")
            .join("share")
            .join("omniforge")
            .join("apps");
    }
    PathBuf::from("apps")
}

pub fn list_catalog_with_status(apps_root: &Path) -> Result<Vec<LauncherAppView>, OmniError> {
    let catalog = default_catalog()?;
    let reg = load_registry(apps_root);
    let target_key = current_target_key();

    let views = catalog
        .apps
        .into_iter()
        .map(|entry| {
            let status = if let Some(rec) = reg.entries.get(&entry.id) {
                if Path::new(&rec.executable_path).is_file() {
                    if rec.external {
                        AppInstallStatus::ExternalRegistered {
                            executable_path: rec.executable_path.clone(),
                        }
                    } else {
                        AppInstallStatus::Installed {
                            version: rec.version.clone(),
                            executable_path: rec.executable_path.clone(),
                        }
                    }
                } else {
                    AppInstallStatus::NotInstalled
                }
            } else if let Some(target) = entry.targets.get(target_key) {
                let candidate = apps_root
                    .join(&entry.id)
                    .join(&entry.version)
                    .join(&target.executable_rel_path);
                if candidate.is_file() {
                    AppInstallStatus::Installed {
                        version: entry.version.clone(),
                        executable_path: candidate.display().to_string(),
                    }
                } else {
                    AppInstallStatus::NotInstalled
                }
            } else {
                AppInstallStatus::NotInstalled
            };
            LauncherAppView { entry, status }
        })
        .collect();
    Ok(views)
}

pub fn register_existing_app(
    apps_root: &Path,
    app_id: &str,
    executable_path: &Path,
) -> Result<AppInstallStatus, OmniError> {
    if !executable_path.is_file() {
        return Err(OmniError::NotFound {
            item: executable_path.display().to_string(),
        });
    }
    let catalog = default_catalog()?;
    let entry = catalog
        .apps
        .iter()
        .find(|a| a.id == app_id)
        .ok_or_else(|| OmniError::NotFound {
            item: format!("Catalog app '{app_id}'"),
        })?;

    let mut reg = load_registry(apps_root);
    let exe_str = executable_path.display().to_string();
    reg.entries.insert(
        app_id.to_string(),
        InstalledRecord {
            version: entry.version.clone(),
            executable_path: exe_str.clone(),
            external: true,
        },
    );
    save_registry(apps_root, &reg)?;
    Ok(AppInstallStatus::ExternalRegistered {
        executable_path: exe_str,
    })
}

pub fn unregister_app(apps_root: &Path, app_id: &str) -> Result<(), OmniError> {
    let mut reg = load_registry(apps_root);
    reg.entries.remove(app_id);
    save_registry(apps_root, &reg)
}

pub fn install_portable_from_zip(
    apps_root: &Path,
    app_id: &str,
    version: &str,
    zip_path: &Path,
    expected_sha256: Option<&str>,
    executable_rel_path: &str,
) -> Result<AppInstallStatus, OmniError> {
    if let Some(expected) = expected_sha256 {
        verify_sha256(zip_path, expected)?;
    }

    let safe_id = validate_archive_entry_path(Path::new(app_id))?;
    let safe_ver = validate_archive_entry_path(Path::new(version))?;
    let safe_exe = validate_archive_entry_path(Path::new(executable_rel_path))?;

    let staging = apps_root.join(".staging").join(&safe_id);
    let final_dir = apps_root.join(&safe_id).join(&safe_ver);
    let _ = std::fs::remove_dir_all(&staging);
    std::fs::create_dir_all(&staging)?;

    extract_zip_safe(zip_path, &staging)?;

    let staged_exe = staging.join(&safe_exe);
    if !staged_exe.is_file() {
        let _ = std::fs::remove_dir_all(&staging);
        return Err(OmniError::NotFound {
            item: format!("Expected executable '{}' inside archive", safe_exe.display()),
        });
    }

    if let Some(parent) = final_dir.parent() {
        std::fs::create_dir_all(parent)?;
    }
    if final_dir.exists() {
        let _ = std::fs::remove_dir_all(&final_dir);
    }
    std::fs::rename(&staging, &final_dir)?;

    let final_exe = final_dir.join(&safe_exe).display().to_string();
    let mut reg = load_registry(apps_root);
    reg.entries.insert(
        app_id.to_string(),
        InstalledRecord {
            version: version.to_string(),
            executable_path: final_exe.clone(),
            external: false,
        },
    );
    save_registry(apps_root, &reg)?;

    Ok(AppInstallStatus::Installed {
        version: version.to_string(),
        executable_path: final_exe,
    })
}

pub fn validate_manifest_checksum(sha256: &str) -> Result<(), OmniError> {
    let clean = sha256.trim();
    if clean.eq_ignore_ascii_case("PENDING_UPSTREAM_PIN")
        || clean.len() != 64
        || !clean.chars().all(|c| c.is_ascii_hexdigit())
    {
        return Err(OmniError::InvalidInput {
            message: format!(
                "Manifest SHA-256 checksum is not pinned/valid yet ('{clean}'). Refusing untrusted auto-download."
            ),
        });
    }
    Ok(())
}

fn find_first_executable(dir: &Path) -> Option<PathBuf> {
    for entry in std::fs::read_dir(dir).ok()?.filter_map(Result::ok) {
        let p = entry.path();
        if p.is_dir() {
            if let Some(found) = find_first_executable(&p) {
                return Some(found);
            }
        } else if cfg!(target_os = "windows") {
            if p.extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("exe"))
                .unwrap_or(false)
            {
                return Some(p);
            }
        } else {
            return Some(p);
        }
    }
    None
}

/// Imports a local portable `.zip` archive into `apps_root/<app_id>/offline/` with Zip-Slip protection.
pub fn install_portable_offline_zip(
    apps_root: &Path,
    app_id: &str,
    zip_path: &Path,
) -> Result<AppInstallStatus, OmniError> {
    if !zip_path.is_file() {
        return Err(OmniError::NotFound {
            item: zip_path.display().to_string(),
        });
    }
    let catalog = default_catalog()?;
    let entry = catalog
        .apps
        .iter()
        .find(|a| a.id == app_id)
        .ok_or_else(|| OmniError::NotFound {
            item: format!("Catalog app '{app_id}'"),
        })?;

    let safe_id = validate_archive_entry_path(Path::new(app_id))?;
    let staging = apps_root.join(".staging-offline").join(&safe_id);
    let final_dir = apps_root.join(&safe_id).join(&entry.version);
    let _ = std::fs::remove_dir_all(&staging);
    std::fs::create_dir_all(&staging)?;

    extract_zip_safe(zip_path, &staging)?;

    let preferred_rel = entry
        .targets
        .get(current_target_key())
        .map(|t| t.executable_rel_path.clone());

    let found_rel = preferred_rel
        .as_deref()
        .and_then(|rel| {
            let safe = validate_archive_entry_path(Path::new(rel)).ok()?;
            if staging.join(&safe).is_file() {
                Some(safe)
            } else {
                None
            }
        })
        .or_else(|| {
            let first = find_first_executable(&staging)?;
            first.strip_prefix(&staging).ok().map(PathBuf::from)
        })
        .ok_or_else(|| OmniError::NotFound {
            item: format!("No executable found inside offline ZIP for '{app_id}'"),
        })?;

    if let Some(parent) = final_dir.parent() {
        std::fs::create_dir_all(parent)?;
    }
    if final_dir.exists() {
        let _ = std::fs::remove_dir_all(&final_dir);
    }
    std::fs::rename(&staging, &final_dir)?;

    let exe_str = final_dir.join(found_rel).display().to_string();
    let mut reg = load_registry(apps_root);
    reg.entries.insert(
        app_id.to_string(),
        InstalledRecord {
            version: entry.version.clone(),
            executable_path: exe_str.clone(),
            external: false,
        },
    );
    save_registry(apps_root, &reg)?;
    Ok(AppInstallStatus::Installed {
        version: entry.version.clone(),
        executable_path: exe_str,
    })
}

pub fn launch_app(apps_root: &Path, app_id: &str, file_args: &[String]) -> Result<u32, OmniError> {
    let views = list_catalog_with_status(apps_root)?;
    let view = views
        .into_iter()
        .find(|v| v.entry.id == app_id)
        .ok_or_else(|| OmniError::NotFound {
            item: format!("Catalog app '{app_id}'"),
        })?;

    let (exe_path, is_external) = match view.status {
        AppInstallStatus::Installed { executable_path, .. } => (executable_path, false),
        AppInstallStatus::ExternalRegistered { executable_path } => (executable_path, true),
        AppInstallStatus::NotInstalled => {
            return Err(OmniError::NotFound {
                item: format!("App '{app_id}' is not installed or registered yet"),
            });
        }
    };

    let mut cmd = Command::new(&exe_path);
    if !is_external {
        let cfg_dir = apps_root.join(&view.entry.id).join("config");
        let _ = std::fs::create_dir_all(&cfg_dir);
        match view.entry.portable_strategy.as_str() {
            "env-config-dir" => {
                if view.entry.id == "blender" {
                    cmd.env("BLENDER_USER_CONFIG", &cfg_dir);
                } else {
                    cmd.env("XDG_CONFIG_HOME", &cfg_dir);
                }
            }
            "cli-portable-flag" => {
                cmd.arg("--portable");
            }
            "cli-profile-flag" => {
                let profile_url = format!("file:///{}", cfg_dir.display().to_string().replace('\\', "/"));
                cmd.arg(format!("-env:UserInstallation={profile_url}"));
            }
            _ => {}
        }
    }

    for arg in file_args {
        cmd.arg(arg);
    }

    let child = cmd.spawn().map_err(|e| OmniError::Processing {
        message: format!("Failed to launch '{}': {e}", exe_path),
    })?;
    Ok(child.id())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn test_default_catalog_contains_expected_heavyweights() {
        let catalog = default_catalog().unwrap();
        assert!(catalog.apps.len() >= 9, "expected >= 9 apps, got {}", catalog.apps.len());
        let ids: Vec<&str> = catalog.apps.iter().map(|a| a.id.as_str()).collect();
        assert!(ids.contains(&"blender"));
        assert!(ids.contains(&"freecad"));
        assert!(ids.contains(&"storytold-photocraft"));
        assert!(ids.contains(&"libreoffice"));
    }

    #[test]
    fn test_register_unregister_and_portable_zip_install() {
        let dir = std::env::temp_dir().join(format!("omniforge-launcher-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let apps_root = dir.join("apps");

        // 1. Register existing executable
        let fake_exe = dir.join("blender.exe");
        std::fs::write(&fake_exe, b"MZ-fake").unwrap();
        let status = register_existing_app(&apps_root, "blender", &fake_exe).unwrap();
        assert!(matches!(status, AppInstallStatus::ExternalRegistered { .. }));

        let list = list_catalog_with_status(&apps_root).unwrap();
        let blender = list.iter().find(|a| a.entry.id == "blender").unwrap();
        assert!(matches!(blender.status, AppInstallStatus::ExternalRegistered { .. }));

        unregister_app(&apps_root, "blender").unwrap();
        let list_after = list_catalog_with_status(&apps_root).unwrap();
        let blender_after = list_after.iter().find(|a| a.entry.id == "blender").unwrap();
        assert!(matches!(blender_after.status, AppInstallStatus::NotInstalled));

        // 2. Install portable from ZIP with SHA-256 check
        let zip_path = dir.join("photocraft.zip");
        {
            let f = std::fs::File::create(&zip_path).unwrap();
            let mut zw = zip::ZipWriter::new(f);
            zw.start_file("photocraft.exe", zip::write::SimpleFileOptions::default()).unwrap();
            zw.write_all(b"MZ-photocraft").unwrap();
            zw.finish().unwrap();
        }
        let sha = omni_core::sha256_file(&zip_path).unwrap();
        let installed = install_portable_from_zip(
            &apps_root,
            "storytold-photocraft",
            "0.1.0",
            &zip_path,
            Some(&sha),
            "photocraft.exe",
        )
        .unwrap();
        assert!(matches!(installed, AppInstallStatus::Installed { .. }));

        // 3. Zero-trust checksum gate rejects placeholder
        assert!(validate_manifest_checksum("PENDING_UPSTREAM_PIN").is_err());
        assert!(validate_manifest_checksum(&sha).is_ok());

        // 4. Offline ZIP fallback discovery
        let offline_status = install_portable_offline_zip(&apps_root, "librecad", &zip_path).unwrap();
        assert!(matches!(offline_status, AppInstallStatus::Installed { .. }));

        let _ = std::fs::remove_dir_all(&dir);
    }
}
