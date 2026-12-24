mod batch;
mod commands;
mod exiftool;

use commands::AppState;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(AppState {
            exiftool: Mutex::new(None),
            cancel_batch: Arc::new(AtomicBool::new(false)),
        })
        .invoke_handler(tauri::generate_handler![
            commands::check_exiftool_status,
            commands::read_photo_metadata,
            commands::get_image_preview,
            commands::save_metadata,
            commands::save_clean_copy,
            commands::scan_folder_images,
            commands::start_batch_clean,
            commands::cancel_batch_clean,
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                let state = window.state::<AppState>();
                if let Ok(mut guard) = state.exiftool.lock() {
                    if let Some(mut proc) = guard.take() {
                        proc.shutdown();
                    }
                };
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Metadata Viewer");
}
