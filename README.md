# OmniForge (Project Stephenson 218)

All-in-One Open-Source Super-App & Unified Portable Launcher lintas platform (**Windows, Linux, macOS, dan Android**) berbasis **Rust + Tauri v2**.

**Lisensi Induk:** Dual-Licensed **`MIT OR Apache-2.0`** (Opsi B — hanya crate & modul permisif yang masuk ke inti).

## Arsitektur 5-Tier Hybrid Modular
- **Tier 1 (Native Rust Core):** `omni-core`, `omni-image` (`oxipng`), `omni-pdf` (`lopdf`), `omni-launcher` (pola `storytold/craft-launcher`).
- **Tier 2 (Cloned Web & WASM Micro-Apps):** Git Submodule `modules/omni-tools` (`iib0011/omni-tools`, MIT) + *Quick Tools Sandbox* bawaan melalui `@omniforge/bridge` (*double-hop `iframe` sandbox*) & protokol `omniforge-pack://`.
- **Tier 3 (On-Demand Sidecar Manager — Desktop):** `manifests/sidecars.json` (`yt-dlp`, `ffmpeg-lgpl`, `pandoc`, `ocrs-models`).
- **Tier 4 (Unified Portable App Launcher — Desktop):** `manifests/launcher-catalog.json` (`storytold/*`, `Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`, `ONLYOFFICE`, `Krita`, `OBS`).
- **Tier 5 (Platform-Specific Capabilities):** Adaptasi UX Desktop (Sidebar 7 Pilar + Multi-Tab + `Ctrl+K`) & Android (Bottom Nav + Drawer + struktur plugin siap pakai).

## Perintah Pengembangan

```powershell
# 1. Install dependensi frontend workspace (tanpa modules/* berat)
pnpm install

# 2. Audit lisensi Opsi B & cek trademark
pnpm run audit:licenses

# 3. Jalankan unit test seluruh crate Rust
pnpm run test:rust

# 4. Build frontend & jalankan aplikasi Desktop Tauri v2
pnpm run build
pnpm run tauri:dev

# 5. Build biner release standalone offline (Windows, tanpa server localhost)
pnpm run build:exe
# atau: cargo build --release -p omniforge-app --features custom-protocol
```

## Membangun Submodule `iib0011/omni-tools` (Tier 2 Asset Pack)
Submodule sengaja dipisah dari `pnpm-workspace.yaml` agar instalasi inti tetap cepat dan bebas konflik dependensi:

```powershell
pnpm run build:module:omni-tools
```

Output akan disalin ke direktori lokal `packs/omni-tools/` (atau `%LOCALAPPDATA%\OmniForge\packs\omni-tools\`) untuk disajikan oleh protokol `omniforge-pack://`.

## Inisialisasi Android (Saat Android SDK, NDK, & JDK Terpasang)
Pastikan `ANDROID_HOME`, `NDK_HOME`, dan `JAVA_HOME` sudah terkonfigurasi serta target Rust Android terpasang (`rustup target add aarch64-linux-android armv7-linux-androideabi`), lalu jalankan:

```powershell
pnpm run android:init
pnpm run android:dev
```
