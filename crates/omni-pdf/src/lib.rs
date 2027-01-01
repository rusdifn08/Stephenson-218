use lopdf::{dictionary, Bookmark, Document, Object, ObjectId};
use omni_core::OmniError;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfInfo {
    pub path: String,
    pub file_size_bytes: u64,
    pub page_count: u32,
    pub pdf_version: String,
}

fn load_pdf(path: &Path) -> Result<Document, OmniError> {
    Document::load(path).map_err(|e| OmniError::Processing {
        message: format!("Failed to load PDF '{}': {e}", path.display()),
    })
}

pub fn inspect_pdf(path: &Path) -> Result<PdfInfo, OmniError> {
    let meta = std::fs::metadata(path).map_err(|_| OmniError::NotFound {
        item: path.display().to_string(),
    })?;
    let doc = load_pdf(path)?;
    Ok(PdfInfo {
        path: path.display().to_string(),
        file_size_bytes: meta.len(),
        page_count: doc.get_pages().len() as u32,
        pdf_version: doc.version,
    })
}

/// Merges multiple PDF files into a single valid output PDF using object ID renumbering.
pub fn merge_pdfs(inputs: &[PathBuf], output: &Path) -> Result<PdfInfo, OmniError> {
    if inputs.len() < 2 {
        return Err(OmniError::InvalidInput {
            message: "Merging requires at least 2 input PDF files".into(),
        });
    }

    let mut max_id = 1u32;
    let mut documents_pages: BTreeMap<ObjectId, Object> = BTreeMap::new();
    let mut documents_objects: BTreeMap<ObjectId, Object> = BTreeMap::new();
    let mut document = Document::with_version("1.5");
    let mut pns: Vec<(u32, ObjectId)> = Vec::new();

    for path in inputs {
        let mut doc = load_pdf(path)?;
        doc.renumber_objects_with(max_id);
        max_id = doc.max_id + 1;

        let mut first = false;
        for (_, object_id) in doc.get_pages() {
            if !first {
                let bookmark = Bookmark::new(
                    path.file_stem()
                        .and_then(|s| s.to_str())
                        .unwrap_or("Document")
                        .to_string(),
                    [0.0, 0.0, 1.0],
                    0,
                    object_id,
                );
                let bm_id = document.add_bookmark(bookmark, None);
                pns.push((0, object_id));
                let _ = bm_id;
                first = true;
            }
            if let Ok(obj) = doc.get_object(object_id) {
                documents_pages.insert(object_id, obj.to_owned());
            }
        }
        documents_objects.extend(doc.objects);
    }

    let mut catalog_object: Option<(ObjectId, Object)> = None;
    let mut pages_object: Option<(ObjectId, Object)> = None;

    for (object_id, object) in documents_objects.iter() {
        match object.type_name().unwrap_or("") {
            "Catalog" => {
                catalog_object = Some((
                    if let Some((id, _)) = catalog_object {
                        id
                    } else {
                        *object_id
                    },
                    object.clone(),
                ));
            }
            "Pages" => {
                if let Ok(dictionary) = object.as_dict() {
                    let mut dictionary = dictionary.clone();
                    if let Some((_, ref object)) = pages_object {
                        if let Ok(old_dictionary) = object.as_dict() {
                            dictionary.extend(old_dictionary);
                        }
                    }
                    pages_object = Some((
                        if let Some((id, _)) = pages_object {
                            id
                        } else {
                            *object_id
                        },
                        Object::Dictionary(dictionary),
                    ));
                }
            }
            "Page" | "Outlines" | "Outline" => {}
            _ => {
                document.objects.insert(*object_id, object.clone());
            }
        }
    }

    let (pages_id, pages_obj) = pages_object.ok_or_else(|| OmniError::Processing {
        message: "Pages root object not found in input PDFs".into(),
    })?;
    let (catalog_id, catalog_obj) = catalog_object.ok_or_else(|| OmniError::Processing {
        message: "Catalog object not found in input PDFs".into(),
    })?;

    for (object_id, object) in &documents_pages {
        if let Ok(dictionary) = object.as_dict() {
            let mut dictionary = dictionary.clone();
            dictionary.set("Parent", pages_id);
            document
                .objects
                .insert(*object_id, Object::Dictionary(dictionary));
        }
    }

    if let Ok(dictionary) = pages_obj.as_dict() {
        let mut dictionary = dictionary.clone();
        dictionary.set("Count", documents_pages.len() as u32);
        dictionary.set(
            "Kids",
            documents_pages
                .keys()
                .map(|id| Object::Reference(*id))
                .collect::<Vec<_>>(),
        );
        document
            .objects
            .insert(pages_id, Object::Dictionary(dictionary));
    }

    if let Ok(dictionary) = catalog_obj.as_dict() {
        let mut dictionary = dictionary.clone();
        dictionary.set("Pages", pages_id);
        dictionary.remove(b"Outlines");
        document
            .objects
            .insert(catalog_id, Object::Dictionary(dictionary));
    }

    document.trailer.set("Root", catalog_id);
    document.max_id = document.objects.len() as u32;
    document.renumber_objects();
    document.adjust_zero_pages();

    if let Some(n) = document.build_outline() {
        if let Ok(Object::Dictionary(ref mut dict)) = document.get_object_mut(catalog_id) {
            dict.set("Outlines", Object::Reference(n));
        }
    }

    let _ = pns;

    if let Some(parent) = output.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    document.save(output).map_err(|e| OmniError::Io {
        message: format!("Failed to save merged PDF '{}': {e}", output.display()),
    })?;

    inspect_pdf(output)
}

/// Splits a 1-indexed inclusive page range `[start_page, end_page]` into a new PDF file.
pub fn split_pdf(
    input: &Path,
    start_page: u32,
    end_page: u32,
    output: &Path,
) -> Result<PdfInfo, OmniError> {
    let mut doc = load_pdf(input)?;
    let total_pages = doc.get_pages().len() as u32;
    if total_pages == 0 {
        return Err(OmniError::InvalidInput {
            message: "Input PDF has 0 pages".into(),
        });
    }
    if start_page == 0 || end_page < start_page || end_page > total_pages {
        return Err(OmniError::InvalidInput {
            message: format!(
                "Invalid page range {start_page}..={end_page} (document has {total_pages} pages)"
            ),
        });
    }

    let to_delete: Vec<u32> = (1..=total_pages)
        .filter(|&p| p < start_page || p > end_page)
        .collect();
    if !to_delete.is_empty() {
        doc.delete_pages(&to_delete);
    }
    doc.prune_objects();

    if let Some(parent) = output.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    doc.save(output).map_err(|e| OmniError::Io {
        message: format!("Failed to save split PDF '{}': {e}", output.display()),
    })?;

    inspect_pdf(output)
}

/// Helper used by tests to create a minimal valid 1-page PDF file.
pub fn create_blank_single_page_pdf(output: &Path) -> Result<(), OmniError> {
    let mut doc = Document::with_version("1.5");
    let pages_id = doc.new_object_id();
    let page_id = doc.add_object(dictionary! {
        "Type" => "Page",
        "Parent" => pages_id,
        "MediaBox" => vec![0.into(), 0.into(), 595.into(), 842.into()],
    });
    let pages = dictionary! {
        "Type" => "Pages",
        "Kids" => vec![page_id.into()],
        "Count" => 1,
    };
    doc.objects.insert(pages_id, Object::Dictionary(pages));
    let catalog_id = doc.add_object(dictionary! {
        "Type" => "Catalog",
        "Pages" => pages_id,
    });
    doc.trailer.set("Root", catalog_id);
    doc.save(output).map_err(|e| OmniError::Io {
        message: format!("Failed to write blank PDF: {e}"),
    })?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_inspect_merge_split_roundtrip() {
        let dir = std::env::temp_dir().join(format!("omniforge-pdf-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let a = dir.join("a.pdf");
        let b = dir.join("b.pdf");
        let merged = dir.join("merged.pdf");
        let split = dir.join("split.pdf");

        create_blank_single_page_pdf(&a).unwrap();
        create_blank_single_page_pdf(&b).unwrap();

        let info_a = inspect_pdf(&a).unwrap();
        assert_eq!(info_a.page_count, 1);

        let info_merged = merge_pdfs(&[a.clone(), b.clone()], &merged).unwrap();
        assert_eq!(info_merged.page_count, 2);

        let info_split = split_pdf(&merged, 1, 1, &split).unwrap();
        assert_eq!(info_split.page_count, 1);

        assert!(split_pdf(&merged, 1, 5, &split).is_err());

        let _ = std::fs::remove_dir_all(&dir);
    }
}
