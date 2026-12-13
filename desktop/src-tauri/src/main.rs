// BudakAlit Configurator - aplikasi desktop (Tauri v2). Pembungkus tipis di atas budakalit_core.
#![cfg_attr(all(not(debug_assertions), target_os = "windows"), windows_subsystem = "windows")]

use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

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
async fn build(app: AppHandle, board: String, workdir: String, fqbn: Option<String>) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        budakalit_core::build(&board, Path::new(&workdir), fqbn.as_deref(), |line| {
            let _ = app.emit("job-log", line.to_string());
        })
        .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn flash(app: AppHandle, st: State<'_, SerialState>, board: String, port: String, workdir: String, fqbn: Option<String>) -> Result<bool, String> {
    // port tidak bisa dipakai dua program: lepas terminal serial sebelum flash
    if let Some(p) = serial_close_inner(&st) {
        let _ = app.emit("job-log", format!("(terminal serial {} dilepas untuk flash)", p));
        std::thread::sleep(Duration::from_millis(300));
    }
    tauri::async_runtime::spawn_blocking(move || {
        budakalit_core::flash(&board, &port, Path::new(&workdir), fqbn.as_deref(), |line| {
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

// ------------------------------------------------------------------ terminal serial
struct SerialConn {
    port: String,
    io: Box<dyn serialport::SerialPort>,
    stop: Arc<AtomicBool>,
}

#[derive(Default)]
struct SerialState(Mutex<Option<SerialConn>>);

fn serial_close_inner(st: &SerialState) -> Option<String> {
    let mut g = st.0.lock().ok()?;
    let c = g.take()?;
    c.stop.store(true, Ordering::SeqCst);
    Some(c.port)
}

/// Daftar port dari sistem operasi (cadangan bila arduino-cli tidak ada), dengan label USB.
#[tauri::command]
fn serial_list() -> String {
    let mut out = Vec::new();
    if let Ok(list) = serialport::available_ports() {
        for p in list {
            let label = match &p.port_type {
                serialport::SerialPortType::UsbPort(u) => {
                    let prod = u.product.clone().unwrap_or_default();
                    format!("{} [{:04X}:{:04X}]", prod, u.vid, u.pid)
                }
                serialport::SerialPortType::BluetoothPort => "Bluetooth".into(),
                _ => String::new(),
            };
            out.push(format!(
                "{{\"name\":\"{}\",\"label\":\"{}\"}}",
                p.port_name.replace('\\', "\\\\").replace('"', "'"),
                label.replace('\\', "\\\\").replace('"', "'")
            ));
        }
    }
    format!("[{}]", out.join(","))
}

/// Buka port. Data masuk dikirim sebagai event "serial-rx" (array byte), putus -> "serial-closed".
#[tauri::command]
fn serial_open(app: AppHandle, st: State<SerialState>, port: String, baud: u32, dtr: bool, rts: bool) -> Result<String, String> {
    serial_close_inner(&st);
    let mut io = serialport::new(&port, baud)
        .timeout(Duration::from_millis(25))
        .open()
        .map_err(|e| format!("gagal membuka {}: {}", port, e))?;
    let _ = io.write_data_terminal_ready(dtr);
    let _ = io.write_request_to_send(rts);
    let mut rd = io.try_clone().map_err(|e| e.to_string())?;
    let stop = Arc::new(AtomicBool::new(false));
    let stop2 = stop.clone();
    std::thread::spawn(move || {
        let mut buf = [0u8; 4096];
        let mut pend: Vec<u8> = Vec::new();
        let mut last = Instant::now();
        let mut reason = String::from("ditutup");
        while !stop2.load(Ordering::SeqCst) {
            match rd.read(&mut buf) {
                Ok(0) => {}
                Ok(n) => pend.extend_from_slice(&buf[..n]),
                Err(e) if e.kind() == std::io::ErrorKind::TimedOut => {}
                Err(e) => { reason = format!("port terputus: {}", e); break; }
            }
            // kirim per ~30 ms supaya UI tidak kebanjiran event
            if !pend.is_empty() && (last.elapsed() >= Duration::from_millis(30) || pend.len() > 8192) {
                let _ = app.emit("serial-rx", std::mem::take(&mut pend));
                last = Instant::now();
            }
        }
        if !pend.is_empty() { let _ = app.emit("serial-rx", pend); }
        if !stop2.load(Ordering::SeqCst) { let _ = app.emit("serial-closed", reason); }
    });
    *st.0.lock().map_err(|e| e.to_string())? = Some(SerialConn { port: port.clone(), io, stop });
    Ok(port)
}

#[tauri::command]
fn serial_close(st: State<SerialState>) -> bool {
    serial_close_inner(&st).is_some()
}

#[tauri::command]
fn serial_write(st: State<SerialState>, data: Vec<u8>) -> Result<usize, String> {
    let mut g = st.0.lock().map_err(|e| e.to_string())?;
    let c = g.as_mut().ok_or("port belum dibuka")?;
    c.io.write_all(&data).map_err(|e| e.to_string())?;
    let _ = c.io.flush();
    Ok(data.len())
}

#[tauri::command]
fn serial_signals(st: State<SerialState>, dtr: bool, rts: bool) -> Result<(), String> {
    let mut g = st.0.lock().map_err(|e| e.to_string())?;
    let c = g.as_mut().ok_or("port belum dibuka")?;
    c.io.write_data_terminal_ready(dtr).map_err(|e| e.to_string())?;
    c.io.write_request_to_send(rts).map_err(|e| e.to_string())?;
    Ok(())
}

/// Reset papan lewat sinyal (sirkuit auto-reset ESP: RTS -> EN). DTR dibiarkan.
#[tauri::command]
fn serial_reset(st: State<SerialState>, dtr: bool) -> Result<(), String> {
    let mut g = st.0.lock().map_err(|e| e.to_string())?;
    let c = g.as_mut().ok_or("port belum dibuka")?;
    let _ = c.io.write_data_terminal_ready(dtr);
    c.io.write_request_to_send(true).map_err(|e| e.to_string())?;
    std::thread::sleep(Duration::from_millis(120));
    c.io.write_request_to_send(false).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn write_text(path: String, text: String) -> Result<String, String> {
    std::fs::write(&path, text).map_err(|e| e.to_string())?;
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

/// Saat versi aplikasi berubah, hapus data WebView (cache HTTP, storage, service worker) dari disk
/// SEBELUM jendela dibuat, agar halaman tidak dimuat dari cache versi sebelumnya.
/// (Dihapus di disk, bukan clear+reload saat runtime: reload ketika halaman pertama
/// masih dimuat membuat jendela kosong.)
fn reset_webview_data_on_upgrade(app: &tauri::App) {
    let ver = app.package_info().version.to_string();
    let Ok(dir) = app.path().app_local_data_dir() else { return };
    let marker = dir.join("webview-version");
    if std::fs::read_to_string(&marker).map(|v| v.trim() == ver).unwrap_or(false) {
        return;
    }
    let _ = std::fs::remove_dir_all(dir.join("EBWebView")); // WebView2 (Windows)
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(&marker, &ver);
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(SerialState::default())
        .setup(|app| {
            reset_webview_data_on_upgrade(app);
            // jendela dibuat di sini (create:false di tauri.conf.json), setelah data lama dibersihkan
            for cfg in app.config().app.windows.clone() {
                tauri::WebviewWindowBuilder::from_config(app.handle(), &cfg)?.build()?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            detect_tools,
            list_ports,
            prepare_build,
            build,
            flash,
            write_zip,
            clear_cache,
            serial_list,
            serial_open,
            serial_close,
            serial_write,
            serial_signals,
            serial_reset,
            write_text
        ])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan aplikasi BudakAlit");
}
