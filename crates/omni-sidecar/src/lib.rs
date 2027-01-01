use omni_core::{extract_zip_safe, verify_sha256, OmniError};
use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

const DEFAULT_SIDECARS_JSON: &str = include_str!("../../../manifests/sidecars.json");

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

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
    pub executable_path: Option<String>,
    pub from_system_path: bool,
    pub detected_version: Option<String>,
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

fn expected_exe_names(id: &str) -> &'static [&'static str] {
    match id {
        "yt-dlp" => {
            if cfg!(target_os = "windows") {
                &["yt-dlp.exe"]
            } else {
                &["yt-dlp"]
            }
        }
        "ffmpeg-lgpl" => {
            if cfg!(target_os = "windows") {
                &["ffmpeg.exe"]
            } else {
                &["ffmpeg"]
            }
        }
        "pandoc" => {
            if cfg!(target_os = "windows") {
                &["pandoc.exe"]
            } else {
                &["pandoc"]
            }
        }
        _ => &[],
    }
}

fn find_file_recursive(dir: &Path, targets: &[&str]) -> Option<PathBuf> {
    if !dir.is_dir() || targets.is_empty() {
        return None;
    }
    for entry in std::fs::read_dir(dir).ok()?.filter_map(Result::ok) {
        let p = entry.path();
        if p.is_dir() {
            if let Some(found) = find_file_recursive(&p, targets) {
                return Some(found);
            }
        } else if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
            if targets.iter().any(|t| name.eq_ignore_ascii_case(t)) {
                return Some(p);
            }
        }
    }
    None
}

fn find_on_system_path(targets: &[&str]) -> Option<PathBuf> {
    let path_var = std::env::var_os("PATH")?;
    for dir in std::env::split_paths(&path_var) {
        for name in targets {
            let candidate = dir.join(name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}

/// Returns `(executable_path, from_system_path)` if installed locally or present in system PATH.
pub fn find_sidecar_executable(root: &Path, id: &str) -> Option<(PathBuf, bool)> {
    let targets = expected_exe_names(id);
    if targets.is_empty() {
        return None;
    }
    if let Some(local) = find_file_recursive(&root.join(id), targets) {
        return Some((local, false));
    }
    find_on_system_path(targets).map(|p| (p, true))
}

fn apply_no_window(cmd: &mut Command) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = cmd;
    }
}

pub fn get_sidecar_version(exe: &Path, id: &str) -> Option<String> {
    let flag = if id == "ffmpeg-lgpl" { "-version" } else { "--version" };
    let mut cmd = Command::new(exe);
    cmd.arg(flag).stdout(Stdio::piped()).stderr(Stdio::null());
    apply_no_window(&mut cmd);
    let out = cmd.output().ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    text.lines().next().map(|l| l.trim().chars().take(80).collect())
}

pub fn list_sidecars_with_status(root: &Path) -> Result<Vec<SidecarView>, OmniError> {
    let catalog = default_sidecars()?;
    Ok(catalog
        .items
        .into_iter()
        .map(|entry| {
            let dir = root.join(&entry.id);
            let local_files = dir.is_dir() && dir_has_files(&dir);
            let found = find_sidecar_executable(root, &entry.id);
            let (executable_path, from_system_path, detected_version) = match found {
                Some((p, from_sys)) => {
                    let ver = get_sidecar_version(&p, &entry.id);
                    (Some(p.display().to_string()), from_sys, ver)
                }
                None => (None, false, None),
            };
            let installed = local_files || executable_path.is_some();
            SidecarView {
                entry,
                installed,
                install_dir: if local_files {
                    Some(dir.display().to_string())
                } else {
                    None
                },
                executable_path,
                from_system_path,
                detected_version,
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

pub fn run_yt_dlp<F>(
    exe: &Path,
    url: &str,
    output_dir: &Path,
    audio_only: bool,
    on_line: F,
) -> Result<String, OmniError>
where
    F: Fn(&str),
{
    std::fs::create_dir_all(output_dir)?;
    let mut cmd = Command::new(exe);
    cmd.arg("--newline")
        .arg("-P")
        .arg(output_dir);
    if audio_only {
        cmd.args(["-x", "--audio-format", "mp3"]);
    }
    cmd.arg(url.trim())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    apply_no_window(&mut cmd);

    let mut child = cmd.spawn().map_err(|e| OmniError::Processing {
        message: format!("Failed to start yt-dlp: {e}"),
    })?;

    if let Some(stdout) = child.stdout.take() {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            on_line(&line);
        }
    }
    if let Some(stderr) = child.stderr.take() {
        for line in BufReader::new(stderr).lines().map_while(Result::ok) {
            on_line(&line);
        }
    }

    let status = child.wait()?;
    if !status.success() {
        return Err(OmniError::Processing {
            message: format!("yt-dlp exited with status {status}"),
        });
    }
    Ok(output_dir.display().to_string())
}

pub fn run_ffmpeg_convert<F>(
    exe: &Path,
    input: &Path,
    output: &Path,
    on_line: F,
) -> Result<String, OmniError>
where
    F: Fn(&str),
{
    if let Some(parent) = output.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    let mut cmd = Command::new(exe);
    cmd.arg("-y")
        .arg("-i")
        .arg(input)
        .arg(output)
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    apply_no_window(&mut cmd);

    let mut child = cmd.spawn().map_err(|e| OmniError::Processing {
        message: format!("Failed to start FFmpeg: {e}"),
    })?;

    if let Some(stderr) = child.stderr.take() {
        for line in BufReader::new(stderr).lines().map_while(Result::ok) {
            on_line(&line);
        }
    }

    let status = child.wait()?;
    if !status.success() {
        return Err(OmniError::Processing {
            message: format!("FFmpeg exited with status {status}"),
        });
    }
    Ok(output.display().to_string())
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

        // Nested ffmpeg binary lookup
        let bin_dir = root.join("ffmpeg-lgpl").join("bin");
        std::fs::create_dir_all(&bin_dir).unwrap();
        let exe_name = if cfg!(target_os = "windows") { "ffmpeg.exe" } else { "ffmpeg" };
        let fake_ffmpeg = bin_dir.join(exe_name);
        std::fs::write(&fake_ffmpeg, b"fake").unwrap();
        let (found, from_sys) = find_sidecar_executable(&root, "ffmpeg-lgpl").unwrap();
        assert!(!from_sys);
        assert_eq!(found, fake_ffmpeg);

        let _ = std::fs::remove_dir_all(&dir);
    }
}
