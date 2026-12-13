# BudakAlit Configurator — desktop (Tauri v2)

Aplikasi desktop untuk konfigurator web yang sama, dengan tambahan: deteksi build/flash tools di komputer, build firmware, flash ke papan, dan terminal serial (baud, DTR/RTS, reset papan, tampilan HEX, cap waktu, saring, simpan log).

| Folder | Isi |
|---|---|
| `core/` | Library Rust tanpa dependensi: deteksi tools, build (`arduino-cli` / `make`), flash. CLI uji: `cargo run --bin btools detect` |
| `src-tauri/` | Aplikasi Tauri v2 (perintah IPC di atas `core`, terminal serial via crate `serialport`) |
| `frontend/` | Disalin dari root repo saat build; tidak di-commit |

## Rilis
Push tag `vX.Y.Z` → workflow **Desktop build** membuat GitHub Release berisi installer & portable (Windows) serta `.AppImage`/`.deb` (Linux).

## Build lokal
Perlu Rust, serta WebView2 (Windows) atau webkit2gtk-4.1 (Linux).
```sh
cd desktop
npm run build
```
