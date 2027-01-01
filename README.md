# OmniForge (Project Stephenson 218)

All-in-One Open-Source Super-App & Unified Portable Launcher lintas platform (**Windows, Linux, macOS, dan Android**) berbasis **Rust + Tauri v2**.

**Lisensi Induk:** Dual-Licensed **`MIT OR Apache-2.0`** (Opsi B — lihat [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).

## Modul 5-Tier yang Sudah Aktif (Wave 1–8)
- **Tier 1 (Native Rust Core):**
  - `omni-core`: `OmniError`, `HandleRegistry`, verifikasi SHA-256, & `extract_zip_safe` (anti **Zip-Slip**).
  - `omni-crypto`: **AES-256-GCM + Argon2id File Vault (`.omfg`)**, SHA-256 verifier, generator password (`OsRng`), & generator **QR Code SVG** offline.
  - `omni-image`: Batch PNG lossless optimizer (`oxipng`) + **Universal Image Converter & Resizer** (`PNG`, `JPG`, `WebP`, `BMP`, `ICO`).
  - `omni-pdf`: Inspect, Merge, Split, **Rotate (`90°/180°/270°`)**, & **Text Watermark** (`lopdf`).
  - `omni-scanner`: Smart Document Scanner ala TapScanner (auto edge detection, *4-point perspective warp*, filter B&W/Magic Color/Grayscale/High Contrast, ekspor PDF multi-halaman **0 watermark**) + **Offline OCR (`ocrs 0.14` + `rten 0.28`, model ONNX ~11.6 MB on-demand)**.
  - `omni-downloader`: IDM-style multi-stream HTTP `Range` engine (1–8 koneksi paralel + SHA-256 + atomic rename).
  - `omni-localsend`: Transfer file Wi-Fi LAN dua arah Desktop ↔ Android + verifikasi SHA-256.
  - `omni-notes`: Offline GFM Markdown Scratchpad (`pulldown-cmark`, sanitasi HTML aman, CRUD lokal, & ekspor HTML siap cetak).
  - `omni-sys`: **Fast Search (`ripgrep`/`fd`)**, **Disk Usage Analyzer**, **Safe ZIP Archive Manager** (`zip` DEFLATE + anti Zip-Slip), 2-stage Duplicate Finder (`czkawka`-style), & Bulk Renamer.
- **Tier 2 (Sandboxed Web / WASM):** Quick Tools Sandbox (**JSON, Base64, SHA-256, Text Stats, CSV↔JSON/Table, Regex/UUID/Timestamp**), **Creative Studio (Whiteboard Canvas & Screenshot Mockup Studio)**, **3D Model Viewer (STL/OBJ offline)** (`@omniforge/bridge` v1 *double-hop iframe*), + Git Submodule `modules/omni-tools` (`iib0011/omni-tools`, MIT) via `omniforge-pack://`.
- **Tier 3 (On-Demand Sidecar Manager — Desktop):** `omni-sidecar` (`yt-dlp`, `ffmpeg-lgpl`, `pandoc`, `ocrs-models`) dengan deteksi lokal/PATH, impor offline pack, & live log runner (`CREATE_NO_WINDOW`).
- **Tier 4 (Unified Portable App Launcher — Desktop):** `omni-launcher` (pola `storytold/craft-launcher`, `installed.json`, *zero-trust checksum gate*, *Impor ZIP*, *Daftarkan Path*, & *Luncurkan* terisolasi).
- **Tier 5 (Adaptive UX & Android-Ready):** Design tokens netral *obsidian/zinc*, pustaka **30+ ikon SVG aplikasi/brand kustom** (`AppIcons.tsx`), kartu aplikasi interaktif & *segmented controls*, Sidebar terkelompok + Multi-Tab Desktop, **Command Palette (`Ctrl+K`)** dengan navigasi keyboard & ikon aplikasi, **Opt-in Smart Clipboard Bar (FR-02: URL/JSON/JWT/HEX/SHA-256)**, + Bottom Nav & Drawer responsif Android.

## Perintah Pengembangan

```powershell
# 1. Install dependensi frontend workspace
pnpm install

# 2. Audit lisensi Opsi B & cek trademark
pnpm run audit:licenses

# 3. Jalankan unit test seluruh crate Rust
pnpm run test:rust

# 4. Build biner release standalone offline + cek anggaran < 18 MB
pnpm run build:exe
pnpm run check:budget

# 5. Mode dev Tauri Desktop (hot-reload)
pnpm run tauri:dev

# 6. Bangun submodule iib0011/omni-tools sebagai static pack
pnpm run build:module:omni-tools
```

## Rilis Lintas Platform (GitHub Actions)
Push tag versi `v*` untuk memicu build otomatis Windows, Linux, dan macOS beserta `SHA256SUMS`:
```powershell
git tag v0.1.0
git push origin v0.1.0
```

## Inisialisasi Android (Saat Android SDK, NDK, & JDK Terpasang)
```powershell
rustup target add aarch64-linux-android armv7-linux-androideabi
pnpm run android:init
pnpm run android:dev
```
