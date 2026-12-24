use crate::batch::{run_batch_clean, scan_image_files, BatchCleanReport, BatchCleanRequest};
use crate::exiftool::{probe_exiftool, ExifToolProcess, ExifToolStatus, SaveOptions, StripOptions};
use serde_json::{Map, Value};
use std::collections::HashMap;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, State};

pub struct AppState {
    pub exiftool: Mutex<Option<ExifToolProcess>>,
    pub cancel_batch: Arc<AtomicBool>,
}

impl AppState {
    fn ensure_exiftool(&self) -> Result<(), String> {
        let mut guard = self
            .exiftool
            .lock()
            .map_err(|_| "Failed to lock ExifTool state".to_string())?;
        if guard.is_none() {
            let proc = ExifToolProcess::spawn().map_err(|e| e.to_string())?;
            *guard = Some(proc);
        }
        Ok(())
    }
}

#[tauri::command]
pub fn check_exiftool_status() -> ExifToolStatus {
    probe_exiftool()
}

#[tauri::command]
pub fn read_photo_metadata(
    state: State<'_, AppState>,
    path: String,
) -> Result<Map<String, Value>, String> {
    state.ensure_exiftool()?;
    let mut guard = state
        .exiftool
        .lock()
        .map_err(|_| "Failed to lock ExifTool state".to_string())?;
    let proc = guard.as_mut().ok_or("ExifTool process unavailable")?;
    proc.read_metadata(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_image_preview(state: State<'_, AppState>, path: String) -> Result<String, String> {
    state.ensure_exiftool()?;
    let guard = state
        .exiftool
        .lock()
        .map_err(|_| "Failed to lock ExifTool state".to_string())?;
    let proc = guard.as_ref().ok_or("ExifTool process unavailable")?;
    proc.extract_preview(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_metadata(
    state: State<'_, AppState>,
    path: String,
    edits: HashMap<String, Value>,
    options: SaveOptions,
) -> Result<String, String> {
    state.ensure_exiftool()?;
    let guard = state
        .exiftool
        .lock()
        .map_err(|_| "Failed to lock ExifTool state".to_string())?;
    let proc = guard.as_ref().ok_or("ExifTool process unavailable")?;
    proc.write_metadata(&path, &edits, &options)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_clean_copy(
    state: State<'_, AppState>,
    src: String,
    dest: String,
    options: StripOptions,
) -> Result<String, String> {
    state.ensure_exiftool()?;
    let guard = state
        .exiftool
        .lock()
        .map_err(|_| "Failed to lock ExifTool state".to_string())?;
    let proc = guard.as_ref().ok_or("ExifTool process unavailable")?;
    proc.strip_metadata(&src, &dest, &options)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn scan_folder_images(
    folder: String,
    recursive: bool,
    extensions: Vec<String>,
) -> Result<Vec<String>, String> {
    let path = Path::new(&folder);
    if !path.is_dir() {
        return Err("Selected path is not a folder.".to_string());
    }
    Ok(scan_image_files(path, recursive, &extensions)
        .into_iter()
        .map(|p| p.to_string_lossy().to_string())
        .collect())
}

#[tauri::command]
pub async fn start_batch_clean(
    app: AppHandle,
    state: State<'_, AppState>,
    request: BatchCleanRequest,
) -> Result<BatchCleanReport, String> {
    state.cancel_batch.store(false, Ordering::Relaxed);
    state.ensure_exiftool()?;

    let guard = state
        .exiftool
        .lock()
        .map_err(|_| "Failed to lock ExifTool state".to_string())?;
    let proc = guard.as_ref().ok_or("ExifTool process unavailable")?;
    let cancel_flag = Arc::clone(&state.cancel_batch);

    run_batch_clean(proc, &request, &cancel_flag, |event| {
        let _ = app.emit("batch-clean-progress", event);
    })
}

#[tauri::command]
pub fn cancel_batch_clean(state: State<'_, AppState>) {
    state.cancel_batch.store(true, Ordering::Relaxed);
}
