use omni_core::OmniError;
use pulldown_cmark::{html, Event, Options, Parser, Tag};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteSummary {
    pub slug: String,
    pub title: String,
    pub updated_at_ms: u64,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarkdownRenderResult {
    pub html: String,
    pub word_count: usize,
    pub heading_count: usize,
    pub task_total: usize,
    pub task_done: usize,
}

pub fn get_notes_root_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        return PathBuf::from(local).join("OmniForge").join("notes");
    }
    #[cfg(target_os = "macos")]
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home)
            .join("Library")
            .join("Application Support")
            .join("OmniForge")
            .join("notes");
    }
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home)
            .join(".local")
            .join("share")
            .join("omniforge")
            .join("notes");
    }
    PathBuf::from("notes")
}

fn validate_slug(slug: &str) -> Result<String, OmniError> {
    let clean = slug.trim();
    if clean.is_empty()
        || clean.len() > 80
        || !clean
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err(OmniError::InvalidInput {
            message: format!("Invalid note slug '{slug}' (use letters, numbers, '-', '_')"),
        });
    }
    Ok(clean.to_string())
}

fn extract_title(slug: &str, content: &str) -> String {
    for line in content.lines() {
        let t = line.trim();
        if let Some(h) = t.strip_prefix("# ") {
            let trimmed = h.trim();
            if !trimmed.is_empty() {
                return trimmed.to_string();
            }
        }
    }
    slug.to_string()
}

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

/// Renders Markdown (GFM tables, strikethrough, tasklists) into safe escaped HTML with stats.
pub fn render_markdown_to_html(markdown: &str) -> MarkdownRenderResult {
    let mut opts = Options::empty();
    opts.insert(Options::ENABLE_TABLES);
    opts.insert(Options::ENABLE_STRIKETHROUGH);
    opts.insert(Options::ENABLE_TASKLISTS);

    let mut heading_count = 0usize;
    let mut task_total = 0usize;
    let mut task_done = 0usize;

    let parser = Parser::new_ext(markdown, opts).map(|event| match event {
        Event::Start(Tag::Heading { .. }) => {
            heading_count += 1;
            event
        }
        Event::TaskListMarker(checked) => {
            task_total += 1;
            if checked {
                task_done += 1;
            }
            event
        }
        // Escape raw inline/block HTML so untrusted markdown cannot inject <script> into WebView
        Event::Html(raw) | Event::InlineHtml(raw) => Event::Text(raw),
        other => other,
    });

    let mut out_html = String::new();
    html::push_html(&mut out_html, parser);

    let word_count = markdown.split_whitespace().count();
    MarkdownRenderResult {
        html: out_html,
        word_count,
        heading_count,
        task_total,
        task_done,
    }
}

pub fn list_notes(root: &Path) -> Result<Vec<NoteSummary>, OmniError> {
    if !root.exists() {
        return Ok(Vec::new());
    }
    let mut items = Vec::new();
    for entry in std::fs::read_dir(root)?.filter_map(Result::ok) {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("md") {
            continue;
        }
        let Some(slug) = path.file_stem().and_then(|s| s.to_str()).map(str::to_string) else {
            continue;
        };
        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let content = std::fs::read_to_string(&path).unwrap_or_default();
        let updated_at_ms = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        items.push(NoteSummary {
            title: extract_title(&slug, &content),
            slug,
            updated_at_ms,
            size_bytes: meta.len(),
        });
    }
    items.sort_by_key(|n| std::cmp::Reverse(n.updated_at_ms));
    Ok(items)
}

pub fn read_note(root: &Path, slug: &str) -> Result<String, OmniError> {
    let safe = validate_slug(slug)?;
    let path = root.join(format!("{safe}.md"));
    if !path.is_file() {
        return Err(OmniError::NotFound {
            item: path.display().to_string(),
        });
    }
    Ok(std::fs::read_to_string(path)?)
}

pub fn save_note(root: &Path, slug: &str, content: &str) -> Result<NoteSummary, OmniError> {
    let safe = validate_slug(slug)?;
    std::fs::create_dir_all(root)?;
    let path = root.join(format!("{safe}.md"));
    std::fs::write(&path, content)?;
    let meta = std::fs::metadata(&path)?;
    let updated_at_ms = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    Ok(NoteSummary {
        slug: safe.clone(),
        title: extract_title(&safe, content),
        updated_at_ms,
        size_bytes: meta.len(),
    })
}

pub fn delete_note(root: &Path, slug: &str) -> Result<(), OmniError> {
    let safe = validate_slug(slug)?;
    let path = root.join(format!("{safe}.md"));
    if path.is_file() {
        std::fs::remove_file(path)?;
    }
    Ok(())
}

pub fn export_note_to_html(title: &str, markdown: &str, output_path: &Path) -> Result<u64, OmniError> {
    let rendered = render_markdown_to_html(markdown);
    let safe_title = escape_html(title);
    let document = format!(
        r#"<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>{safe_title}</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #111827; }}
    pre, code {{ background: #f3f4f6; border-radius: 6px; }}
    code {{ padding: 2px 6px; }}
    pre {{ padding: 12px; overflow-x: auto; }}
    table {{ border-collapse: collapse; width: 100%; margin: 16px 0; }}
    th, td {{ border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }}
    blockquote {{ border-left: 4px solid #3b82f6; margin: 16px 0; padding-left: 14px; color: #4b5563; }}
  </style>
</head>
<body>
{body}
</body>
</html>
"#,
        body = rendered.html
    );

    if let Some(parent) = output_path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    std::fs::write(output_path, document.as_bytes())?;
    Ok(document.len() as u64)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_render_gfm_and_escapes_script() {
        let md = "# OmniForge\n\n- [x] Done\n- [ ] Todo\n\n<script>alert(1)</script>\n\n| A | B |\n| - | - |\n| 1 | 2 |\n";
        let res = render_markdown_to_html(md);
        assert_eq!(res.heading_count, 1);
        assert_eq!(res.task_total, 2);
        assert_eq!(res.task_done, 1);
        assert!(res.html.contains("<table>"));
        assert!(!res.html.contains("<script>"));
    }

    #[test]
    fn test_notes_crud_and_export_html() {
        let dir = std::env::temp_dir().join(format!("omniforge-notes-{}", uuid::Uuid::new_v4()));
        let saved = save_note(&dir, "daily-plan", "# Rencana Hari Ini\n\nKerjakan Wave 3").unwrap();
        assert_eq!(saved.title, "Rencana Hari Ini");

        let list = list_notes(&dir).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].slug, "daily-plan");

        let body = read_note(&dir, "daily-plan").unwrap();
        assert!(body.contains("Wave 3"));

        let html_out = dir.join("export.html");
        let bytes = export_note_to_html(&saved.title, &body, &html_out).unwrap();
        assert!(bytes > 100);
        assert!(std::fs::read_to_string(&html_out).unwrap().contains("<h1>Rencana Hari Ini</h1>"));

        assert!(save_note(&dir, "../evil", "nope").is_err());

        delete_note(&dir, "daily-plan").unwrap();
        assert!(list_notes(&dir).unwrap().is_empty());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
