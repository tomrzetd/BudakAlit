//! CLI uji untuk budakalit_core (dipakai saat pengembangan; app Tauri memanggil fungsi yang sama).
use budakalit_core as bc;
use std::path::Path;

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.first().map(|s| s.as_str()) {
        Some("detect") => println!("{}", bc::detect_json()),
        Some("ports") => println!("{}", bc::ports_json()),
        Some("build") if args.len() >= 3 => {
            let ok = bc::build(&args[1], Path::new(&args[2]), None, |l| println!("{}", l)).unwrap_or_else(|e| { eprintln!("{}", e); false });
            std::process::exit(if ok { 0 } else { 1 });
        }
        Some("flash") if args.len() >= 4 => {
            let ok = bc::flash(&args[1], &args[2], Path::new(&args[3]), None, |l| println!("{}", l)).unwrap_or_else(|e| { eprintln!("{}", e); false });
            std::process::exit(if ok { 0 } else { 1 });
        }
        _ => {
            eprintln!("pakai: btools detect | ports | build <board> <dir> | flash <board> <port> <dir>");
            std::process::exit(2);
        }
    }
}
