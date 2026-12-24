use crate::exiftool::{ExifToolProcess, StripOptions};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ConflictMode {
    Skip,
    Overwrite,
    RenameSuffix,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchCleanRequest {
    pub input_dir: String,
    pub output_dir: String,
    pub recursive: bool,
    pub extensions: Vec<String>,
    pub conflict_mode: ConflictMode,
    pub strip_options: StripOptions,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchProgressEvent {
    pub current: usize,
    pub total: usize,
    pub file_name: String,
    pub status: String, // "cleaned" | "skipped" | "failed"
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchFileError {
    pub file_path: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchCleanReport {
    pub total: usize,
    pub cleaned: usize,
    pub skipped: usize,
    pub failed: usize,
    pub cancelled: bool,
    pub errors: Vec<BatchFileError>,
}

/// Recursively or shallowly discover matching image files in `folder`.
pub fn scan_image_files(folder: &Path, recursive: bool, extensions: &[String]) -> Vec<PathBuf> {
    let normalized_exts: Vec<String> = extensions
        .iter()
        .map(|e| e.trim().trim_start_matches('.').to_lowercase())
        .collect();

    let mut results = Vec::new();
    collect_files(folder, recursive, &normalized_exts, &mut results);
    results.sort();
    results
}

fn collect_files(dir: &Path, recursive: bool, exts: &[String], out: &mut Vec<PathBuf>) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            if recursive {
                collect_files(&path, true, exts, out);
            }
        } else if path.is_file() {
            let ext = path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_lowercase();
            if exts.iter().any(|allowed| allowed == &ext) {
                out.push(path);
            }
        }
    }
}

/// Resolve the mirrored destination path inside `output_root`.
pub fn resolve_destination(src: &Path, input_root: &Path, output_root: &Path, suffix: &str) -> PathBuf {
    let rel = src.strip_prefix(input_root).unwrap_or(src);
    if suffix.is_empty() {
        return output_root.join(rel);
    }

    let parent = rel.parent().unwrap_or_else(|| Path::new(""));
    let stem = rel
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("image");
    let ext = rel.extension().and_then(|e| e.to_str()).unwrap_or("");
    let filename = if ext.is_empty() {
        format!("{stem}{suffix}")
    } else {
        format!("{stem}{suffix}.{ext}")
    };
    output_root.join(parent).join(filename)
}

/// Choose a non-colliding path with `_clean` (or `_clean_2`, ...) suffix.
fn resolve_unique_suffix_path(src: &Path, input_root: &Path, output_root: &Path) -> PathBuf {
    let candidate = resolve_destination(src, input_root, output_root, "_clean");
    if !candidate.exists() {
        return candidate;
    }
    let mut n = 2;
    loop {
        let next = resolve_destination(src, input_root, output_root, &format!("_clean_{n}"));
        if !next.exists() {
            return next;
        }
        n += 1;
    }
}

pub fn run_batch_clean<F>(
    proc: &ExifToolProcess,
    request: &BatchCleanRequest,
    cancel_flag: &Arc<AtomicBool>,
    mut on_progress: F,
) -> Result<BatchCleanReport, String>
where
    F: FnMut(BatchProgressEvent),
{
    let input_root = Path::new(&request.input_dir);
    let output_root = Path::new(&request.output_dir);

    if !input_root.is_dir() {
        return Err("Source folder does not exist or is not a directory.".to_string());
    }

    if let (Ok(in_canon), Ok(out_canon)) = (input_root.canonicalize(), output_root.canonicalize()) {
        if in_canon == out_canon {
            return Err(
                "Output folder must be different from the source folder so originals are never overwritten."
                    .to_string(),
            );
        }
    }

    let files = scan_image_files(input_root, request.recursive, &request.extensions);
    let total = files.len();

    let mut cleaned = 0usize;
    let mut skipped = 0usize;
    let mut failed = 0usize;
    let mut cancelled = false;
    let mut errors = Vec::new();

    for (idx, src) in files.iter().enumerate() {
        if cancel_flag.load(Ordering::Relaxed) {
            cancelled = true;
            break;
        }

        let file_name = src
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("unknown")
            .to_string();

        let dest = match request.conflict_mode {
            ConflictMode::Skip => {
                let d = resolve_destination(src, input_root, output_root, "");
                if d.exists() {
                    skipped += 1;
                    on_progress(BatchProgressEvent {
                        current: idx + 1,
                        total,
                        file_name,
                        status: "skipped".to_string(),
                        error: None,
                    });
                    continue;
                }
                d
            }
            ConflictMode::Overwrite => resolve_destination(src, input_root, output_root, ""),
            ConflictMode::RenameSuffix => {
                let d = resolve_destination(src, input_root, output_root, "");
                if d.exists() {
                    resolve_unique_suffix_path(src, input_root, output_root)
                } else {
                    d
                }
            }
        };

        if let Some(parent) = dest.parent() {
            if let Err(e) = std::fs::create_dir_all(parent) {
                failed += 1;
                let msg = format!("Failed to create output subfolder: {e}");
                errors.push(BatchFileError {
                    file_path: src.to_string_lossy().to_string(),
                    message: msg.clone(),
                });
                on_progress(BatchProgressEvent {
                    current: idx + 1,
                    total,
                    file_name,
                    status: "failed".to_string(),
                    error: Some(msg),
                });
                continue;
            }
        }

        let src_str = src.to_string_lossy().to_string();
        let dest_str = dest.to_string_lossy().to_string();

        match proc.strip_metadata(&src_str, &dest_str, &request.strip_options) {
            Ok(_) => {
                cleaned += 1;
                on_progress(BatchProgressEvent {
                    current: idx + 1,
                    total,
                    file_name,
                    status: "cleaned".to_string(),
                    error: None,
                });
            }
            Err(e) => {
                failed += 1;
                let msg = e.to_string();
                errors.push(BatchFileError {
                    file_path: src_str,
                    message: msg.clone(),
                });
                on_progress(BatchProgressEvent {
                    current: idx + 1,
                    total,
                    file_name,
                    status: "failed".to_string(),
                    error: Some(msg),
                });
            }
        }
    }

    Ok(BatchCleanReport {
        total,
        cleaned,
        skipped,
        failed,
        cancelled,
        errors,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn scans_images_and_skips_raw_and_non_images() {
        let dir = tempdir().unwrap();
        let sub = dir.path().join("sub");
        std::fs::create_dir_all(&sub).unwrap();

        std::fs::write(dir.path().join("a.jpg"), b"x").unwrap();
        std::fs::write(dir.path().join("b.dng"), b"x").unwrap();
        std::fs::write(dir.path().join("notes.txt"), b"x").unwrap();
        std::fs::write(sub.join("c.PNG"), b"x").unwrap();
        std::fs::write(sub.join("d.NEF"), b"x").unwrap();

        let exts = vec!["jpg".into(), "png".into()];
        let flat = scan_image_files(dir.path(), false, &exts);
        assert_eq!(flat.len(), 1);
        assert!(flat[0].ends_with("a.jpg"));

        let rec = scan_image_files(dir.path(), true, &exts);
        assert_eq!(rec.len(), 2);
        assert!(rec.iter().any(|p| p.ends_with("a.jpg")));
        assert!(rec.iter().any(|p| p.ends_with("c.PNG")));
    }

    #[test]
    fn resolves_mirrored_destination_and_suffix() {
        let in_root = Path::new("/photos/in");
        let out_root = Path::new("/photos/out");
        let src = Path::new("/photos/in/trip/day1/eagle.jpg");

        assert_eq!(
            resolve_destination(src, in_root, out_root, ""),
            PathBuf::from("/photos/out/trip/day1/eagle.jpg")
        );
        assert_eq!(
            resolve_destination(src, in_root, out_root, "_clean"),
            PathBuf::from("/photos/out/trip/day1/eagle_clean.jpg")
        );
    }
}
