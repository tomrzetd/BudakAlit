# BudakAlit Configurator — desktop (Tauri v2)

Aplikasi desktop untuk konfigurator web yang sama, dengan tambahan: deteksi build/flash tools di komputer, build firmware, dan flash ke papan.

| Folder | Isi |
|---|---|
| `core/` | Library Rust tanpa dependensi: deteksi tools, build (`arduino-cli` / `make`), flash. CLI uji: `cargo run --bin btools detect` |
| `src-tauri/` | Aplikasi Tauri v2 (perintah IPC di atas `core`) |
| `frontend/` | Disalin dari root repo saat build; tidak di-commit |

## Rilis
Push tag `vX.Y.Z` → workflow **Desktop build** membuat GitHub Release berisi installer & portable (Windows) serta `.AppImage`/`.deb` (Linux).

## Build lokal
Perlu Rust, serta WebView2 (Windows) atau webkit2gtk-4.1 (Linux).
```sh
cd desktop
npm run build
```
