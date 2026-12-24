use crate::exiftool::{probe_exiftool, ExifToolProcess, ExifToolStatus, SaveOptions, StripOptions};
use serde_json::{Map, Value};
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::State;

pub struct AppState {
    pub exiftool: Mutex<Option<ExifToolProcess>>,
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
