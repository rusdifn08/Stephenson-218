# DOKUMEN 2 — Technical Architecture & Monorepo Blueprint

**OmniForge (Project Stephenson 218) — Arsitektur Monorepo Rust + Tauri v2 (Desktop & Android) dengan Lisensi Induk Opsi B (`MIT OR Apache-2.0`)**

---

| Atribut | Spesifikasi |
| :--- | :--- |
| **Kode Dokumen** | Dokumen 2 (Tahap C dari alur A → B → C → D) |
| **Acuan Utama** | [01-PRD-v2.0-OmniForge.md](file:///c:/Rusdi/Stephenson%20218/docs/01-PRD-v2.0-OmniForge.md) & [02-github-repo-catalog.md](file:///c:/Rusdi/Stephenson%20218/docs/02-github-repo-catalog.md) |
| **Keputusan Lisensi Induk** | **Terkunci pada Opsi B — Dual License `MIT OR Apache-2.0`** |
| **Stack Inti** | Rust (`edition = "2021"`) + Tauri v2 (Desktop & Android) + `Cargo Workspace` + `pnpm Workspace` (React + TS + Vite + Tailwind CSS v4) |
| **Target Ukuran Inti** | Desktop: **`< 18 MB`** (batas keras `< 20 MB`); Android `arm64-v8a`: **`< 25 MB`** |
| **Versi & Tanggal** | 1.0 — 31 Desember 2026 |
| **Tujuan** | Menjadi *blueprint* teknis siap eksekusi untuk inisialisasi proyek dan coding MVP pertama pada **Tahap D** |

---

## Daftar Isi

1. [Architecture Decision Records (ADR-01 s/d ADR-06)](#1-architecture-decision-records-adr-01-sd-adr-06)
2. [Struktur Folder Lengkap Monorepo](#2-struktur-folder-lengkap-monorepo)
3. [Mekanisme Git Submodules, Overlay Adapter & Sinkronisasi Upstream (< 10 Menit)](#3-mekanisme-git-submodules-overlay-adapter--sinkronisasi-upstream--10-menit)
4. [Desain `OmniForge Bridge SDK` (`@omniforge/bridge`) & Skema IPC](#4-desain-omniforge-bridge-sdk-omniforgebridge--skema-ipc)
5. [Desain Tier 3 Sidecar Manager, Tier 4 Portable Launcher & On-Demand Asset Packs](#5-desain-tier-3-sidecar-manager-tier-4-portable-launcher--on-demand-asset-packs)
6. [Arsitektur Khusus Android (`tauri-plugin-omniforge-mobile` & Kepatuhan W^X)](#6-arsitektur-khusus-android-tauri-plugin-omniforge-mobile--kepatuhan-wx)
7. [Anggaran Ukuran Biner & Konfigurasi Siap Pakai (`Cargo.toml` & `deny.toml`)](#7-anggaran-ukuran-biner--konfigurasi-siap-pakai-cargotoml--denytoml)
8. [Blueprint Eksekusi Tahap D (MVP PoC Pertama)](#8-blueprint-eksekusi-tahap-d-mvp-poc-pertama)

---

## 1. Architecture Decision Records (ADR-01 s/d ADR-06)

### ADR-01: Lisensi Induk Terkunci pada Opsi B (`MIT OR Apache-2.0`)
- **Konteks:** Mayoritas repositori inti terbaik di [02-github-repo-catalog.md](file:///c:/Rusdi/Stephenson%20218/docs/02-github-repo-catalog.md) (`storytold/*`, `Graphite`, `Univer` Core, `omni-tools`, `Excalidraw`, `OpenDesign`, `bg-remove`, `Squoosh`, `OpenCut`, `sketchcraft`, `vibe`, `LocalSend`, `czkawka`, `oxipng`, `lopdf`, `typst`, `ocrs`, `ripgrep`, `fd`, `reqwest`) sudah berlisensi **MIT**, **Apache-2.0**, atau **MIT OR Apache-2.0**.
- **Keputusan:** Repositori induk OmniForge dirilis di bawah dual-license **`MIT OR Apache-2.0`**.
  - **Wajib Permisif di Inti:** Hanya dependensi berlisensi `MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `0BSD`, `ISC`, `Unlicense`, `CC0-1.0`, atau `Zlib` yang diizinkan masuk ke `crates/` (Tier 1) maupun `modules/` (Tier 2).
  - **Isolasi Mutlak Copyleft:** Seluruh proyek berlisensi `GPL-*`, `AGPL-*`, `LGPL-*`, dan `MPL-*` (seperti `MossDL`, `forma`, `it-tools`, `VERT`, `chili3d`, `pandoc`, `aria2`, `FFmpeg`, `Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`, `ONLYOFFICE`, `Krita`, `OBS`) **tidak pernah** di-link ke biner inti maupun di-bundle ke frontend inti; mereka dijalankan sebagai proses eksternal terpisah di **Tier 3 (Sidecar CLI)** atau **Tier 4 (Portable App Launcher)**.
  - **Penegakan Otomatis:** Ditegakkan melalui `cargo-deny` (`deny.toml`) untuk Rust dan skrip `scripts/audit-licenses.mjs` untuk npm/`pnpm` pada setiap pull request dan build rilis.

### ADR-02: Stack Monorepo — `Cargo Workspace` + `pnpm Workspace`
- **Keputusan:** Gunakan satu monorepo terpadu yang menggabungkan `Cargo Workspace` (seluruh crate backend Rust + Tauri host) dan `pnpm Workspace` (Adaptive Shell, paket SDK, adapter modul, dan submodule web).
- **Frontend Host:** **React 19 + TypeScript + Vite + Tailwind CSS v4** — dipilih karena kompatibel langsung dengan paket React populer seperti `iib0011/omni-tools`, `@excalidraw/excalidraw`, `addyosmani/bg-remove`, dan ekosistem komponen UI modern yang sangat ringan bila di-*tree-shake*.

### ADR-03: Single Codebase Desktop + Android (Tauri v2)
- **Keputusan:** Gunakan satu aplikasi host `apps/omniforge-app/src-tauri` dengan entrypoint library `src/lib.rs` yang diberi atribut `#[cfg_attr(mobile, tauri::mobile_entry_point)]`.
- **Pemisahan Platform:** Dependensi khusus Desktop (`tauri-plugin-shell`, `tauri-plugin-global-shortcut`, `omni-sidecar`, `omni-launcher`) dibungkus di bawah `[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]` sehingga build Android tidak pernah gagal karena API Desktop.

### ADR-04: On-Demand Static Asset Packs via `omniforge-pack://`
- **Masalah:** Modul WASM/Web berat seperti `Graphite`, `Univer`, `storytold/*` WASM, atau codec ekstra `Squoosh` berukuran puluhan MB jika dibundel langsung di installer inti, dan berisiko melewati batas `< 20 MB` Desktop / `< 25 MB` Android.
- **Keputusan:** Bungkus aset statis WASM/Web opsional sebagai **Asset Pack** terkompresi Brotli/ZIP dengan verifikasi SHA-256, simpan di direktori data aplikasi (`packs/<id>/<version>/`), dan sajikan ke WebView melalui *custom URI scheme protocol* Tauri **`omniforge-pack://`**.
- **Keunggulan Keamanan Android:** Karena Asset Pack berisi file statis (`.html`, `.js`, `.css`, `.wasm`) yang dieksekusi di dalam sandbox WebView dan **bukan executable ELF native**, pendekatan ini **100% patuh terhadap kebijakan Android 10+ W^X / SELinux**.

### ADR-05: Dual-Mode Micro-App Hosting & *Double-Hop Sandbox*
- **Mode A (Native Shell Route):** Untuk UI modul Tier 1 (`oxipng`, `lopdf`, `downloader`, `scanner`, `localsend`, `launcher`) dan pustaka React permisif ringan (mis. `Excalidraw`) — dirender di dalam router React host dengan **Error Boundary** per tab.
- **Mode B (Sandboxed `iframe` + `omniforge-mod://` / `omniforge-pack://`):** Untuk repositori web hasil *Git Submodule* (mis. `omni-tools`, `OpenDesign`, `bg-remove`, `Graphite`, `Univer`) — dijalankan di dalam `iframe` terisolasi agar **stylesheet CSS global tidak bentrok** dan **`window.__TAURI_INTERNALS__` tidak pernah terekspos langsung** ke kode pihak ketiga. Seluruh komunikasi melewati *double-hop* Bridge Router yang memverifikasi `origin`, `moduleId`, dan daftar izin (*capability ACL*).

### ADR-06: Offline-First & Zero-Trust Verification
- **Keputusan:** Aplikasi harus berjalan penuh tanpa internet setelah terpasang untuk fitur inti (Tier 1 & Tier 2 bawaan). Setiap unduhan eksternal (Tier 2 Asset Pack, Tier 3 Sidecar/Model, Tier 4 Portable App) **wajib** melewati streaming **SHA-256**, ekstraksi anti **Zip-Slip**, dan *atomic rename*. Tidak ada eksekusi binary tanpa entri checksum terverifikasi di manifest.

---

## 2. Struktur Folder Lengkap Monorepo

```text
c:\Rusdi\Stephenson 218\
├── Cargo.toml                         # Root Cargo Workspace + profil rilis minimal
├── Cargo.lock                         # Lockfile versi crate Rust terverifikasi
├── deny.toml                          # Penegakan otomatis Opsi B (MIT OR Apache-2.0)
├── package.json                       # Root scripts pnpm (dev, build, audit, sync)
├── pnpm-workspace.yaml                # Definisi workspace JS/TS
├── .gitmodules                        # Definisi Git Submodules (tag/commit pinned)
├── LICENSE-MIT                        # Lisensi induk MIT
├── LICENSE-APACHE                     # Lisensi induk Apache-2.0
├── THIRD_PARTY_NOTICES.md             # Daftar atribusi & teks lisensi pihak ketiga
├── docs/
│   ├── 01-PRD-v2.0-OmniForge.md
│   ├── 02-github-repo-catalog.md
│   └── 03-technical-architecture-monorepo.md
│
├── apps/
│   └── omniforge-app/                 # Host utama Tauri v2 (Desktop + Android)
│       ├── index.html
│       ├── package.json
│       ├── vite.config.ts
│       ├── src/                       # Adaptive Unified Shell (React + TS + Tailwind v4)
│       │   ├── main.tsx
│       │   ├── App.tsx
│       │   ├── shell/                 # Sidebar 7 Pilar, Multi-Tab (Desktop), Bottom Nav (Android)
│       │   ├── palette/               # Global Command Palette (Ctrl+K / Cmd+K)
│       │   ├── dropzone/              # Universal Dropzone & Smart Clipboard Banner
│       │   ├── host/                  # IframeSandboxHost, BridgeRouter, TabErrorBoundary
│       │   ├── views/                 # View UI Tier 1, Sidecar Manager, & Launcher Hub
│       │   ├── store/                 # State tabs, recents, favorites, theme, jobs (Zustand)
│       │   └── i18n/                  # id.json & en.json
│       └── src-tauri/
│           ├── Cargo.toml             # Conditional deps Desktop vs Android
│           ├── build.rs
│           ├── tauri.conf.json
│           ├── capabilities/
│           │   ├── default.json       # Izin minimum lintas platform
│           │   ├── desktop.json       # Shell sidecar, tray, global shortcut
│           │   └── mobile.json        # CameraX, Share Intent, SAF, Foreground Service
│           ├── icons/
│           ├── gen/android/           # Proyek Android Gradle yang digenerate Tauri v2
│           └── src/
│               ├── main.rs            # Desktop entrypoint (memanggil lib::run())
│               ├── lib.rs             # Mobile + Desktop entrypoint & setup plugins
│               ├── state.rs           # AppState (handle registry, job manager, settings)
│               ├── error.rs           # OmniError (typed error serialization)
│               ├── protocol/          # Custom URI handlers: omniforge-mod:// & omniforge-pack://
│               └── commands/          # Tauri IPC commands tipis (delegasi ke crates/*)
│
├── crates/                            # 9 Crate Tier 1 (Murni Permisif: MIT / Apache-2.0)
│   ├── omni-core/                     # Manifest types, SHA-256, Zip-Slip safe extractor, JobBus, HandleRegistry
│   ├── omni-image/                    # oxipng + image-rs batch compression & resize
│   ├── omni-pdf/                      # lopdf merge/split/rotate/info + typst PDF generator
│   ├── omni-downloader/               # reqwest + tokio multi-stream HTTP Range engine
│   ├── omni-scanner/                  # imageproc auto-crop/perspective warp + ocrs OCR offline
│   ├── omni-localsend/                # LocalSend Protocol v2 (UDP discovery + HTTPS TLS LAN)
│   ├── omni-sys/                      # czkawka_core + ripgrep (ignore/grep) + fd walker + bulk rename
│   ├── omni-sidecar/                  # [Desktop Only] Tier 3 manager (yt-dlp, ffmpeg, pandoc, aria2, forma)
│   └── omni-launcher/                 # [Desktop Only] Tier 4 portable app launcher (pola craft-launcher)
│
├── plugins/
│   └── tauri-plugin-omniforge-mobile/ # Tier 5 Android Plugin (Rust bridge + Kotlin CameraX/SAF/Intent/FG)
│
├── packages/                          # Shared JS/TS packages
│   ├── bridge-sdk/                    # @omniforge/bridge (client API untuk micro-apps & host router)
│   ├── design-tokens/                 # CSS custom properties Terang/Gelap/Sistem + Tailwind preset
│   ├── manifest-schemas/              # Tipe TypeScript & JSON Schema untuk manifests/*.json
│   └── module-adapters/               # Adapter zero-invasive per submodule (theme/bridge injection)
│
├── modules/                           # Git Submodules (HANYA lisensi permisif MIT / Apache-2.0!)
│   ├── omni-tools/                    # Submodule iib0011/omni-tools (MIT) — PoC Tier 2
│   ├── excalidraw/                    # (Gelombang 1) Submodule atau npm package @excalidraw/excalidraw
│   └── bg-remove/                     # (Gelombang 2) Submodule addyosmani/bg-remove (MIT)
│
├── manifests/                         # Katalog ter-versi (bisa diupdate tanpa rebuild app!)
│   ├── sidecars.json                  # Tier 3: yt-dlp, ffmpeg-lgpl, pandoc, ocrs-models, forma
│   ├── launcher-catalog.json          # Tier 4: Blender, FreeCAD, LibreCAD, LibreOffice, storytold/*, dll.
│   └── asset-packs.json               # Tier 2 Pack: graphite-wasm, univer-core, squoosh-extra, dll.
│
├── patches/                           # Patch minimal (.patch) bila submodule perlu penyesuaian build
└── scripts/
    ├── sync-submodules.ps1            # Automasi sinkronisasi upstream < 10 menit
    ├── build-modules.mjs              # Build submodule + injeksi Bridge + kompresi Brotli
    ├── audit-licenses.mjs             # Audit lisensi pnpm + cek trademark docs/brand/ storytold/*
    └── check-bundle-budget.mjs        # Verifikasi keras < 20 MB Desktop / < 25 MB Android
```

### Tabel Tanggung Jawab Crate & Package

| Workspace Item | Target Platform | Lisensi Crate/Paket | Tanggung Jawab Utama |
| :--- | :--- | :--- | :--- |
| `crates/omni-core` | Desktop + Android | `MIT OR Apache-2.0` | Tipe bersama, `OmniError`, streaming SHA-256, safe archive extractor (anti Zip-Slip), `OpaqueFileHandle` registry, & `JobBus`. |
| `crates/omni-image` | Desktop + Android | `MIT OR Apache-2.0` | Kompresi batch `oxipng`, konversi/resize/crop `image-rs` paralel via `rayon`. |
| `crates/omni-pdf` | Desktop + Android | `MIT OR Apache-2.0` | Merge/split/rotate/info via `lopdf` & generator dokumen PDF modern via `typst`. |
| `crates/omni-downloader` | Desktop + Android | `MIT OR Apache-2.0` | Engine *download accelerator* multi-koneksi HTTP `Range` (`reqwest` + `tokio`, pause/resume/speed-limit). |
| `crates/omni-scanner` | Desktop + Android | `MIT OR Apache-2.0` | Auto-crop, deteksi tepi, perspective warp (`imageproc`), filter dokumen, & OCR offline (`ocrs` + model `.rten` on-demand). |
| `crates/omni-localsend` | Desktop + Android | `MIT OR Apache-2.0` | Protokol LocalSend v2 (multicast UDP + HTTPS TLS) untuk transfer LAN dua arah PC ↔ HP. |
| `crates/omni-sys` | Desktop (+ SAF And.) | `MIT OR Apache-2.0` | `czkawka_core` (duplikat), `ripgrep` (`ignore`/`grep-searcher`), `fd` walker, Bulk Renamer, & Disk Usage Analyzer. |
| `crates/omni-sidecar` | **Desktop Only** | `MIT OR Apache-2.0` | Orkestrasi proses eksternal Tier 3 (`yt-dlp`, `ffmpeg`, `pandoc`, `aria2`, `ImageMagick`, `forma`, `ollama`) + parser progres JSON. |
| `crates/omni-launcher` | **Desktop Only** | `MIT OR Apache-2.0` | Manajer instalasi portable Tier 4 (pola `storytold/craft-launcher`), lockfile versi, & *Open With* hand-off. |
| `plugins/tauri-plugin-omniforge-mobile` | **Android Only** | `MIT OR Apache-2.0` | Kotlin bridge: CameraX TapScanner, Share Sheet (`ACTION_SEND`), SAF `content://`, & Foreground Service. |
| `packages/bridge-sdk` | Desktop + Android | `MIT OR Apache-2.0` | `@omniforge/bridge`: client SDK (`iframe`) + host router (`App.tsx`) + skema tipe pesan IPC. |
| `packages/design-tokens` | Desktop + Android | `MIT OR Apache-2.0` | Variabel CSS tema tunggal (`--of-bg`, `--of-surface`, `--of-accent`, dll.) untuk menyatukan tampilan semua micro-app. |
| `packages/manifest-schemas` | Desktop + Android | `MIT OR Apache-2.0` | JSON Schema & validator Zod/TS untuk `sidecars.json`, `launcher-catalog.json`, & `asset-packs.json`. |

---

## 3. Mekanisme Git Submodules, Overlay Adapter & Sinkronisasi Upstream (< 10 Menit)

### 3.1 Konfigurasi `.gitmodules` (Commit/Tag Pinned + Shallow)

Semua repositori Tier 2 **yang telah lolos audit Opsi B (`MIT`/`Apache-2.0`)** disimpan sebagai Git Submodule dan dikunci pada *commit hash* atau *release tag* stabil:

```ini
[submodule "modules/omni-tools"]
    path = modules/omni-tools
    url = https://github.com/iib0011/omni-tools.git
    shallow = true

# Ditambahkan bertahap di Gelombang 1–3:
# [submodule "modules/bg-remove"]
#     path = modules/bg-remove
#     url = https://github.com/addyosmani/bg-remove.git
#     shallow = true
# [submodule "modules/graphite"]
#     path = modules/graphite
#     url = https://github.com/GraphiteEditor/Graphite.git
#     shallow = true
```

### 3.2 Pola *Zero-Invasive Adapter*
Agar *merge conflict* saat sinkronisasi upstream nyaris nol:
1. **Jangan mengedit langsung** file sumber di dalam `modules/<nama>/` kecuali benar-benar terpaksa.
2. Letakkan seluruh *wrapper* OmniForge (skrip *bootstrap* `@omniforge/bridge`, *override* CSS variabel tema dari `@omniforge/design-tokens`, dan adapter penyimpanan file lokal) di `packages/module-adapters/<nama>/`.
3. Skrip `scripts/build-modules.mjs` akan membangun tiap submodule, menyuntikkan script *bridge* + CSS token ke `dist/index.html`, mengompresi aset statis (Brotli/Gzip), lalu menempatkannya ke folder aset `omniforge-mod://` (bawaan) atau mengemasnya menjadi arsip `omniforge-pack://` (opsional).
4. Jika patch kecil memang tidak terhindarkan (mis. mengganti `base: '/'` menjadi `base: './'` di `vite.config.ts`), simpan sebagai file patch terpisah di `patches/<nama>/0001-relative-base.patch` yang diterapkan ulang secara otomatis saat build.

### 3.3 Alur Sinkronisasi Upstream `< 10 Menit`

```powershell
# 1. Buat branch staging agar main selalu stabil
git checkout -b staging/sync-submodules

# 2. Tarik update submodule tertentu (atau jalankan .\scripts\sync-submodules.ps1 -Module omni-tools)
git submodule update --remote --depth 1 modules/omni-tools

# 3. Verifikasi lisensi & trademark (wajib Opsi B)
cargo deny check licenses advisories
node scripts/audit-licenses.mjs --check-brand-assets

# 4. Build modul & cek batas anggaran ukuran installer
node scripts/build-modules.mjs --module omni-tools
node scripts/check-bundle-budget.mjs
```

### 3.4 Checklist Kepatuhan Opsi B & Trademark Otomatis
Skrip `scripts/audit-licenses.mjs` memeriksa 4 aturan keras pada setiap build:
1. **Blokir Lisensi JS/TS Copyleft di Bundle Inti:** Gagal build jika ditemukan paket produksi berlisensi `GPL-*`, `AGPL-*`, atau `SSPL-*` di `apps/omniforge-app` maupun `modules/*`.
2. **Blokir Paket Pro/Berbayar `Univer`:** Tolak `@univerjs-pro/*` di `package.json` / `pnpm-lock.yaml` (kunci hanya paket `@univerjs/*` inti berlisensi `Apache-2.0`).
3. **Pemeriksaan Trademark `storytold/*`:** Bila kode dari ekosistem `storytold/*` di-*embed* atau di-*fork* ke `modules/`, gagal build bila direktori `docs/brand/` atau aset logo resminya ikut terbundel.
4. **Update `THIRD_PARTY_NOTICES.md`:** Otomatis mengekspor atribusi hak cipta & teks lisensi seluruh dependensi Rust (`cargo-about`) dan JS (`pnpm licenses list`) ke menu *Pengaturan → Lisensi Pihak Ketiga*.

---

## 4. Desain `OmniForge Bridge SDK` (`@omniforge/bridge`) & Skema IPC

### 4.1 Alur Komunikasi *Double-Hop Sandbox*

Micro-app hasil cloning (`iframe`) **tidak pernah** diberi akses langsung ke API Tauri (`withGlobalTauri: false`). Semua permintaan melewati validasi izin di Host Shell terlebih dahulu.

```mermaid
sequenceDiagram
    participant Mod as "Micro-App (iframe sandbox)"
    participant Host as "Host Shell Bridge Router"
    participant Core as "Tauri v2 Rust Backend"
    participant Pool as "Tokio / Rayon Worker"

    Mod->>Host: "postMessage (BridgeRequest + reqId)"
    Host->>Host: "Validasi origin, moduleId, & Capability ACL"
    Host->>Core: "invoke(command, args, Channel<JobEvent>)"
    Core->>Pool: "Spawn async / parallel task"
    loop Progres Real-Time
        Pool-->>Core: "JobEvent (progress, bytes, message)"
        Core-->>Host: "Channel stream event"
        Host-->>Mod: "postMessage (BridgeEvent)"
    end
    Pool-->>Core: "Result (OpaqueFileHandle / payload)"
    Core-->>Host: "Return result atau OmniError"
    Host-->>Mod: "postMessage (BridgeResponse + reqId)"
```

Atribut `iframe` standar untuk modul Mode B:
`sandbox="allow-scripts allow-downloads allow-forms allow-modals"` (tanpa `allow-same-origin` bila memungkinkan saat disajikan dari custom origin terpisah `omniforge-mod://<module-id>/` atau `http://omniforge-mod.localhost/`).

### 4.2 Spesifikasi Tipe Pesan `@omniforge/bridge`

```ts
export type BridgeNamespace =
  | 'theme'
  | 'files'
  | 'jobs'
  | 'handoff'
  | 'clipboard'
  | 'notify';

export interface BridgeRequest<T = unknown> {
  v: 1;
  id: string;
  namespace: BridgeNamespace;
  action: string;
  payload?: T;
}

export interface BridgeResponse<T = unknown> {
  v: 1;
  id: string;
  ok: boolean;
  data?: T;
  error?: { code: string; message: string; recoverable: boolean };
}

export interface BridgeEvent<T = unknown> {
  v: 1;
  topic: 'theme:changed' | 'job:progress' | 'job:done' | 'job:error' | 'handoff:incoming';
  payload: T;
}

/** Referensi file buram — path asli OS tetap disembunyikan di Rust HandleRegistry */
export interface OpaqueFileHandle {
  handleId: string;
  name: string;
  mime: string;
  sizeBytes: number;
  readonly: boolean;
}
```

### 4.3 Enam Namespace API Utama
1. **`bridge.theme`**: `getTokens()`, `onChange(cb)` — menyuntikkan CSS variables (`--of-bg`, `--of-fg`, `--of-surface`, `--of-border`, `--of-accent`) agar micro-app otomatis seragam dengan tema Terang/Gelap/Sistem.
2. **`bridge.files`**: `pickFiles(filters)`, `readBytes(handleId)`, `saveBytes(suggestedName, bytes)`, `getPreviewUrl(handleId)` — semua path OS dipetakan ke `OpaqueFileHandle` di sisi Rust (`HandleRegistry`) sehingga micro-app tidak bisa membaca file di luar izin pengguna.
3. **`bridge.jobs`**: `start(taskType, params, onEvent)`, `cancel(jobId)` — memanfaatkan **Tauri v2 `Channel<JobEvent>`** berkinerja tinggi (lebih hemat CPU dibanding broadcast event global).
4. **`bridge.handoff`**: `sendToTool(targetToolId, handleIds)`, `openInLauncher(appId, handleIds)`, `sendViaLocalSend(handleIds)` — inti alur lintas aplikasi (mis. dari TapScanner → PDF Suite → `LibreOffice` / `LocalSend`).
5. **`bridge.clipboard`**: `readText()`, `writeText(text)` — hanya aktif bila modul dideklarasikan punya izin `clipboard` di manifest.
6. **`bridge.notify`**: `toast(level, message)`, `system(title, body)` — notifikasi lokal seragam.

### 4.4 Kontrak `OmniError` & Daftar Tauri IPC Commands Inti

```rust
#[derive(Debug, serde::Serialize)]
#[serde(tag = "code", content = "details", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OmniError {
    PermissionDenied { resource: String },
    InvalidHandle { handle_id: String },
    NotFound { item: String },
    ChecksumMismatch { expected: String, actual: String },
    UnsupportedPlatform { feature: String },
    SidecarMissing { id: String },
    Cancelled,
    Io { message: String },
    Processing { message: String },
}
```

| Command Rust | Crate Tujuan | Platform | Keterangan |
| :--- | :--- | :--- | :--- |
| `shell_get_capabilities` | `omni-core` | Semua | Mengembalikan OS, arch, status fitur aktif, & info RAM/batas concurrency. |
| `files_pick_and_register` | `omni-core` | Semua | Buka dialog OS / SAF Android lalu daftarkan path/URI ke `HandleRegistry`. |
| `image_compress_png` | `omni-image` | Semua | **PoC Tahap D:** Kompresi batch `oxipng` + streaming `Channel<JobEvent>`. |
| `pdf_info` / `pdf_merge` / `pdf_split` | `omni-pdf` | Semua | **PoC Tahap D:** Inspeksi, penggabungan, & pemisahan PDF via `lopdf`. |
| `pdf_compile_typst` | `omni-pdf` | Semua | Kompilasi markup `Typst` menjadi PDF lokal. |
| `download_start` / `download_pause` / `download_resume` | `omni-downloader` | Semua | Engine *multi-stream* HTTP `Range` native Rust. |
| `scanner_process_page` / `scanner_ocr` | `omni-scanner` | Semua | Auto-crop/perspective warp (`imageproc`) & OCR offline (`ocrs`). |
| `localsend_discover` / `localsend_send` | `omni-localsend` | Semua | Penemuan peer Wi-Fi & pengiriman file lintas Desktop ↔ Android. |
| `sys_find_duplicates` / `sys_search_files` | `omni-sys` | Win/Lin/Mac (SAF And.) | `czkawka_core` + `ripgrep`/`fd`. |
| `sidecar_list` / `sidecar_install` / `sidecar_remove` / `sidecar_run` | `omni-sidecar` | **Desktop Only** | Manajemen & eksekusi aman CLI Tier 3 (`yt-dlp`, `ffmpeg`, `pandoc`, dll.). |
| `launcher_list_catalog` / `launcher_get_status` | `omni-launcher` | **Desktop Only** | **PoC Tahap D (Skeleton):** Menampilkan katalog Tier 4 & status instalasi. |
| `launcher_install` / `launcher_launch` / `launcher_register_existing` | `omni-launcher` | **Desktop Only** | Instalasi portable SHA-256, *Open With* hand-off, & tambah instalasi manual. |
| `pack_list` / `pack_install` / `pack_remove` | `omni-core` | Semua | Manajemen *On-Demand Static Asset Packs* (`omniforge-pack://`). |
| `job_cancel` | `omni-core` | Semua | Membatalkan `CancellationToken` pada tugas Tokio/Rayon yang sedang berjalan. |

### 4.5 Strategi Tauri v2 Capabilities ACL
- **`capabilities/default.json`:** Hanya izin minimum (`core:default`, `dialog:allow-open`, `dialog:allow-save`, custom commands inti `omni-core`/`omni-image`/`omni-pdf`). Tidak ada wildcard `fs:allow-all`!
- **`capabilities/desktop.json`** (`"platforms": ["windows", "macOS", "linux"]`): Menambahkan izin `omni-sidecar`, `omni-launcher`, `global-shortcut`, `tray`, dan `clipboard-manager` (opt-in).
- **`capabilities/mobile.json`** (`"platforms": ["android"]`): Menambahkan izin plugin `omniforge-mobile` (CameraX, Share Intent, SAF, Foreground Service Notification).

---

## 5. Desain Tier 3 Sidecar Manager, Tier 4 Portable Launcher & On-Demand Asset Packs

### 5.1 Peta Direktori Data Terisolasi per OS

| Platform | Root Direktori Data | Subdirektori Utama |
| :--- | :--- | :--- |
| **Windows** | `%LOCALAPPDATA%\OmniForge\` | `packs\`, `sidecars\`, `apps\`, `cache\`, `downloads\`, `config\`, `installed.json` |
| **Linux** | `~/.local/share/omniforge/` | `packs/`, `sidecars/`, `apps/`, `cache/`, `downloads/`, `config/`, `installed.json` |
| **macOS** | `~/Library/Application Support/OmniForge/` | `packs/`, `sidecars/`, `apps/`, `cache/`, `downloads/`, `config/`, `installed.json` |
| **Android** | `app_data_dir()` (internal sandbox) | `packs/`, `models/` (`.rten` OCR/Whisper), `cache/` *(**tanpa** `sidecars/` executable ELF)* |

### 5.2 Skema JSON Manifest Konkret

#### A. `manifests/launcher-catalog.json` (Tier 4 Portable App Launcher — Pola `storytold/craft-launcher`)
```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-31T00:00:00Z",
  "apps": [
    {
      "id": "blender",
      "name": "Blender",
      "pillar": "3d-cad",
      "license": "GPL-2.0-or-later",
      "version": "4.3.2",
      "portableStrategy": "env-config-dir",
      "fileAssociations": [".blend", ".obj", ".glb", ".gltf", ".stl", ".fbx"],
      "homepage": "https://www.blender.org",
      "targets": {
        "windows-x64": {
          "url": "https://download.blender.org/release/Blender4.3/blender-4.3.2-windows-x64.zip",
          "sha256": "<SHA256_RESMI_TERVERIFIKASI>",
          "sizeBytes": 356000000,
          "archiveType": "zip",
          "executableRelPath": "blender-4.3.2-windows-x64/blender.exe"
        }
      }
    },
    {
      "id": "storytold-photocraft",
      "name": "PhotoCraft",
      "pillar": "design-media",
      "license": "MIT OR Apache-2.0",
      "version": "0.x.x",
      "portableStrategy": "app-data-subdir",
      "fileAssociations": [".psd", ".png", ".jpg", ".webp"],
      "homepage": "https://github.com/storytold/photocraft",
      "targets": {
        "windows-x64": {
          "url": "https://github.com/storytold/photocraft/releases/latest/download/photocraft-windows-x64.zip",
          "sha256": "<SHA256_RESMI_TERVERIFIKASI>",
          "sizeBytes": 0,
          "archiveType": "zip",
          "executableRelPath": "photocraft.exe"
        }
      }
    }
  ]
}
```
*(Catatan: Nilai `sha256` wajib diisi dari checksum resmi upstream pada saat manifest dirilis; aplikasi menolak instalasi bila `sha256` kosong atau berupa placeholder.)*

#### B. `manifests/sidecars.json` (Tier 3 On-Demand Sidecar & AI Models)
```json
{
  "schemaVersion": 1,
  "items": [
    {
      "id": "yt-dlp",
      "kind": "cli-binary",
      "license": "Unlicense",
      "platforms": ["windows", "macos", "linux"],
      "version": "pinned-release",
      "targets": {
        "windows-x64": {
          "url": "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe",
          "sha256": "<SHA256_RESMI>",
          "archiveType": "raw",
          "executableRelPath": "yt-dlp.exe"
        }
      }
    },
    {
      "id": "ffmpeg-lgpl",
      "kind": "cli-binary",
      "license": "LGPL-2.1-or-later",
      "platforms": ["windows", "macos", "linux"],
      "version": "pinned-release",
      "notes": "Gunakan build LGPL resmi untuk kepatuhan Opsi B."
    },
    {
      "id": "ocrs-models",
      "kind": "model-data",
      "license": "MIT OR Apache-2.0",
      "platforms": ["windows", "macos", "linux", "android"],
      "version": "pinned-release",
      "notes": "File bobot .rten murni data — aman diunduh di Android maupun Desktop."
    }
  ]
}
```

#### C. `manifests/asset-packs.json` (Tier 2 On-Demand Static WASM Packs via `omniforge-pack://`)
```json
{
  "schemaVersion": 1,
  "packs": [
    {
      "id": "graphite-wasm",
      "name": "Graphite 2D Editor (WASM)",
      "license": "MIT OR Apache-2.0",
      "protocolRoot": "omniforge-pack://graphite-wasm/",
      "version": "pinned-release",
      "minRamMb": 2048,
      "androidRecommended": "tablet",
      "url": "<URL_RELEASE_ASSET_PACK_ZIP>",
      "sha256": "<SHA256_RESMI>",
      "sizeBytes": 18000000
    }
  ]
}
```

### 5.3 Pipeline 7 Langkah Instalasi Atomik *Zero-Trust*
Berlaku seragam di `omni-core` untuk **Asset Pack**, **Sidecar**, dan **Portable App**:
1. **Fetch & Validasi Manifest:** Muat manifest lokal atau update manifest bertanda tangan digital (Ed25519 signature check).
2. **Resumable Download (`.part`):** Unduh menggunakan `omni-downloader` ke `cache/<id>-<ver>.part` dengan header `Range` bila koneksi terputus.
3. **Streaming Verifikasi SHA-256:** Hitung hash saat atau tepat setelah unduhan selesai; bila tidak cocok, **hapus file seketika** dan kembalikan `OmniError::ChecksumMismatch`.
4. **Ekstraksi Aman di Staging (`anti Zip-Slip`):** Ekstrak ke `cache/staging/<id>-<ver>/`. Wajib memvalidasi setiap path entri arsip agar tidak mengandung `..`, path absolut, drive letter asing, atau *symlink escape* keluar direktori staging.
5. **Permission Selektif:** Khusus Linux/macOS dan tipe `cli-binary`/`portable-app`, set `chmod 0755` hanya pada file executable yang tercantum di `executableRelPath`.
6. **Atomic Rename & Lockfile:** Pindahkan folder staging ke lokasi final (`apps/<id>/<ver>/`, `sidecars/<id>/<ver>/`, atau `packs/<id>/<ver>/`), lalu perbarui `installed.json` secara atomik (*write temp → fsync → rename*).
7. **Full Offline Pack & *Add Existing Installation*:** Mendukung impor manual file `.zip` (tetap memverifikasi SHA-256 terhadap manifest) serta fitur *Register Existing Path* agar pengguna yang sudah memasang `Blender`/`LibreOffice` di sistem host tidak perlu mengunduh ulang.

### 5.4 Strategi Isolasi Konfigurasi Portabel Tier 4
| Aplikasi Tier 4 | Strategi Isolasi Konfigurasi | Efek ke Sistem Host |
| :--- | :--- | :--- |
| **`Blender`** | Buat folder `portable/` atau set env `BLENDER_USER_CONFIG` & `BLENDER_USER_SCRIPTS` ke `apps/blender/config/` | Tidak menyentuh `%APPDATA%\Blender Foundation` atau registry |
| **`FreeCAD`** | Jalankan dengan argumen `--user-cfg` / `--system-cfg` mengarah ke `apps/freecad/config/` | Konfigurasi & addon terisolasi |
| **`LibreOffice`** | Jalankan dengan `-env:UserInstallation=file:///.../apps/libreoffice/profile` | Profil terpisah dari LibreOffice sistem |
| **`storytold/*`** | Set `XDG_CONFIG_HOME` / `HOME` khusus atau subfolder data per app di `apps/<id>/config/` | Bersih saat di-uninstall 1 klik |
| **`Krita` / `OBS`** | Flag `--portable` (OBS) & isolasi env konfigurasi | Tidak mengotori profil global |

### 5.5 Manajemen Memori, Concurrency & *LRU Tab Hibernation*
- **Tokio + Rayon Budget:** Di Desktop gunakan `rayon` default (`cores - 1` agar UI tetap responsif); di Android batasi worker `rayon` maksimal `2–4` thread untuk mencegah *thermal throttling* dan OOM.
- **LRU Tab Hibernation:** Untuk tab Mode B (terutama yang memuat WASM berat seperti `Graphite` atau `Univer`), maksimum **3 tab berat aktif** di Desktop dan **1 tab berat aktif** di Android. Tab tidak aktif yang melewati batas otomatis di-*snapshot* metadata state-nya lalu dilepas `iframe`-nya untuk mengembalikan RAM.

---

## 6. Arsitektur Khusus Android (`tauri-plugin-omniforge-mobile` & Kepatuhan W^X)

Plugin lokal `plugins/tauri-plugin-omniforge-mobile` menjembatani API Kotlin Android ke Rust Tauri v2 tanpa mengorbankan kesederhanaan codebase Desktop:

1. **CameraX TapScanner Bridge:** Menampilkan pratinjau kamera native dengan panduan tepi kertas, dukungan *flash*, dan *batch capture* → menyimpan gambar sementara ke `cacheDir` → diteruskan ke `crates/omni-scanner` (`imageproc` auto-crop, homography warp, filter tajam, ekspor `lopdf`, & OCR `ocrs`).
2. **Share Sheet Intent Receiver:** Mendaftarkan `<intent-filter>` untuk `ACTION_SEND` dan `ACTION_SEND_MULTIPLE` (`text/plain` untuk URL downloader, `image/*` untuk scanner/kompresor/LocalSend, `application/pdf` untuk PDF Suite) di `AndroidManifest.xml`, lalu memancarkan event `handoff:incoming` ke UI Android.
3. **Scoped Storage / SAF Adapter:** Membuka file menggunakan **Storage Access Framework** (`content://` URI) dan menyalurkan *file descriptor* / stream ke Rust `HandleRegistry` — **tanpa** meminta izin sensitif `MANAGE_EXTERNAL_STORAGE`.
4. **Foreground Service Notification:** Menjaga tugas panjang (`omni-downloader` & `omni-localsend` receive/send) tetap berjalan stabil saat layar mati atau pengguna berpindah aplikasi, lengkap dengan tombol *Pause* / *Cancel* pada notifikasi.

### Matriks Kepatuhan W^X / SELinux di Android 10+ (API 29+)

| Jenis Komponen | Contoh Modul | Diizinkan di Android? | Implementasi Resmi di OmniForge |
| :--- | :--- | :---: | :--- |
| **Native Rust Library (`.so`)** | `oxipng`, `lopdf`, `typst`, `imageproc`, `ocrs`, `reqwest`, `LocalSend`, `czkawka` | `✅` Ya | Dikompilasi langsung ke `libomniforge_app.so` di `jniLibs/arm64-v8a/`. |
| **Data Model / WASM Asset Pack** | `ocrs` `.rten`, `omni-tools`, `bg-remove`, `Graphite` WASM | `✅` Ya | Diunduh ke `app_data_dir()` dan disajikan lewat `omniforge-pack://` (bukan ELF executable). |
| **Pre-packaged NDK `.so`** | Codec media opsional / extractor pola `Seal` (`youtubedl-android`) | `⚠️` Ya (jika build resmi di APK) | Dikemas di `jniLibs` dengan *ABI split* (`arm64-v8a`) agar APK tetap ramping; hanya pada flavor `direct`/`fdroid`. |
| **Downloaded CLI ELF (`Command::new`)** | Unduh dinamis `yt-dlp`, `ffmpeg`, `aria2`, `pandoc`, `forma` | `❌` **Dilarang W^X** | Tidak diimplementasikan di Android; sediakan tombol **"Kirim ke OmniForge Desktop via LocalSend"**. |

---

## 7. Anggaran Ukuran Biner & Konfigurasi Siap Pakai (`Cargo.toml` & `deny.toml`)

### 7.1 Anggaran Ukuran Installer Inti

| Komponen | Desktop (Win NSIS / macOS / Linux) | Android (`arm64-v8a` Base APK) |
| :--- | :---: | :---: |
| **Tauri v2 Runtime + WebView Bridge** | ~2,5 – 4,0 MB | ~3,5 – 5,0 MB |
| **Tier 1 Rust Core** (`omni-core`, `image`, `pdf`, `downloader`, `scanner`, `localsend`, `sys`) | ~4,0 – 6,5 MB | ~4,5 – 7,5 MB |
| **Desktop-Only Crates** (`omni-sidecar`, `omni-launcher`) | ~1,0 – 1,5 MB | `0 MB` (di-exclude `cfg`) |
| **Android Kotlin Plugin** (`CameraX`, SAF, Share Sheet, FG) | `0 MB` | ~2,0 – 3,5 MB |
| **Unified Shell UI** (React + Tailwind v4 + `i18n` + icons) | ~0,6 – 1,0 MB | ~0,6 – 1,0 MB |
| **PoC Tier 2 Submodule** (`omni-tools`, minifikasi + Brotli) | ~1,5 – 3,5 MB | ~1,5 – 3,5 MB |
| **Tier 3 Sidecars / Models & Tier 4 Apps** | **`0 MB` (On-Demand)** | **`0 MB` (On-Demand)** |
| **TOTAL ESTIMASI** | **~9,6 – 16,5 MB** *(batas `< 20 MB`)* | **~12,1 – 20,5 MB** *(batas `< 25 MB`)* |

### 7.2 Root `Cargo.toml` (Siap Salin untuk Tahap D)

```toml
[workspace]
resolver = "2"
members = [
    "apps/omniforge-app/src-tauri",
    "crates/omni-core",
    "crates/omni-image",
    "crates/omni-pdf",
    # Diaktifkan bertahap di Gelombang 1–2:
    # "crates/omni-downloader",
    # "crates/omni-scanner",
    # "crates/omni-localsend",
    # "crates/omni-sys",
    # "crates/omni-sidecar",
    "crates/omni-launcher",
]

[workspace.package]
version = "0.1.0"
edition = "2021"
license = "MIT OR Apache-2.0"

[workspace.dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"
thiserror = "2"
tokio = { version = "1", features = ["rt-multi-thread", "macros", "fs", "sync"] }
rayon = "1"
sha2 = "0.10"
hex = "0.4"

[profile.release]
opt-level = "z"      # Optimasi ukuran biner terkecil
lto = true           # Link-Time Optimization untuk membuang dead code
codegen-units = 1    # Optimasi lintas unit kompilasi maksimal
panic = "abort"      # Menghapus tabel stack unwinding
strip = true         # Menghapus simbol debug dari biner final
```

### 7.3 `apps/omniforge-app/src-tauri/Cargo.toml` (Pemisahan Desktop vs Android)

```toml
[package]
name = "omniforge-app"
version.workspace = true
edition.workspace = true
license.workspace = true

[lib]
name = "omniforge_app_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = ["protocol-asset"] }
tauri-plugin-dialog = "2"
serde.workspace = true
serde_json.workspace = true
omni-core = { path = "../../../crates/omni-core" }
omni-image = { path = "../../../crates/omni-image" }
omni-pdf = { path = "../../../crates/omni-pdf" }

[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]
tauri-plugin-shell = "2"
tauri-plugin-global-shortcut = "2"
omni-launcher = { path = "../../../crates/omni-launcher" }
# Gelombang 1: omni-sidecar = { path = "../../../crates/omni-sidecar" }

[target.'cfg(target_os = "android")'.dependencies]
# Gelombang 2: tauri-plugin-omniforge-mobile = { path = "../../../plugins/tauri-plugin-omniforge-mobile" }
```

### 7.4 `deny.toml` (Penegakan Otomatis Lisensi Opsi B — `MIT OR Apache-2.0`)

```toml
[licenses]
version = 2
allow = [
    "MIT",
    "Apache-2.0",
    "Apache-2.0 WITH LLVM-exception",
    "BSD-2-Clause",
    "BSD-3-Clause",
    "0BSD",
    "ISC",
    "Unlicense",
    "CC0-1.0",
    "Zlib",
    "MPL-2.0",       # Khusus jika transitive crate pihak ketiga berlisensi file-level weak copyleft
    "Unicode-3.0",
    "Unicode-DFS-2016",
]
confidence-threshold = 0.9

[licenses.private]
ignore = true

[bans]
multiple-versions = "warn"
wildcards = "allow"

[advisories]
version = 2
yanked = "warn"
```
*(Catatan: `GPL-*`, `AGPL-*`, dan `LGPL-*` sengaja **tidak** dimasukkan ke `allow` sehingga `cargo deny check licenses` otomatis menggagalkan build apabila ada crate copyleft kuat tidak sengaja masuk ke workspace inti!)*

---

## 8. Blueprint Eksekusi Tahap D (MVP PoC Pertama)

Setelah dokumen arsitektur ini disetujui, **Tahap D** akan langsung membangun fondasi kode yang benar-benar bisa dikompilasi dan dijalankan di `c:\Rusdi\Stephenson 218`:

1. **Inisialisasi Monorepo:** Buat root `Cargo.toml`, `deny.toml`, `pnpm-workspace.yaml`, `package.json`, `LICENSE-MIT`, `LICENSE-APACHE`, serta scaffold `apps/omniforge-app` (Tauri v2 + React + TS + Vite + Tailwind v4, siap target Desktop & Android).
2. **Adaptive Unified Shell:**
   - Sidebar collapsible **7 Pilar** + **Multi-Tab Workspace** di Desktop.
   - **Bottom Navigation Bar** + Drawer responsif untuk viewport mobile/Android.
   - **Global Command Palette (`Ctrl+K` / `Cmd+K`)** dengan fuzzy search.
   - **Universal Dropzone** yang merekomendasikan aksi sesuai ekstensi file (`.png`, `.pdf`, `.blend`, `.dxf`, dll.).
   - Sinkronisasi tema Terang/Gelap/Sistem via `@omniforge/design-tokens` + `i18n` (`id.json` & `en.json`).
3. **PoC Tier 1 (Native Rust Core):**
   - `crates/omni-core`: `OmniError`, `HandleRegistry`, `JobBus`, & verifikasi SHA-256 dasar.
   - `crates/omni-image`: kompresi PNG batch via **`oxipng`** dengan streaming progres `Channel<JobEvent>`.
   - `crates/omni-pdf`: inspeksi halaman (`pdf_info`), penggabungan (`pdf_merge`), & pemisahan (`pdf_split`) via **`lopdf`**.
4. **PoC Tier 2 (Cloned Web Submodule + Bridge SDK):**
   - Inisialisasi Git Submodule **`iib0011/omni-tools` (MIT)** di `modules/omni-tools` (atau adapter siap pakai bila offline/build terpisah).
   - Paket **`packages/bridge-sdk`** (`@omniforge/bridge`) + komponen `IframeSandboxHost` dengan sinkronisasi tema otomatis.
5. **PoC Tier 4 Skeleton (Launcher Hub):**
   - `crates/omni-launcher` (parser manifest `manifests/launcher-catalog.json` + cek status instalasi lokal).
   - Tampilan **Launcher Hub** di Shell yang menampilkan katalog awal (`Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`, `PhotoCraft`, `CADCraft`, `PDFCraft`, `Krita`, `OBS`).
6. **Verifikasi Build & Ukuran:**
   - Jalankan `cargo check --workspace`, `pnpm build`, dan uji ukuran artefak build terhadap anggaran `< 18–20 MB` Desktop.

---

*Dokumen 2 — Technical Architecture & Monorepo Blueprint OmniForge (Project Stephenson 218 — Opsi B: `MIT OR Apache-2.0`)*
