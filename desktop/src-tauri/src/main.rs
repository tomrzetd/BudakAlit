// BudakAlit Configurator - aplikasi desktop (Tauri v2). Pembungkus tipis di atas budakalit_core.
#![cfg_attr(all(not(debug_assertions), target_os = "windows"), windows_subsystem = "windows")]

use std::io::Read;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, Manager};

#[tauri::command]
fn detect_tools() -> String {
    budakalit_core::detect_json()
}

#[tauri::command]
fn list_ports() -> String {
    budakalit_core::ports_json()
}

/// Terima zip hasil ekspor (base64) dari UI, bongkar ke folder sementara, kembalikan path folder kerja.
#[tauri::command]
fn prepare_build(zip_b64: String) -> Result<String, String> {
    let bytes = budakalit_core::b64decode(&zip_b64).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(|e| e.to_string())?;
    let base: PathBuf = std::env::temp_dir().join(format!("budakalit_build_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&base);
    std::fs::create_dir_all(&base).map_err(|e| e.to_string())?;
    let mut top = String::new();
    for i in 0..zip.len() {
        let mut f = zip.by_index(i).map_err(|e| e.to_string())?;
        let name = f.name().to_string();
        if top.is_empty() {
            top = name.split('/').next().unwrap_or("").to_string();
        }
        let out = base.join(&name);
        if name.ends_with('/') {
            std::fs::create_dir_all(&out).ok();
            continue;
        }
        if let Some(p) = out.parent() {
            std::fs::create_dir_all(p).ok();
        }
        let mut buf = Vec::new();
        f.read_to_end(&mut buf).map_err(|e| e.to_string())?;
        std::fs::write(&out, buf).map_err(|e| e.to_string())?;
    }
    Ok(base.join(top).display().to_string())
}

#[tauri::command]
async fn build(app: AppHandle, board: String, workdir: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        budakalit_core::build(&board, Path::new(&workdir), |line| {
            let _ = app.emit("job-log", line.to_string());
        })
        .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn flash(app: AppHandle, board: String, port: String, workdir: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        budakalit_core::flash(&board, &port, Path::new(&workdir), |line| {
            let _ = app.emit("job-log", line.to_string());
        })
        .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn write_zip(path: String, zip_b64: String) -> Result<String, String> {
    let bytes = budakalit_core::b64decode(&zip_b64).map_err(|e| e.to_string())?;
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    Ok(path)
}

fn dir_size(p: &Path) -> u64 {
    let mut s = 0;
    if let Ok(rd) = std::fs::read_dir(p) {
        for e in rd.flatten() {
            let q = e.path();
            if q.is_dir() { s += dir_size(&q); } else if let Ok(m) = q.metadata() { s += m.len(); }
        }
    }
    s
}

/// Hapus folder kerja sementara (sumber hasil ekstrak + artefak build) di folder temp.
#[tauri::command]
fn clear_cache() -> Result<String, String> {
    let tmp = std::env::temp_dir();
    let (mut n, mut bytes) = (0u32, 0u64);
    if let Ok(rd) = std::fs::read_dir(&tmp) {
        for e in rd.flatten() {
            let p = e.path();
            if p.is_dir() {
                if let Some(nm) = p.file_name().and_then(|x| x.to_str()) {
                    if nm.starts_with("budakalit_build") {
                        bytes += dir_size(&p);
                        if std::fs::remove_dir_all(&p).is_ok() { n += 1; }
                    }
                }
            }
        }
    }
    Ok(format!("{} folder kerja dibersihkan (~{:.1} MB)", n, bytes as f64 / 1e6))
}

/// Saat versi aplikasi berubah, hapus data WebView (cache HTTP, storage, service worker)
/// agar halaman tidak dimuat dari cache versi sebelumnya.
fn refresh_webview_on_upgrade(app: &tauri::App) {
    let ver = app.package_info().version.to_string();
    let Ok(dir) = app.path().app_local_data_dir() else { return };
    let marker = dir.join("webview-version");
    if std::fs::read_to_string(&marker).map(|v| v.trim() == ver).unwrap_or(false) {
        return;
    }
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.clear_all_browsing_data();
        let _ = w.reload();
    }
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(&marker, &ver);
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            refresh_webview_on_upgrade(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            detect_tools,
            list_ports,
            prepare_build,
            build,
            flash,
            write_zip,
            clear_cache
        ])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan aplikasi BudakAlit");
}
