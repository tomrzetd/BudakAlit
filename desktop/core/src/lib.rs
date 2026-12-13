//! BudakAlit desktop core — deteksi perkakas, build, flash. Tanpa dependensi (std saja),
//! supaya mudah diuji sendiri (CLI `btools`) dan dipakai aplikasi Tauri sebagai pembungkus tipis.

use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

// Windows: cegah jendela konsol hitam muncul saat spawn proses dari GUI (CREATE_NO_WINDOW).
#[cfg(windows)]
fn hide_console(cmd: &mut Command) {
    use std::os::windows::process::CommandExt;
    cmd.creation_flags(0x0800_0000);
}
#[cfg(not(windows))]
fn hide_console(_cmd: &mut Command) {}

// ------------------------------------------------------------------ util JSON (tanpa crate)
pub fn jesc(s: &str) -> String {
    let mut o = String::with_capacity(s.len() + 2);
    for c in s.chars() {
        match c {
            '"' => o.push_str("\\\""),
            '\\' => o.push_str("\\\\"),
            '\n' => o.push_str("\\n"),
            '\r' => o.push_str("\\r"),
            '\t' => o.push_str("\\t"),
            c if (c as u32) < 0x20 => o.push_str(&format!("\\u{:04x}", c as u32)),
            c => o.push(c),
        }
    }
    o
}

// ------------------------------------------------------------------ base64 decode (tanpa crate)
pub fn b64decode(s: &str) -> Result<Vec<u8>, &'static str> {
    const INV: u8 = 255;
    let mut table = [INV; 256];
    for (i, c) in b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".iter().enumerate() {
        table[*c as usize] = i as u8;
    }
    let mut out = Vec::with_capacity(s.len() / 4 * 3);
    let mut buf = 0u32;
    let mut bits = 0u32;
    for &b in s.as_bytes() {
        if b == b'=' || b == b'\n' || b == b'\r' || b == b' ' { continue; }
        let v = table[b as usize];
        if v == INV { return Err("base64 tidak valid"); }
        buf = (buf << 6) | v as u32;
        bits += 6;
        if bits >= 8 { bits -= 8; out.push((buf >> bits) as u8); }
    }
    Ok(out)
}

// ------------------------------------------------------------------ cari di PATH
pub fn find_in_path(name: &str) -> Option<PathBuf> {
    let path = std::env::var_os("PATH")?;
    let exts: Vec<String> = if cfg!(windows) {
        std::env::var("PATHEXT").unwrap_or_else(|_| ".EXE;.CMD;.BAT".into())
            .split(';').map(|e| e.to_string()).collect()
    } else {
        vec![String::new()]
    };
    for dir in std::env::split_paths(&path) {
        // nama apa adanya
        let direct = dir.join(name);
        if direct.is_file() {
            return Some(direct);
        }
        for ext in &exts {
            if ext.is_empty() { continue; }
            let cand = dir.join(format!("{}{}", name, ext));
            if cand.is_file() {
                return Some(cand);
            }
        }
    }
    None
}

fn first_line(bytes: &[u8]) -> String {
    String::from_utf8_lossy(bytes).lines().next().unwrap_or("").trim().to_string()
}

/// jalankan `path arg` dan ambil baris pertama stdout/stderr sebagai versi
fn probe_version(path: &Path, arg: &str) -> Option<String> {
    let mut cmd = Command::new(path);
    cmd.arg(arg).stdin(Stdio::null());
    hide_console(&mut cmd);
    let out = cmd.output().ok()?;
    let mut v = first_line(&out.stdout);
    if v.is_empty() { v = first_line(&out.stderr); }
    if v.is_empty() { None } else { Some(v) }
}

// ------------------------------------------------------------------ deteksi perkakas
pub struct Tool {
    pub id: &'static str,
    pub name: &'static str,
    pub purpose: &'static str,
    pub bins: &'static [&'static str],
    pub vargs: &'static [&'static str],
}

pub const TOOLS: &[Tool] = &[
    Tool { id: "arduino-cli", name: "Arduino CLI", purpose: "build + flash ESP32 / STM32 / Pico", bins: &["arduino-cli"], vargs: &["version"] },
    Tool { id: "esptool", name: "esptool", purpose: "flash ESP32 (alternatif)", bins: &["esptool", "esptool.py"], vargs: &["version", "--version"] },
    Tool { id: "dfu-util", name: "dfu-util", purpose: "flash STM32 (mode DFU)", bins: &["dfu-util"], vargs: &["--version"] },
    Tool { id: "stm32prog", name: "STM32CubeProgrammer CLI", purpose: "flash STM32", bins: &["STM32_Programmer_CLI"], vargs: &["--version"] },
    Tool { id: "picotool", name: "picotool", purpose: "flash / info Raspberry Pi Pico", bins: &["picotool"], vargs: &["version"] },
    Tool { id: "gcc", name: "gcc", purpose: "build board Linux (Orange Pi / Jetson)", bins: &["gcc"], vargs: &["--version"] },
    Tool { id: "make", name: "make", purpose: "build board Linux", bins: &["make"], vargs: &["--version"] },
    Tool { id: "python", name: "Python 3", purpose: "skrip (es_push, rekam audio, bin2c)", bins: &["python3", "python"], vargs: &["--version"] },
];

// perluas %VAR% (Windows) dan kembalikan path bila file-nya ada
fn expand(p: &str) -> Option<PathBuf> {
    let mut s = p.to_string();
    while let Some(a) = s.find('%') {
        if let Some(b) = s[a + 1..].find('%') {
            let var = s[a + 1..a + 1 + b].to_string();
            let val = std::env::var(&var).unwrap_or_default();
            s = format!("{}{}{}", &s[..a], val, &s[a + 1 + b + 1..]);
        } else { break; }
    }
    let pb = PathBuf::from(s);
    if pb.is_file() { Some(pb) } else { None }
}

// alias Microsoft Store (mis. python.exe di WindowsApps) = bukan tool asli
fn is_store_alias(p: &Path) -> bool {
    p.to_string_lossy().to_lowercase().contains("windowsapps")
}

// lokasi tambahan selain PATH (mis. arduino-cli yang dibundel Arduino IDE 2.x)
fn extra_candidates(id: &str) -> Vec<PathBuf> {
    let list: &[&str] = match id {
        "arduino-cli" => &[
            r"%LOCALAPPDATA%\Programs\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe",
            r"%PROGRAMFILES%\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe",
            r"%ProgramFiles(x86)%\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe",
            "/opt/Arduino IDE/resources/app/lib/backend/resources/arduino-cli",
            "/Applications/Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli",
        ],
        _ => &[],
    };
    list.iter().filter_map(|p| expand(p)).collect()
}

fn bins_for(id: &str) -> &'static [&'static str] {
    TOOLS.iter().find(|t| t.id == id).map(|t| t.bins).unwrap_or(&[])
}

/// temukan path tool: PATH dulu (abaikan alias Store), lalu lokasi bundel yang diketahui.
pub fn locate_tool(id: &str) -> Option<PathBuf> {
    for b in bins_for(id) {
        if let Some(p) = find_in_path(b) {
            if !is_store_alias(&p) { return Some(p); }
        }
    }
    extra_candidates(id).into_iter().next()
}

pub struct Found {
    pub id: &'static str,
    pub name: &'static str,
    pub purpose: &'static str,
    pub found: bool,
    pub path: String,
    pub version: String,
}

pub fn detect() -> Vec<Found> {
    TOOLS.iter().map(|t| {
        let mut path = String::new();
        let mut version = String::new();
        if let Some(p) = locate_tool(t.id) {
            path = p.display().to_string();
            for va in t.vargs {
                if let Some(v) = probe_version(&p, va) { version = v; break; }
            }
        }
        Found { id: t.id, name: t.name, purpose: t.purpose, found: !path.is_empty(), path, version }
    }).collect()
}

pub fn detect_json() -> String {
    let items: Vec<String> = detect().iter().map(|f| format!(
        "{{\"id\":\"{}\",\"name\":\"{}\",\"purpose\":\"{}\",\"found\":{},\"path\":\"{}\",\"version\":\"{}\"}}",
        f.id, jesc(f.name), jesc(f.purpose), f.found, jesc(&f.path), jesc(&f.version)
    )).collect();
    format!("[{}]", items.join(","))
}

// ------------------------------------------------------------------ daftar port serial (via arduino-cli)
pub fn ports_json() -> String {
    if let Some(cli) = locate_tool("arduino-cli") {
        let mut cmd = Command::new(cli);
        cmd.args(["board", "list", "--format", "json"]).stdin(Stdio::null());
        hide_console(&mut cmd);
        if let Ok(out) = cmd.output() {
            let s = String::from_utf8_lossy(&out.stdout).to_string();
            if !s.trim().is_empty() { return s; }
        }
    }
    "[]".to_string()
}

// ------------------------------------------------------------------ peta board -> fqbn/sketch
pub fn board_arduino(board: &str) -> Option<(&'static str, &'static str)> {
    match board {
        "esp32p4" => Some(("esp32:esp32:esp32p4:PSRAM=enabled,FlashSize=16M,PartitionScheme=custom,CDCOnBoot=cdc,DebugLevel=none", "BudakAlit_P4")),
        "esp32s3" => Some(("esp32:esp32:esp32s3:PSRAM=opi,FlashMode=qio,FlashSize=16M,PartitionScheme=custom,CDCOnBoot=default,DebugLevel=none", "BudakAlit_P4")),
        "stm32h562" => Some(("STMicroelectronics:stm32:GenH5:pnum=WEACT_H562RG,usb=CDCgen,opt=o3std,upload_method=dfuMethod", "BudakAlit_STM32")),
        "pico2w" => Some(("rp2040:rp2040:rpipico2w:flash=4194304_1048576,freq=150,opt=Optimize3,usbstack=picosdk", "BudakAlit_Pico2W")),
        _ => None,
    }
}
pub fn is_linux_board(board: &str) -> bool { board == "opi_lite2" || board == "jetson_tk1" }

// ------------------------------------------------------------------ jalankan sambil streaming baris
/// Pecah keluaran per baris; '\r' juga dihitung pemisah (progres esptool/picotool ditulis ulang pakai '\r').
fn split_lines<R: std::io::Read, G: FnMut(String)>(r: R, mut put: G) {
    let mut rd = BufReader::new(r);
    let mut cur: Vec<u8> = Vec::new();
    loop {
        let buf = match rd.fill_buf() { Ok(b) if !b.is_empty() => b, _ => break };
        let n = buf.len();
        for &b in buf {
            if b == b'\n' || b == b'\r' {
                if !cur.is_empty() { put(String::from_utf8_lossy(&cur).into_owned()); cur.clear(); }
            } else { cur.push(b); }
        }
        rd.consume(n);
    }
    if !cur.is_empty() { put(String::from_utf8_lossy(&cur).into_owned()); }
}

/// Ringkas keluaran `arduino-cli compile --verbose`: perintah kompiler yang panjang -> "  cc nama.cpp".
pub fn tidy_compile_line(line: &str) -> Option<String> {
    let t = line.trim();
    if let Some(rest) = t.strip_prefix("Using previously compiled file:") {
        let f = rest.trim().rsplit(['/', '\\']).next().unwrap_or("").trim_end_matches(".o");
        return Some(format!("  ok {}", f));
    }
    if t.len() > 200 && (t.contains(" -c ") || t.contains(" -o ")) {
        if let Some(i) = t.rfind(" -o ") {
            let out = t[i + 4..].trim().trim_matches('"');
            let out = out.split_whitespace().next().unwrap_or(out).trim_matches('"');
            let f = out.rsplit(['/', '\\']).next().unwrap_or(out);
            if f.ends_with(".o") { return Some(format!("  cc {}", f.trim_end_matches(".o"))); }
            return Some(format!("  ld {}", f));
        }
        return Some(format!("{}…", &t[..t.char_indices().nth(160).map(|x| x.0).unwrap_or(t.len())]));
    }
    if t.is_empty() { return None; }
    Some(line.to_string())
}

pub fn run_stream<F: FnMut(&str)>(mut cmd: Command, mut on_line: F) -> std::io::Result<bool> {
    cmd.stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
    hide_console(&mut cmd);
    let mut child = cmd.spawn()?;
    let stdout = child.stdout.take().unwrap();
    let stderr = child.stderr.take().unwrap();
    // baca stderr di thread terpisah, kirim lewat channel
    let (tx, rx) = std::sync::mpsc::channel::<String>();
    let txe = tx.clone();
    let he = std::thread::spawn(move || split_lines(stderr, |l| { let _ = txe.send(l); }));
    let ho = std::thread::spawn(move || split_lines(stdout, |l| { let _ = tx.send(l); }));
    // kuras channel sampai kedua thread selesai
    drop(he); // biar tx asli yang dipegang thread; kita cukup terima dari rx
    let _ = ho; // thread hidup selama pipa terbuka
    for line in rx { on_line(&line); }
    let status = child.wait()?;
    Ok(status.success())
}

/// fqbn dari konfigurator (mis. + ",ipbtstack=ipv4btcble" untuk stik DS4) dipakai bila awalannya sama
/// dengan fqbn bawaan board dan hanya berisi karakter aman; selain itu fqbn bawaan.
pub fn pick_fqbn<'a>(base: &'a str, want: Option<&'a str>) -> &'a str {
    match want {
        Some(w) if w.starts_with(base)
            && w.chars().all(|c| c.is_ascii_alphanumeric() || ":_=,.-".contains(c)) => w,
        _ => base,
    }
}

/// build firmware di `workdir` (folder hasil ekspor konfigurator). ESP/STM/Pico -> arduino-cli; Linux -> make.
pub fn build<F: FnMut(&str)>(board: &str, workdir: &Path, fqbn_want: Option<&str>, mut on_line: F) -> std::io::Result<bool> {
    if let Some((base, sketch)) = board_arduino(board) {
        let fqbn = pick_fqbn(base, fqbn_want);
        let cli = locate_tool("arduino-cli")
            .ok_or_else(|| std::io::Error::new(std::io::ErrorKind::NotFound, "arduino-cli tidak ditemukan (pasang arduino-cli, atau Arduino IDE 2.x)"))?;
        on_line(&format!("$ arduino-cli compile --verbose --fqbn {} arduino/{}", fqbn, sketch));
        let mut c = Command::new(cli);
        c.current_dir(workdir).args(["compile", "--verbose", "--fqbn", fqbn, &format!("arduino/{}", sketch)]);
        run_stream(c, |l| { if let Some(x) = tidy_compile_line(l) { on_line(&x); } })
    } else if is_linux_board(board) {
        // build.sh dari konfigurator memuat semua flag rakitan (BOARD, AUDIO, TG, -DTINY_NO_*)
        let sh = find_in_path("sh")
            .ok_or_else(|| std::io::Error::new(std::io::ErrorKind::NotFound, "sh tidak ditemukan (build board Linux dijalankan di board itu)"))?;
        if locate_tool("make").is_none() {
            return Err(std::io::Error::new(std::io::ErrorKind::NotFound, "make tidak ditemukan di PATH"));
        }
        on_line("$ sh build.sh");
        let mut c = Command::new(sh);
        c.current_dir(workdir).arg("build.sh");
        run_stream(c, on_line)
    } else {
        Err(std::io::Error::new(std::io::ErrorKind::InvalidInput, "board tidak dikenal"))
    }
}

/// flash firmware ke `port` (ESP/STM/Pico lewat arduino-cli upload).
pub fn flash<F: FnMut(&str)>(board: &str, port: &str, workdir: &Path, fqbn_want: Option<&str>, mut on_line: F) -> std::io::Result<bool> {
    let (base, sketch) = board_arduino(board)
        .ok_or_else(|| std::io::Error::new(std::io::ErrorKind::InvalidInput, "flash board ini belum didukung (Linux: jalankan di board)"))?;
    let fqbn = pick_fqbn(base, fqbn_want);
    let cli = locate_tool("arduino-cli")
        .ok_or_else(|| std::io::Error::new(std::io::ErrorKind::NotFound, "arduino-cli tidak ditemukan (pasang arduino-cli, atau Arduino IDE 2.x)"))?;
    on_line(&format!("$ arduino-cli upload -p {} --fqbn {} arduino/{}", port, fqbn, sketch));
    let mut c = Command::new(cli);
    c.current_dir(workdir).args(["upload", "-p", port, "--fqbn", fqbn, &format!("arduino/{}", sketch)]);
    run_stream(c, on_line)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ringkas_kompiler() {
        let long = format!("\"C:\\\\x\\\\xtensa-esp32s3-elf-g++\" {} -c \"C:\\\\w\\\\src\\\\tiny.cpp\" -o \"C:\\\\Temp\\\\sketch\\\\src\\\\tiny.cpp.o\"", "-DX ".repeat(80));
        assert_eq!(tidy_compile_line(&long).unwrap(), "  cc tiny.cpp");
        assert_eq!(tidy_compile_line("Using previously compiled file: /tmp/core/a.c.o").unwrap(), "  ok a.c");
        assert_eq!(tidy_compile_line("Compiling sketch...").unwrap(), "Compiling sketch...");
        assert!(tidy_compile_line("   ").is_none());
    }
    #[test]
    fn fqbn_aman() {
        let b = "rp2040:rp2040:rpipico2w:flash=4194304_1048576";
        assert_eq!(pick_fqbn(b, Some("rp2040:rp2040:rpipico2w:flash=4194304_1048576,ipbtstack=ipv4btcble")), "rp2040:rp2040:rpipico2w:flash=4194304_1048576,ipbtstack=ipv4btcble");
        assert_eq!(pick_fqbn(b, Some("esp32:esp32:esp32s3")), b);
        assert_eq!(pick_fqbn(b, Some("rp2040:rp2040:rpipico2w:flash=4194304_1048576 & calc")), b);
        assert_eq!(pick_fqbn(b, None), b);
    }
    #[test]
    fn sh_ditemukan_di_linux() {
        if cfg!(unix) { assert!(find_in_path("sh").is_some()); }
    }
    #[test]
    fn pisah_cr() {
        let mut v = Vec::new();
        split_lines(&b"Writing 10%\rWriting 20.5%\r\nDone\n"[..], |l| v.push(l));
        assert_eq!(v, ["Writing 10%", "Writing 20.5%", "Done"]);
    }
}
