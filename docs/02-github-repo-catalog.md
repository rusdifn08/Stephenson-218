# Katalog & Audit Repositori GitHub Open-Source — Tahap B

**OmniForge (Project Stephenson 218) — Kurasi 50 Repositori Inti + Pemetaan Lengkap 127 Ekosistem Open-Source**

---

| Atribut | Detail |
| :--- | :--- |
| **Kode Dokumen** | Dokumen 1B (Tahap B dari alur A → B → C → D) |
| **Acuan Utama** | [01-PRD-v2.0-OmniForge.md](file:///c:/Rusdi/Stephenson%20218/docs/01-PRD-v2.0-OmniForge.md) & Katalog Induk 127 Repo Pengguna (`katalog-125-repo-github-open-source-viral-stephenson-218-omniforge.md`) |
| **Versi & Tanggal** | 1.0 — 31 Desember 2026 |
| **Cakupan** | **50 entri prioritas inti** (kurasi mendalam 7 kolom wajib di 7 Pilar) + **pemetaan penuh sisa 78 repo** dari daftar 127 sebagai katalog ekspansi Tier 4/Opsional (Wave 2–4) + bonus `lopdf`, `imageproc`, `reqwest`, & `LibreOffice` |
| **Tujuan** | Menjadi acuan hukum (lisensi & trademark), teknis (kompatibilitas Win/Lin/Mac/Android + W^X), dan alur *cloning/integrasi* untuk **Tahap C (Arsitektur Monorepo)** & **Tahap D (Coding MVP)** |

### Legenda Tier Integrasi (Arsitektur 5-Tier)
- **Tier 1 (Native Rust Core):** Crate Rust yang dikompilasi langsung ke biner inti (ukuran kecil, performa native).
- **Tier 2 (Embed Web / WASM):** Repositori Web/WASM yang di-*clone* sebagai *Git Submodule*, dibungkus *OmniForge Bridge SDK*, dan dijalankan offline di tab aplikasi.
- **Tier 3 (On-Demand Sidecar / Local Service):** Biner CLI atau layanan lokal yang diunduh saat pertama kali dibutuhkan dengan verifikasi SHA-256 (`0 MB` di installer awal; di Android dibatasi kebijakan W^X/SELinux).
- **Tier 4 (Unified Portable App Launcher):** Aplikasi desktop mandiri yang diunduh, diverifikasi SHA-256, diperbarui, dan diluncurkan dari satu *dashboard* (mengadopsi pola `storytold/craft-launcher`).
- **Tier 5 (Platform Capability / Android Companion):** Referensi atau modul native khusus Android (CameraX TapScanner, Share Sheet, `jniLibs` sesuai W^X/SELinux, Scoped Storage/SAF).

### Legenda Kompatibilitas Platform
- `✅` Native / Penuh & siap pakai
- `⚠️` Terbatas / Kondisional (mis. butuh tablet/RAM besar, atau pembatasan kebijakan Android)
- `🔧` Memerlukan *port* / *adapter* IPC / `jniLibs` NDK
- `❌` Tidak berlaku (umumnya *Desktop-only* atau digantikan alur kirim file via `LocalSend`)

---

## Daftar Isi

1. [Temuan Kritis Audit Lisensi, Trademark & Realitas Teknis](#1-temuan-kritis-audit-lisensi-trademark--realitas-teknis)
2. [Kurasi Inti — 50 Repositori GitHub Prioritas Siap Integrasi (7 Pilar)](#2-kurasi-inti--50-repositori-github-prioritas-siap-integrasi-7-pilar)
3. [Peta Katalog Ekspansi — Sisa Repositori dari Daftar 127 (Tier 4 & Opsional)](#3-peta-katalog-ekspansi--sisa-repositori-dari-daftar-127-tier-4--opsional)
4. [Matriks Keputusan Lisensi Induk (Opsi A GPL/AGPL vs Opsi B MIT/Apache-2.0)](#4-matriks-keputusan-lisensi-induk-opsi-a-gplagpl-vs-opsi-b-mitapache-20)
5. [Peta Gelombang Cloning & Integrasi (Jembatan ke Tahap C & D)](#5-peta-gelombang-cloning--integrasi-jembatan-ke-tahap-c--d)

---

## 1. Temuan Kritis Audit Lisensi, Trademark & Realitas Teknis

Berdasarkan verifikasi terhadap lisensi sumber terbuka dan arsitektur aktual dari repositori prioritas, berikut poin kritis yang **wajib** diperhatikan sebelum *cloning* atau *linking* kode ke dalam monorepo OmniForge:

> [!IMPORTANT]
> **Poin Wajib Sebelum Tahap C & D**
> 1. **Ekosistem `storytold/*` (ArtCraft Suite — 22 repo):** Seluruh source code aplikasi inti (`craft-launcher`, `photocraft`, `vectorcraft`, `cadcraft`, `pdfcraft`, `wordcraft`, `gridcraft`, `deckcraft`, dll.) berlisensi ganda **MIT OR Apache-2.0** (Pure Rust + `egui`, mendukung Desktop & WASM). Namun, **nama merek, wordmark, dan logo** di direktori `docs/brand/` tunduk pada *trademark guidelines* terpisah. Bila di-*embed* atau di-*fork* menjadi modul OmniForge, wajib *rebrand* atau hapus aset merek; bila diluncurkan via **Tier 4 Portable Launcher**, gunakan nama dan ikon resmi dengan atribusi jelas.
> 2. **`wrong-nebula/forma`:** Terverifikasi berlisensi **GPL-3.0-or-later** (bukan permisif). Apabila OmniForge induk memakai lisensi **MIT/Apache-2.0 (Opsi B)**, crate ini **tidak boleh** di-link sebagai Tier 1 Rust dependency — jalankan secara terpisah sebagai **Tier 3 CLI/MCP sidecar**.
> 3. **`alecvs3/MossDL`:** Berbasis Rust + Tauri dan terverifikasi **GPL-3.0-or-later**. Pada **Opsi B (MIT/Apache-2.0)** wajib diisolasi sebagai aplikasi **Tier 4 Launcher** / proses terpisah (atau gunakan referensi UX saja untuk membangun mesin multi-stream native berbasis `reqwest`). Pada **Opsi A (GPL-3.0)** dapat diadaptasi langsung.
> 4. **`xiangechen/chili3d`:** Kode aplikasi utama berlisensi **AGPL-3.0**, sedangkan modul WebAssembly C++ OpenCascade (`cpp/`) berlisensi **LGPL-3.0**. Aman penuh di Opsi A (AGPL-3.0) atau sebagai *isolated webview/sidecar* di luar inti MIT.
> 5. **`dream-num/univer`:** Paket inti SDK (Sheets/Docs/Slides dasar) berlisensi **Apache-2.0**, namun fitur kolaborasi/Pro/Enterprise tertentu menggunakan *Free License for Designated Products* atau lisensi komersial. Kunci `package.json` **hanya pada paket `@univerjs/*` inti berlisensi Apache-2.0**.
> 6. **`Stirling-Tools/Stirling-PDF`:** Model **Open-Core** (fitur inti MIT, enterprise/login komersial) dengan backend **Java/Spring Boot** yang berat untuk di-embed di desktop ringan. Untuk modul built-in OmniForge, prioritaskan kombinasi Pure Rust `lopdf` + `typst` + `storytold/pdfcraft` (MIT/Apache-2.0); posisikan `Stirling-PDF` hanya sebagai opsi **Tier 3 local service**.
> 7. **`JunkFood02/Seal` (Kritis — Merek & Teknis Android):** Berlisensi **GPL-3.0** disertai **larangan eksplisit memakai nama *"Seal"*** untuk fork/aplikasi turunan maupun build tidak resmi. Secara arsitektur sangat bernilai sebagai referensi pola **`youtubedl-android`** yang mengemas runtime Python/binary ke dalam **`jniLibs/*.so`** agar patuh kebijakan **Android 10+ W^X / SELinux**.
> 8. **Lisensi Permisif yang Sudah Terverifikasi Bersih:**
>    - **MIT OR Apache-2.0:** `GraphiteEditor/Graphite`, seluruh kode `storytold/*`, `robertknight/ocrs`, `sharkdp/fd`.
>    - **Apache-2.0:** `localsend/localsend`, `egdels/makeacopy`, `T8RIN/ImageToolbox`, `amir1376/ab-download-manager`, `GoogleChromeLabs/squoosh`, `ImageMagick/ImageMagick`, `typst/typst`.
>    - **MIT:** `KnifeLemon/Filee`, `jasonsutter87/sketchcraft`, `OpenCut-app/OpenCut`, `IbnkbarProject/RustKam`, `thewh1teagle/vibe`, `ossappscollective/OSS-DocumentScanner`, `iib0011/omni-tools`, `excalidraw/excalidraw`, `shssoichiro/oxipng`, `J-F-Liu/lopdf`, `image-rs/imageproc`, `qarmin/czkawka`, `hiroi-sora/Umi-OCR`, `NickvisionApps/Parabolic`.
>    - **Copyleft Kuat (Perlu Disiplin Isolasi bila Opsi B):** `VERT-sh/VERT` (AGPL-3.0), `C4illin/ConvertX` (AGPL-3.0), `codeforreal1/compressO` (AGPL-3.0), `CorentinTh/it-tools` (GPL-3.0), `imputnet/cobalt` (AGPL-3.0), `wrong-nebula/forma` (GPL-3.0-or-later), `alecvs3/MossDL` (GPL-3.0-or-later).

> [!NOTE]
> **Catatan Realitas Android (`W^X` / SELinux):** Semua repo Tier 3 yang mengandalkan biner CLI eksternal (`yt-dlp`, `ffmpeg`, `aria2`, `pandoc`, `ImageMagick`, `forma`) **tidak dapat** diunduh lalu dieksekusi bebas via `Command::new()` di Android 10+ (API 29+). Untuk Android, gunakan crate Rust native (Tier 1), Web/WASM (Tier 2), `.so` resmi di `jniLibs` (pola `Seal`), atau fitur *"Kirim ke PC via LocalSend"*.

---

## 2. Kurasi Inti — 50 Repositori GitHub Prioritas Siap Integrasi (7 Pilar)

Tabel di bawah memuat **50 entri prioritas inti** yang mengisi seluruh **7 Pilar OmniForge** (di entri #49, tiga crate Rust pencarian & pembersih sistem digabungkan agar seluruh kebutuhan sistem terpetakan rapi — total **52 proyek aktif** terwakili).

### Pilar 1: Universal File Converter & PDF Suite (No. 1–8)

| No | Nama Proyek & Repo GitHub | Bahasa | Lisensi | Kompatibilitas (Win / Lin / Mac / And) | Tier | Cara Cloning & Integrasi ke Rust / Tauri v2 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Typst** — [typst/typst](https://github.com/typst/typst) | Rust | Apache-2.0 | `✅` / `✅` / `✅` / `✅` | Tier 1 | Tambahkan crate `typst` / `typst-pdf` ke `Cargo.toml` backend Rust (`crates/omni-pdf`); sediakan Tauri command untuk kompilasi template faktur/laporan Markdown → PDF secara offline. |
| 2 | **lopdf** — [J-F-Liu/lopdf](https://github.com/J-F-Liu/lopdf) *(Bonus PRD)* | Rust | MIT | `✅` / `✅` / `✅` / `✅` | Tier 1 | Dependensi Cargo langsung di `crates/omni-pdf` untuk merge, split, rotate, metadata, dan penyusunan PDF multi-halaman hasil TapScanner tanpa dependensi eksternal. |
| 3 | **PDFCraft** — [storytold/pdfcraft](https://github.com/storytold/pdfcraft) | Rust (`egui`) | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `⚠️` | Tier 2 / Tier 4 | *Desktop:* Tier 4 Portable Launcher (fetch release + SHA-256). *Built-in:* opsi kompilasi ke WASM (`trunk`/`wasm-bindgen`) atau adaptasi logika Rust; patuhi panduan trademark `docs/brand/`. |
| 4 | **VERT** — [VERT-sh/VERT](https://github.com/VERT-sh/VERT) | TS / Svelte / WASM | AGPL-3.0 | `✅` / `✅` / `✅` / `⚠️` | Tier 2 | *Git Submodule* di `modules/vert`. Jalur **Opsi A (AGPL-3.0):** build statis terkompresi Brotli + bungkus `iframe` & *OmniForge Bridge SDK*. Jalur **Opsi B (MIT):** isolasi proses/repo eksternal atau ganti dengan pipeline Rust + FFmpeg/Squoosh. *(Android: dibatasi memori WebView).* |
| 5 | **Filee** — [KnifeLemon/Filee](https://github.com/KnifeLemon/Filee) | Desktop | MIT | `✅` / `✅` / `✅` / `❌` | Tier 4 | Daftarkan di manifest katalog Tier 4 Portable Launcher untuk konversi drag-and-drop 300+ format tanpa Office. Ambil pola UX *"donut menu"* saat drag file ke Universal Dropzone. |
| 6 | **FFmpeg** — [FFmpeg/FFmpeg](https://github.com/FFmpeg/FFmpeg) | C | LGPL-2.1+ / GPL | `✅` / `✅` / `✅` / `🔧` | Tier 3 | *Desktop:* Sidecar CLI *on-demand* (build **LGPL** resmi) + verifikasi SHA-256 via `tauri-plugin-shell`. *Android:* kemas sebagai `.so` JNI/NDK (`jniLibs` dengan ABI split `arm64-v8a`) bila dibutuhkan, patuh W^X. |
| 7 | **Pandoc** — [jgm/pandoc](https://github.com/jgm/pandoc) | Haskell | GPL-2.0+ | `✅` / `✅` / `✅` / `❌` | Tier 3 | *Desktop:* Sidecar CLI *on-demand* (`0 MB` di installer awal), panggil via IPC argumen file ter-sandbox untuk konversi DOCX ↔ MD ↔ EPUB ↔ LaTeX ↔ HTML. |
| 8 | **ImageMagick** — [ImageMagick/ImageMagick](https://github.com/ImageMagick/ImageMagick) | C | Apache-2.0 | `✅` / `✅` / `✅` / `❌` | Tier 3 | *Desktop:* Sidecar CLI *on-demand* (portable release) untuk format khusus (HEIC, TIFF, PSD, RAW, ICO) yang belum tercakup `image-rs`. |

### Pilar 2: All-in-One Media Downloader & IDM-Style Accelerator (No. 9–15)

| No | Nama Proyek & Repo GitHub | Bahasa | Lisensi | Kompatibilitas (Win / Lin / Mac / And) | Tier | Cara Cloning & Integrasi ke Rust / Tauri v2 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 9 | **Rust Multi-Stream Engine** — [seanmonstar/reqwest](https://github.com/seanmonstar/reqwest) *(Bonus PRD)* | Rust | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `✅` | Tier 1 | Bangun `crates/omni-downloader` memakai `reqwest` + `tokio` + HTTP `Range` chunking (pause, resume, retry, limit speed, progress events via Tauri Channel). Berjalan native di Desktop & Android (+ Foreground Service). |
| 10 | **MossDL** — [alecvs3/MossDL](https://github.com/alecvs3/MossDL) | Rust + Tauri | GPL-3.0-or-later | `✅` / `✅` / `✅` / `❌` | Tier 4 / Ref | Jalur **Opsi B (MIT):** daftarkan sebagai aplikasi **Tier 4 Launcher** (proses Tauri terpisah) & adopsi inspirasi UX IDM/87+ file host. Jalur **Opsi A (GPL-3.0):** *Git Submodule* & adaptasi modul Rust/UI langsung. |
| 11 | **yt-dlp** — [yt-dlp/yt-dlp](https://github.com/yt-dlp/yt-dlp) | Python (Standalone Bin) | Unlicense | `✅` / `✅` / `✅` / `🔧` | Tier 3 | *Desktop:* Unduh binary rilis resmi *on-demand* + verifikasi SHA-256 ke cache sidecar, parsing `--progress-template` JSON ke UI antrean. Wajib tampilkan disclaimer hak cipta. *Android:* gunakan pola `Seal` (`jniLibs`) atau hand-off ke Desktop. |
| 12 | **aria2** — [aria2/aria2](https://github.com/aria2/aria2) | C++ | GPL-2.0 | `✅` / `✅` / `✅` / `🔧` | Tier 3 | *Desktop:* Sidecar CLI opsional yang dikontrol via JSON-RPC lokal (`127.0.0.1` + secret token acak) untuk torrent/magnet/multi-source; tidak menggantikan engine Rust default agar tetap ringan. |
| 13 | **Parabolic** — [NickvisionApps/Parabolic](https://github.com/NickvisionApps/Parabolic) | C++ | MIT | `✅` / `✅` / `⚠️` / `❌` | Tier 4 / Ref | Daftarkan di katalog Tier 4 Launcher sebagai GUI `yt-dlp` mandiri & adaptasi pola UX pemilih format MP4/MP3/FLAC, subtitle, serta riwayat unduhan paralel ke tab Downloader OmniForge. |
| 14 | **Gopeed** — [GopeedLab/gopeed](https://github.com/GopeedLab/gopeed) | Go + Flutter | GPL-3.0 | `✅` / `✅` / `✅` / `✅` | Tier 4 / Tier 5 | *Desktop:* Launcher Tier 4 untuk pengguna yang butuh BitTorrent/HLS/ekstensi JS penuh. *Android:* referensi UX Share-Sheet & manajemen ekstensi downloader mobile. |
| 15 | **Seal** — [JunkFood02/Seal](https://github.com/JunkFood02/Seal) | Kotlin | GPL-3.0 *(larangan merek "Seal")* | `❌` / `❌` / `❌` / `✅` | Tier 5 (Ref) | **Hanya sebagai referensi arsitektur Android** (jangan pakai nama *"Seal"*!). Pelajari cara `youtubedl-android` membundel `yt-dlp` + `aria2` sebagai native `.so` di `jniLibs` & intent `ACTION_SEND` agar patuh Android 10+ W^X. |

### Pilar 3: Smart Document Scanner & OCR Offline (No. 16–21)

| No | Nama Proyek & Repo GitHub | Bahasa | Lisensi | Kompatibilitas (Win / Lin / Mac / And) | Tier | Cara Cloning & Integrasi ke Rust / Tauri v2 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 16 | **ocrs** — [robertknight/ocrs](https://github.com/robertknight/ocrs) | Rust | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `✅` | Tier 1 (+ Tier 3 Model) | Tambahkan crate `ocrs` + `rten` di `crates/omni-ocr`. Unduh file model `.rten` secara *on-demand* (verifikasi SHA-256) agar ukuran installer inti tetap kecil namun OCR tetap 100% offline. |
| 17 | **imageproc** — [image-rs/imageproc](https://github.com/image-rs/imageproc) *(Bonus PRD)* | Rust | MIT | `✅` / `✅` / `✅` / `✅` | Tier 1 | Gunakan di `crates/omni-scanner` bersama `image` untuk grayscale, thresholding adaptif, deteksi kontur tepi dokumen, & *homography/perspective warp* murni Rust (tanpa OpenCV raksasa). |
| 18 | **OSS-DocumentScanner** — [ossappscollective/OSS-DocumentScanner](https://github.com/ossappscollective/OSS-DocumentScanner) | C++ / TS | MIT | `❌` / `❌` / `❌` / `✅` | Tier 5 (Ref/Port) | Clone sebagai referensi UX & pipeline TapScanner (batch scan, 4-point corner drag, filter B&W tajam, ekspor PDF terenkripsi). Implementasikan kamera via plugin Tauri v2 Kotlin **CameraX** + backend `imageproc`/`lopdf`. |
| 19 | **MakeACopy** — [egdels/makeacopy](https://github.com/egdels/makeacopy) | Kotlin / C++ | Apache-2.0 | `❌` / `❌` / `❌` / `✅` | Tier 5 (Ref/Port) | Referensi lanjutan Android untuk deteksi sudut dokumen berbasis ML (NCNN) dan pembuatan *searchable PDF* lokal (lapisan teks tak terlihat di atas gambar hasil scan). |
| 20 | **Umi-OCR** — [hiroi-sora/Umi-OCR](https://github.com/hiroi-sora/Umi-OCR) | Python / Qt | MIT | `✅` / `✅` / `❌` / `❌` | Tier 4 | Daftarkan di katalog Tier 4 Portable Launcher Desktop bagi pengguna yang membutuhkan OCR batch ratusan PDF/screenshot dengan penghapusan area header/watermark otomatis. |
| 21 | **NAPS2** — [cyanfish/naps2](https://github.com/cyanfish/naps2) | C# | GPL-2.0 | `✅` / `✅` / `✅` / `❌` | Tier 4 | Daftarkan di katalog Tier 4 Portable Launcher untuk mendukung mesin scanner/printer fisik (WIA/TWAIN/SANE/ICA) dan *hand-off* hasil PDF langsung ke tab PDF Suite OmniForge. |

### Pilar 4: Editing, Desain Grafis & Multimedia (No. 22–31)

| No | Nama Proyek & Repo GitHub | Bahasa | Lisensi | Kompatibilitas (Win / Lin / Mac / And) | Tier | Cara Cloning & Integrasi ke Rust / Tauri v2 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 22 | **oxipng** — [shssoichiro/oxipng](https://github.com/shssoichiro/oxipng) | Rust | MIT | `✅` / `✅` / `✅` / `✅` | Tier 1 | Dependensi Cargo langsung di `crates/omni-image` (kandidat **PoC Tier 1 Tahap D**); jalankan batch paralel via `rayon` agar UI tidak freeze. |
| 23 | **Graphite** — [GraphiteEditor/Graphite](https://github.com/GraphiteEditor/Graphite) | Rust + WASM / TS | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `⚠️` | Tier 2 | *Git Submodule* di `modules/graphite`. Build frontend + WASM bundle secara terpisah (*optional asset pack* bila besar), bungkus dengan *OmniForge Bridge SDK* untuk buka/simpan file lokal. *(Android: tablet/mode terbatas).* |
| 24 | **PhotoCraft** — [storytold/photocraft](https://github.com/storytold/photocraft) | Rust (`egui`) | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `⚠️` | Tier 2 / Tier 4 | *Desktop:* Tier 4 Portable Launcher (fetch rilis resmi + SHA-256). *Built-in:* opsi target WASM pada Fase 3 untuk edit foto layer/`.PSD` langsung di tab. Perhatikan aturan trademark `docs/brand/`. |
| 25 | **VectorCraft** — [storytold/vectorcraft](https://github.com/storytold/vectorcraft) | Rust (`egui`) | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `⚠️` | Tier 2 / Tier 4 | Sama seperti `photocraft`: rilis cepat via Tier 4 Launcher untuk ilustrasi vektor & SVG native; opsi embed WASM *lazy-load* di tab Desain. |
| 26 | **OpenDesign** — [clawnify/OpenDesign](https://github.com/clawnify/OpenDesign) | TS / Preact / Fabric.js | MIT | `✅` / `✅` / `✅` / `⚠️` | Tier 2 | *Git Submodule* di `modules/opendesign`. Ganti adapter backend Hono/SQLite dengan IPC Tauri (`@omniforge/bridge`) agar template & proyek Canva-like tersimpan 100% lokal tanpa server. |
| 27 | **bg-remove** — [addyosmani/bg-remove](https://github.com/addyosmani/bg-remove) | TS / React / WebGPU | MIT | `✅` / `✅` / `✅` / `⚠️` | Tier 2 | *Git Submodule* di `modules/bg-remove`. Model RMBG-1.4 (Transformers.js) diunduh *on-demand* ke cache lokal (jangan dibundel di installer awal); fallback CPU WASM bila WebGPU tidak tersedia. |
| 28 | **Squoosh** — [GoogleChromeLabs/squoosh](https://github.com/GoogleChromeLabs/squoosh) | TS / WASM | Apache-2.0 | `✅` / `✅` / `✅` / `✅` | Tier 2 | Ekstrak codec WASM (WebP, AVIF, MozJPEG, OxiPNG) & antarmuka komparasi *before-after* ke dalam modul *Image Lab* dengan *lazy-loading* per codec. |
| 29 | **OpenCut** — [OpenCut-app/OpenCut](https://github.com/OpenCut-app/OpenCut) | Rust Core + TS | MIT | `✅` / `✅` / `✅` / `⚠️` | Tier 2 / Tier 4 | *Git Submodule* / *fork internal* pada Fase 3 sebagai editor video multi-track pengganti CapCut tanpa watermark. Di Desktop manfaatkan akselerasi FFmpeg sidecar bila perlu ekspor codec tertentu. |
| 30 | **RustKam** — [IbnkbarProject/RustKam](https://github.com/IbnkbarProject/RustKam) | Rust | MIT | `✅` / `⚠️` / `⚠️` / `❌` | Tier 4 | Daftarkan sebagai screen recorder ultra-ringan (~4,1 MB) di katalog Tier 4 Launcher (berbasis *Obs Lite* MIT); cocok untuk pengguna laptop spesifikasi rendah. |
| 31 | **ImageToolbox** — [T8RIN/ImageToolbox](https://github.com/T8RIN/ImageToolbox) | Kotlin | Apache-2.0 | `❌` / `❌` / `❌` / `✅` | Tier 5 (Ref) | Referensi UX & daftar 100+ fitur olah gambar Android (EXIF stripper, kolase, resize, filter) serta opsi *companion launch* / intent Android bagi pengguna yang memasang APK resminya. |

### Pilar 5: 3D Modeling & CAD / AutoCAD Open-Source (No. 32–38)

| No | Nama Proyek & Repo GitHub | Bahasa | Lisensi | Kompatibilitas (Win / Lin / Mac / And) | Tier | Cara Cloning & Integrasi ke Rust / Tauri v2 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 32 | **CADCraft** — [storytold/cadcraft](https://github.com/storytold/cadcraft) | Rust (`egui`) | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `⚠️` | Tier 2 / Tier 4 | *Desktop:* Tier 4 Launcher untuk CAD 2D & DXF/DWG dengan command line ala AutoCAD. *Built-in:* evaluasi build WASM Fase 3. Patuhi panduan trademark `docs/brand/`. |
| 33 | **SketchCraft** — [jasonsutter87/sketchcraft](https://github.com/jasonsutter87/sketchcraft) | Rust + Tauri | MIT | `✅` / `✅` / `✅` / `❌` | Tier 4 / Codebase | Karena sama-sama **Rust + Tauri + MIT**, bisa langsung didaftarkan di Tier 4 Launcher atau diekstrak modul Rust-nya (*push/pull 3D*, export STL/DXF/glTF) sebagai tab 3D khusus Desktop. |
| 34 | **Chili3D** — [xiangechen/chili3d](https://github.com/xiangechen/chili3d) | TS + OpenCascade WASM | AGPL-3.0 (`cpp/`: LGPL-3.0) | `✅` / `✅` / `✅` / `⚠️` | Tier 2 | *Git Submodule* di `modules/chili3d`. Jalur **Opsi A (AGPL-3.0):** *lazy-load* sebagai *optional WASM pack* (WebGL2 wajib). Jalur **Opsi B (MIT):** jangan bundel ke inti; jalankan sebagai modul/app terpisah. *(Android: tablet saja).* |
| 35 | **Forma** — [wrong-nebula/forma](https://github.com/wrong-nebula/forma) | Rust | GPL-3.0-or-later | `✅` / `✅` / `✅` / `🔧` | Tier 3 (Opsi B) / Tier 1 (Opsi A) | **Perhatikan audit lisensi GPL-3.0!** Pada **Opsi B (MIT):** jalankan sebagai **Tier 3 CLI/MCP sidecar** (~1,2 MB) untuk operasi 3D B-rep headless via IPC. Pada **Opsi A (GPL-3.0):** boleh dijadikan Tier 1 crate. |
| 36 | **Blender** — [blender/blender](https://github.com/blender/blender) | C / C++ / Python | GPL-2.0+ | `✅` / `✅` / `✅` / `❌` | Tier 4 | Manifest Launcher Tier 4: fetch rilis portable resmi (`.zip`/`.tar.xz`/`.dmg`), verifikasi SHA-256, ekstrak terisolasi, & dukung *Open With* untuk `.blend`/`.obj`/`.glb`/`.stl`. |
| 37 | **FreeCAD** — [FreeCAD/FreeCAD](https://github.com/FreeCAD/FreeCAD) | C++ / Python | LGPL-2.0+ | `✅` / `✅` / `✅` / `❌` | Tier 4 | Manifest Launcher Tier 4: fetch rilis resmi AppImage/7z/dmg, ekstrak portable, & *hand-off* file `.FCStd`/`.STEP`/`.IGES` dari Dropzone OmniForge. |
| 38 | **LibreCAD** — [LibreCAD/LibreCAD](https://github.com/LibreCAD/LibreCAD) | C++ / Qt | GPL-2.0 | `✅` / `✅` / `✅` / `❌` | Tier 4 | Manifest Launcher Tier 4 sebagai CAD 2D ringan untuk membuka/mengedit gambar teknis `.DXF`/`.DWG` (dukungan format sesuai versi rilis). |

### Pilar 6: Office Suite, Dokumen & Produktivitas (No. 39–43)

| No | Nama Proyek & Repo GitHub | Bahasa | Lisensi | Kompatibilitas (Win / Lin / Mac / And) | Tier | Cara Cloning & Integrasi ke Rust / Tauri v2 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 39 | **Univer** — [dream-num/univer](https://github.com/dream-num/univer) | TypeScript | Apache-2.0 *(Core only)* | `✅` / `✅` / `✅` / `⚠️` | Tier 2 | Instal **hanya paket inti `@univerjs/*` Apache-2.0** di `modules/univer-office` (hindari plugin Pro/Enterprise berlisensi khusus!). Sambungkan file I/O (`.xlsx`/`.docx`) lewat *OmniForge Bridge SDK*. *(Android: optimal di tablet).* |
| 40 | **WordCraft** — [storytold/wordcraft](https://github.com/storytold/wordcraft) | Rust (`egui`) | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `⚠️` | Tier 2 / Tier 4 | Tier 4 Portable Launcher untuk pengolah kata native `.docx`/`.odt`/`.md` ringan; opsi build WASM Fase 3. Patuhi ketentuan trademark `docs/brand/`. |
| 41 | **GridCraft** — [storytold/gridcraft](https://github.com/storytold/gridcraft) | Rust (`egui`) | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `⚠️` | Tier 2 / Tier 4 | Tier 4 Portable Launcher untuk spreadsheet `.xlsx` (500+ rumus & pivot); opsi build WASM Fase 3 sebagai pendamping ringan `Univer`. |
| 42 | **DeckCraft** — [storytold/deckcraft](https://github.com/storytold/deckcraft) | Rust (`egui`) | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `⚠️` | Tier 2 / Tier 4 | Tier 4 Portable Launcher untuk presentasi `.pptx` native; opsi build WASM Fase 3. |
| 43 | **ONLYOFFICE Desktop Editors** — [ONLYOFFICE/DesktopEditors](https://github.com/ONLYOFFICE/DesktopEditors) | C++ / JS | AGPL-3.0 | `✅` / `✅` / `✅` / `❌` | Tier 4 | Manifest Launcher Tier 4 (*mere aggregation* aman untuk semua opsi lisensi induk!) untuk kompatibilitas MS Office tertinggi; didampingi `LibreOffice` (MPL-2.0) di Grup C. |

### Pilar 7: Utilitas Harian, Kreatif, Transfer LAN, Sistem, Launcher & AI Lokal (No. 44–50)

| No | Nama Proyek & Repo GitHub | Bahasa | Lisensi | Kompatibilitas (Win / Lin / Mac / And) | Tier | Cara Cloning & Integrasi ke Rust / Tauri v2 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 44 | **Craft Launcher** — [storytold/craft-launcher](https://github.com/storytold/craft-launcher) | Rust | MIT OR Apache-2.0 | `✅` / `✅` / `✅` / `❌` | Tier 1 (Arsitektur) | **Blueprint utama untuk Tier 4 Portable App Launcher OmniForge!** Adaptasi pola `manifest JSON` + GitHub Releases API + verifikasi SHA-256 + ekstraksi terisolasi + auto-updater ke dalam `crates/omni-launcher`. |
| 45 | **Omni-Tools** — [iib0011/omni-tools](https://github.com/iib0011/omni-tools) | TS / React | MIT | `✅` / `✅` / `✅` / `✅` | Tier 2 | **Kandidat utama PoC Tier 2 Tahap D!** *Git Submodule* di `modules/omni-tools`, build Vite + kompresi Brotli + sinkronisasi variabel tema CSS & *OmniForge Bridge SDK* (`iframe` atau dynamic route). |
| 46 | **IT-Tools** — [CorentinTh/it-tools](https://github.com/CorentinTh/it-tools) | Vue / TS | GPL-3.0 | `✅` / `✅` / `✅` / `✅` | Tier 2 | Jalur **Opsi A (GPL-3.0):** *Git Submodule* di `modules/it-tools`, build statis terisolasi (berbeda framework dari React → bungkus via `iframe` + postMessage bridge). Jalur **Opsi B (MIT):** jangan bundel; bangun ulang utilitas prioritas secara MIT. |
| 47 | **Excalidraw** — [excalidraw/excalidraw](https://github.com/excalidraw/excalidraw) | TypeScript | MIT | `✅` / `✅` / `✅` / `✅` | Tier 2 | Instal paket `@excalidraw/excalidraw` atau *Git Submodule* di `modules/excalidraw` (lazy-load). Sambungkan Save/Open file `.excalidraw` lokal melalui Tauri Dialog & FS API dengan *scoped path*. |
| 48 | **LocalSend** — [localsend/localsend](https://github.com/localsend/localsend) | Rust + Flutter | Apache-2.0 | `✅` / `✅` / `✅` / `✅` | Tier 1 / Tier 5 | Implementasikan **LocalSend Protocol v2** secara native di `crates/omni-localsend` (multicast UDP discovery + HTTPS TLS lokal) untuk transfer file dua arah **Desktop ↔ Android** tanpa internet (+ Foreground Service di Android). |
| 49 | **Czkawka Core + Ripgrep + fd** — [qarmin/czkawka](https://github.com/qarmin/czkawka), [BurntSushi/ripgrep](https://github.com/BurntSushi/ripgrep), [sharkdp/fd](https://github.com/sharkdp/fd) | Rust | MIT / Apache-2.0 / Unlicense | `✅` / `✅` / `✅` / `⚠️` | Tier 1 | Tanam langsung crate `czkawka_core` + `ignore`/`grep-searcher` (`ripgrep` libs) + *walker* paralel ala `fd` di `crates/omni-sys` untuk pencari duplikat, gambar mirip, & pencarian super cepat. *(Android: terbatas pada folder SAF / MediaStore).* |
| 50 | **Vibe** — [thewh1teagle/vibe](https://github.com/thewh1teagle/vibe) | Rust + Tauri + Whisper | MIT | `✅` / `✅` / `✅` / `⚠️` | Tier 2 / Tier 4 | Karena sama-sama **Rust + Tauri + MIT**, sangat ideal diadaptasi menjadi modul *Transkripsi & Auto-Subtitle Offline* (`.SRT`/`.TXT`) dengan unduhan model Whisper *on-demand* (verifikasi SHA-256), atau dipasang via Tier 4 Launcher. |

> **Catatan Pilar 4 & 6:** `KDE/krita`, `obsproject/obs-studio`, `mifi/lossless-cut`, `LibreOffice`, dan `ollama/ollama` tetap termasuk aplikasi prioritas **Tier 4 / Tier 3** dan tercantum lengkap pada **Bagian 3** di bawah agar kurasi inti tepat 50 baris tanpa tumpang tindih.

---

## 3. Peta Katalog Ekspansi — Sisa Repositori dari Daftar 127 (Tier 4 & Opsional)

Seluruh **78 repositori tersisa** dari dokumen referensi 127 repo pengguna (ditambah `LibreOffice` dari PRD v2.0) dipetakan di bawah ini sebagai **katalog JSON manifest Tier 4 Portable App Launcher**, opsi Tier 3 sidecar, atau referensi Fase 2–4. Dengan demikian **127 / 127 repositori** terdokumentasi penuh dan tidak ada yang terlewat.

### Grup A — Sisa Ekosistem `storytold` ArtCraft Suite (14 Repo — Dual MIT OR Apache-2.0 + Trademark `docs/brand/`)

| ID | Proyek & Repo GitHub | Bahasa | Lisensi | Tier & Rencana Gelombang |
| :---: | :--- | :--- | :--- | :--- |
| A-01 | [storytold/craft-anything](https://github.com/storytold/craft-anything) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher / Codebase Sandbox (Wave 3) |
| A-02 | [storytold/artcraft](https://github.com/storytold/artcraft) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher — IDE Kreatif AI 2D/3D (Wave 3) |
| A-03 | [storytold/lightcraft](https://github.com/storytold/lightcraft) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher — RAW Photo Developer (Wave 3) |
| A-04 | [storytold/designcraft](https://github.com/storytold/designcraft) | Rust | MIT OR Apache-2.0 | Tier 2 (WASM opsional) / Tier 4 — Layout PDF/EPUB (Wave 3) |
| A-05 | [storytold/figcraft](https://github.com/storytold/figcraft) | Rust | MIT OR Apache-2.0 | Tier 2 (WASM opsional) / Tier 4 — UI/UX Prototyping (Wave 3) |
| A-06 | [storytold/anicraft](https://github.com/storytold/anicraft) | Rust | MIT OR Apache-2.0 | Tier 2 (WASM opsional) / Tier 4 — Animasi Vektor 2D (Wave 4) |
| A-07 | [storytold/filmcraft](https://github.com/storytold/filmcraft) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher — Video NLE (Wave 3) |
| A-08 | [storytold/effectcraft](https://github.com/storytold/effectcraft) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher — Motion Graphics/VFX (Wave 4) |
| A-09 | [storytold/texturecraft](https://github.com/storytold/texturecraft) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher — 3D Texture Painter (Wave 4) |
| A-10 | [storytold/materialcraft](https://github.com/storytold/materialcraft) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher — Procedural Material Nodes (Wave 4) |
| A-11 | [storytold/soundcraft](https://github.com/storytold/soundcraft) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher — DAW / Multi-Track Audio (Wave 3) |
| A-12 | [storytold/loopcraft](https://github.com/storytold/loopcraft) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher — Sequencer / Beat Maker (Wave 4) |
| A-13 | [storytold/boxcraft](https://github.com/storytold/boxcraft) | Rust | MIT OR Apache-2.0 | Tier 4 Launcher — VM Manager (Wave 4) |
| A-14 | [storytold/fontcraft](https://github.com/storytold/fontcraft) | Rust | MIT OR Apache-2.0 | Tier 1 (evaluasi) / Tier 4 — Pengelola Font (Wave 3) |

### Grup B — Multimedia, Video, Audio & Desain Lanjutan (18 Repo)

| ID | Proyek & Repo GitHub | Bahasa | Lisensi | Tier & Catatan Integrasi |
| :---: | :--- | :--- | :--- | :--- |
| B-01 | [KDE/krita](https://github.com/KDE/krita) | C++ / Qt | GPL-3.0 | **Tier 4 Launcher (Desktop Prioritas)** — Wave 2/3 |
| B-02 | [obsproject/obs-studio](https://github.com/obsproject/obs-studio) | C / C++ | GPL-2.0 | **Tier 4 Launcher (Desktop Prioritas)** — Wave 2/3 |
| B-03 | [mifi/lossless-cut](https://github.com/mifi/lossless-cut) | JS / FFmpeg | GPL-2.0 | **Tier 4 Launcher (Desktop)** — potong video tanpa re-encode |
| B-04 | [KDE/kdenlive](https://github.com/KDE/kdenlive) | C++ / Qt | GPL-3.0 | Tier 4 Launcher — Video NLE profesional |
| B-05 | [HandBrake/HandBrake](https://github.com/HandBrake/HandBrake) | C / C# | GPL-2.0 | Tier 4 Launcher — Transcoder & kompresor batch |
| B-06 | [CapSoftware/Cap](https://github.com/CapSoftware/Cap) | Rust + Tauri | AGPL-3.0 | Tier 4 Launcher (Opsi B: pisahkan; Opsi A: bisa adaptasi) |
| B-07 | [ShareX/ShareX](https://github.com/ShareX/ShareX) | C# | GPL-3.0 | Tier 4 Launcher (Windows-only) — Screenshot & anotasi |
| B-08 | [flameshot-org/flameshot](https://github.com/flameshot-org/flameshot) | C++ / Qt | GPL-3.0 | Tier 4 Launcher (Win/Lin/Mac) — Screenshot lintas OS |
| B-09 | [NickeManarin/ScreenToGif](https://github.com/NickeManarin/ScreenToGif) | C# | MS-PL | Tier 4 Launcher (Windows-only) — Perekam/editor GIF |
| B-10 | [audacity/audacity](https://github.com/audacity/audacity) | C++ | GPL-3.0 | Tier 4 Launcher — Editor audio multi-track |
| B-11 | [LMMS/lmms](https://github.com/LMMS/lmms) | C++ | GPL-2.0 | Tier 4 Launcher — Musik elektronik & synthesizer |
| B-12 | [noah-thing/opentempl](https://github.com/noah-thing/opentempl) | Web / Desktop | *Verifikasi sebelum clone* | Tier 2 opsional — Template poster/Canva-like *(cek SPDX repo)* |
| B-13 | [11cafe/jaaz](https://github.com/11cafe/jaaz) | TS / Python | *Verifikasi sebelum clone* | Tier 4 Launcher — Kanvas AI lokal *(cek SPDX repo)* |
| B-14 | [penpot/penpot](https://github.com/penpot/penpot) | Clojure / TS | MPL-2.0 | Tier 2 (web/self-hosted link) — bukan embed statis ringan |
| B-15 | [jgraph/drawio-desktop](https://github.com/jgraph/drawio-desktop) | JS / Electron | Apache-2.0 | Tier 4 Launcher / opsi embed `drawio` web statis ringan |
| B-16 | [danielgatis/rembg](https://github.com/danielgatis/rembg) | Python / ONNX | MIT | Tier 3 Sidecar CLI (Desktop) untuk batch hapus background |
| B-17 | [upscayl/upscayl](https://github.com/upscayl/upscayl) | TS / Vulkan | AGPL-3.0 | Tier 4 Launcher — AI Image Upscaler Vulkan |
| B-18 | [codeforreal1/compressO](https://github.com/codeforreal1/compressO) | Rust + Tauri | AGPL-3.0 | Tier 4 Launcher (Opsi B) / Referensi & Kode (Opsi A) |

### Grup C — Konverter, Downloader, 3D/CAD & Office Lanjutan (21 Repo + `LibreOffice`)

| ID | Proyek & Repo GitHub | Bahasa | Lisensi | Tier & Catatan Integrasi |
| :---: | :--- | :--- | :--- | :--- |
| C-01 | [C4illin/ConvertX](https://github.com/C4illin/ConvertX) | TS / Bun | AGPL-3.0 | Tier 3 Local Service / Opsional (bukan inti mobile) |
| C-02 | [Stirling-Tools/Stirling-PDF](https://github.com/Stirling-Tools/Stirling-PDF) | Java / Web | Open-Core (MIT Core + Komersial) | Tier 3 Local Service opsional (diganti `lopdf`/`pdfcraft` di built-in) |
| C-03 | [ArtifexSoftware/pdf2docx](https://github.com/ArtifexSoftware/pdf2docx) | Python | GPL-3.0 | Tier 3 Sidecar CLI (Desktop) — PDF ke `.docx` |
| C-04 | [pdfarranger/pdfarranger](https://github.com/pdfarranger/pdfarranger) | Python / GTK | GPL-3.0 | Tier 4 Launcher — Pengatur halaman PDF visual |
| C-05 | [allgood/OpenNoteScanner](https://github.com/allgood/OpenNoteScanner) | Java / OpenCV | GPL-3.0 | Tier 5 Referensi Android (prioritaskan `OSS-DocumentScanner` MIT) |
| C-06 | [dynobo/normcap](https://github.com/dynobo/normcap) | Python | GPL-3.0 | Tier 4 Launcher — Screen-to-text OCR instan Desktop |
| C-07 | [amir1376/ab-download-manager](https://github.com/amir1376/ab-download-manager) | Kotlin | Apache-2.0 | Tier 4 Launcher — Download manager modern lintas OS |
| C-08 | [imputnet/cobalt](https://github.com/imputnet/cobalt) | JS / Web | AGPL-3.0 | Tier 3 Local Service / Referensi UX downloader bersih |
| C-09 | [spotDL/spotify-downloader](https://github.com/spotDL/spotify-downloader) | Python | MIT | Tier 3 Sidecar CLI (Desktop) + disclaimer hak cipta |
| C-10 | [mikf/gallery-dl](https://github.com/mikf/gallery-dl) | Python | GPL-2.0 | Tier 3 Sidecar CLI (Desktop) — unduh galeri gambar batch |
| C-11 | [qbittorrent/qBittorrent](https://github.com/qbittorrent/qBittorrent) | C++ | GPL-2.0 | Tier 4 Launcher — Klien BitTorrent bersih tanpa iklan |
| C-12 | [dumblob/benchup-editor](https://github.com/dumblob/benchup-editor) | Rust + WASM / WebGPU | *Verifikasi sebelum clone* | Tier 2 WASM opsional — *cek file LICENSE resmi sebelum embed* |
| C-13 | [openscad/openscad](https://github.com/openscad/openscad) | C++ | GPL-2.0 | Tier 4 Launcher — CAD parametrik berbasis skrip (3D print) |
| C-14 | [JannisX11/blockbench](https://github.com/JannisX11/blockbench) | JS / Web | GPL-3.0 | Tier 4 Launcher (atau Tier 2 di Opsi A) — Low-poly 3D |
| C-15 | [toeverything/AFFiNE](https://github.com/toeverything/AFFiNE) | TS / Rust | MIT | Tier 4 Launcher — Ruang kerja Notion + Miro *local-first* |
| C-16 | [AppFlowy-IO/AppFlowy](https://github.com/AppFlowy-IO/AppFlowy) | Rust + Flutter | AGPL-3.0 | Tier 4 Launcher (Desktop) & Companion APK (Android) |
| C-17 | [siyuan-note/siyuan](https://github.com/siyuan-note/siyuan) | Go / TS | AGPL-3.0 | Tier 4 Launcher (Desktop) & Companion APK (Android) |
| C-18 | [sumatrapdfreader/sumatrapdf](https://github.com/sumatrapdfreader/sumatrapdf) | C++ | GPL-3.0 | Tier 4 Launcher (Windows-only) — Pembaca PDF/e-book kilat |
| C-19 | [kovidgoyal/calibre](https://github.com/kovidgoyal/calibre) | Python | GPL-3.0 | Tier 4 Launcher — Manajer perpustakaan & konverter e-book |
| C-20 | [ankitects/anki](https://github.com/ankitects/anki) | Rust + Python | AGPL-3.0 | Tier 4 Launcher — Flashcard *spaced repetition* |
| C-21 | [zotero/zotero](https://github.com/zotero/zotero) | JS / TS | AGPL-3.0 | Tier 4 Launcher — Referensi jurnal & sitasi riset |
| C-22 | **LibreOffice** *(Bonus PRD)* — [LibreOffice/core](https://github.com/LibreOffice/core) | C++ | MPL-2.0 | **Tier 4 Launcher (Desktop Prioritas)** — Paket Office penuh |

### Grup D — Utilitas Sistem, Keamanan, Cloud, AI & Developer Tools (25 Repo)

| ID | Proyek & Repo GitHub | Bahasa | Lisensi | Tier & Catatan Integrasi |
| :---: | :--- | :--- | :--- | :--- |
| D-01 | [DevToys-app/DevToys](https://github.com/DevToys-app/DevToys) | C# | MIT | Tier 1 (inspirasi Smart Clipboard) / Tier 4 Launcher |
| D-02 | [microsoft/PowerToys](https://github.com/microsoft/PowerToys) | C# / C++ | MIT | Tier 4 Launcher (Windows-only) — Utilitas sistem |
| D-03 | [spacedriveapp/spacedrive](https://github.com/spacedriveapp/spacedrive) | Rust + TS | AGPL-3.0 | Tier 4 Launcher — Indeks file lintas drive & cloud |
| D-04 | [sxyazi/yazi](https://github.com/sxyazi/yazi) | Rust | MIT | Tier 3 Sidecar CLI / Tier 4 — Terminal file manager |
| D-05 | [QL-Win/QuickLook](https://github.com/QL-Win/QuickLook) | C# | GPL-3.0 | Tier 4 Launcher (Windows-only) — Pratinjau tombol Spasi |
| D-06 | [peazip/PeaZip](https://github.com/peazip/PeaZip) | Pascal / C | LGPL-3.0 | Tier 4 Launcher — Pengganti WinRAR 200+ arsip |
| D-07 | [espanso/espanso](https://github.com/espanso/espanso) | Rust | GPL-3.0 | Tier 4 Launcher — Text expander lintas OS |
| D-08 | [hluk/CopyQ](https://github.com/hluk/CopyQ) | C++ / Qt | GPL-3.0 | Tier 4 Launcher — Riwayat clipboard lanjutan |
| D-09 | [Klocman/Bulk-Crap-Uninstaller](https://github.com/Klocman/Bulk-Crap-Uninstaller) | C# | Apache-2.0 | Tier 4 Launcher (Windows-only) — Uninstaller bersih |
| D-10 | [Flow-Launcher/Flow.Launcher](https://github.com/Flow-Launcher/Flow.Launcher) | C# | MIT | Tier 4 Launcher (Windows-only) — Peluncur ala Spotlight |
| D-11 | [syncthing/syncthing](https://github.com/syncthing/syncthing) | Go | MPL-2.0 | Tier 3 Sidecar / Tier 4 — Sinkronisasi folder P2P |
| D-12 | [rustdesk/rustdesk](https://github.com/rustdesk/rustdesk) | Rust | AGPL-3.0 | Tier 4 Launcher — Remote desktop lintas OS |
| D-13 | [bitwarden/clients](https://github.com/bitwarden/clients) | TS / Rust | GPL-3.0 | Tier 4 Launcher — Password manager E2EE |
| D-14 | [keepassxreboot/keepassxc](https://github.com/keepassxreboot/keepassxc) | C++ / Qt | GPL-3.0 | Tier 4 Launcher — Brankas password 100% offline |
| D-15 | [cryptomator/cryptomator](https://github.com/cryptomator/cryptomator) | Java | GPL-3.0 | Tier 4 Launcher — Enkripsi cloud storage transparan |
| D-16 | [pbatard/rufus](https://github.com/pbatard/rufus) | C | GPL-3.0 | Tier 4 Launcher (Windows-only) — Pembuat USB bootable |
| D-17 | [ventoy/Ventoy](https://github.com/ventoy/Ventoy) | C | GPL-3.0 | Tier 4 Launcher — Multi-boot USB ISO |
| D-18 | [rclone/rclone](https://github.com/rclone/rclone) | Go | MIT | Tier 3 Sidecar CLI — Integrasi 70+ cloud storage |
| D-19 | [marticliment/UniGetUI](https://github.com/marticliment/UniGetUI) | C# | MIT | Tier 4 Launcher (Windows-only) — Penyatu package manager |
| D-20 | [ollama/ollama](https://github.com/ollama/ollama) | Go / C++ | MIT | **Tier 3 Sidecar Engine (Desktop Prioritas)** — Backend LLM lokal |
| D-21 | [janhq/jan](https://github.com/janhq/jan) | TS / C++ | AGPL-3.0 | Tier 4 Launcher — Antarmuka chat AI offline |
| D-22 | [videolan/vlc](https://github.com/videolan/vlc) | C / C++ | GPL-2.0 | Tier 4 Launcher — Pemutar media universal |
| D-23 | [mpv-player/mpv](https://github.com/mpv-player/mpv) | C | GPL / LGPL | Tier 3 / Tier 4 — Pemutar video 4K super ringan |
| D-24 | [zed-industries/zed](https://github.com/zed-industries/zed) | Rust | GPL-3.0 | Tier 4 Launcher — Code editor Rust berakselerasi GPU |
| D-25 | [usebruno/bruno](https://github.com/usebruno/bruno) | JS / TS | MIT | Tier 4 Launcher — Klien API offline ramah Git |

> **Rekapitulasi Cakupan:** 49 proyek dari daftar 127 ada di 50 baris Kurasi Inti (+ 3 bonus crate PRD: `lopdf`, `imageproc`, `reqwest`) + 14 (`Grup A`) + 18 (`Grup B`) + 21 (`Grup C` + bonus `LibreOffice`) + 25 (`Grup D`) = **127 / 127 repositori terpetakan penuh**.

---

## 4. Matriks Keputusan Lisensi Induk (Opsi A GPL/AGPL vs Opsi B MIT/Apache-2.0)

Tabel ini membantu Anda mengunci keputusan lisensi repositori induk OmniForge sebelum masuk **Tahap C & Tahap D**:

| Aspek / Kelompok Proyek | Opsi A: Induk **GPL-3.0 / AGPL-3.0** | Opsi B: Induk **MIT / Apache-2.0** |
| :--- | :--- | :--- |
| **Crate Tier 1 Permisif** (`typst`, `lopdf`, `oxipng`, `imageproc`, `ocrs`, `reqwest`, `LocalSend`, `czkawka`, `ripgrep`, `fd`) | `✅` Kompatibel penuh (cantumkan atribusi) | `✅` Kompatibel penuh (cantumkan atribusi) |
| **Ekosistem `storytold/*` (22 repo), `Graphite`, `Univer` Core, `omni-tools`, `Excalidraw`, `OpenDesign`, `bg-remove`, `Squoosh`, `OpenCut`, `sketchcraft`, `vibe`, `RustKam`, `Filee`** | `✅` Kompatibel penuh *(rebrand bila embed kode `storytold`)* | `✅` **Kompatibel penuh** *(mayoritas proyek unggulan sudah MIT / Apache-2.0!)* |
| **Repo Strong Copyleft** (`MossDL`, `forma`, `it-tools`, `VERT`, `chili3d`, `ConvertX`, `compressO`, `cobalt`, `Cap`) | `✅` Boleh di-embed/adaptasi langsung (ikuti AGPL bila menyentuh AGPL) | `⚠️` **Wajib diisolasi** sebagai proses CLI sidecar (Tier 3) atau aplikasi Launcher terpisah (Tier 4); jangan link ke biner inti |
| **Semua Aplikasi Tier 4 Portable Launcher** (`Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`, `ONLYOFFICE`, `Krita`, `OBS`, dll.) | `✅` Aman (*mere aggregation*, proses terpisah) | `✅` Aman (*mere aggregation*, proses terpisah) |
| **Kewajiban Berbagi Source Code** | Modifikasi OmniForge wajib dibuka di bawah GPL/AGPL-3.0 | Fleksibel (tetap *open-source* atau boleh memiliki modul/ekstensi komersial opsional) |

**Rekomendasi Praktis:** Karena hampir seluruh pilar inti terbaik (`storytold/*`, `omni-tools`, `Excalidraw`, `Graphite`, `Univer` core, `OpenDesign`, `bg-remove`, `Squoosh`, `OpenCut`, `sketchcraft`, `vibe`, `LocalSend`, `czkawka`, `oxipng`, `lopdf`, `typst`, `ocrs`, `ripgrep`, `fd`) sudah berlisensi **MIT atau Apache-2.0**, **Opsi B (MIT OR Apache-2.0)** sangat layak dan bersih—selama repo copyleft kuat seperti `MossDL`, `forma`, `it-tools`, `VERT`, dan `chili3d` ditempatkan rapi di Tier 3/4. Sebaliknya, bila Anda ingin menanam `VERT`, `it-tools`, `chili3d`, atau kode `MossDL` langsung di dalam build terpadu tanpa isolasi ketat, pilih **Opsi A (AGPL-3.0 / GPL-3.0)**.

---

## 5. Peta Gelombang Cloning & Integrasi (Jembatan ke Tahap C & D)

| Gelombang | Target Tahap | Modul & Repo yang Diintegrasikan | Target Ukuran & Tujuan |
| :---: | :--- | :--- | :--- |
| **Gelombang 0 (PoC)** | **Tahap D (MVP Awal)** | - **Tier 1 (Native Rust):** `shssoichiro/oxipng` + `J-F-Liu/lopdf` (kompres PNG + merge/split PDF)<br>- **Tier 2 (Cloned Web Submodule):** `iib0011/omni-tools` (MIT, bersih secara lisensi)<br>- **Tier 4 Blueprint:** pola manifest JSON + SHA-256 ala `storytold/craft-launcher` | Desktop `< 18 MB`, Android `< 25 MB`. Membuktikan alur Rust IPC, Git Submodule, & *OmniForge Bridge SDK*. |
| **Gelombang 1** | Fase 1 (Bulan 1–2) | `seanmonstar/reqwest` (multi-stream downloader), `yt-dlp` & `ffmpeg` sidecar Desktop, `excalidraw/excalidraw`, `czkawka_core`, `ripgrep`/`fd`. | 35+ alat fungsional siap pakai harian & Alpha lintas platform. |
| **Gelombang 2** | Fase 2 (Bulan 3–4) | Android TapScanner (`imageproc` + `ocrs` + ref `OSS-DocumentScanner`/`makeacopy`), `LocalSend` Desktop ↔ Android, `addyosmani/bg-remove`, **Tier 4 Launcher MVP** (`photocraft`, `pdfcraft`, `Blender`, `FreeCAD`, `LibreOffice`/`ONLYOFFICE`). | Memenuhi peran ganda penuh (Super-App + Launcher) & keunggulan mobile Android. |
| **Gelombang 3** | Fase 3 (Bulan 5–6) | `Graphite` WASM, `Univer` core, `typst`, `storytold/cadcraft`/`wordcraft`/`gridcraft`/`deckcraft`, `jasonsutter87/sketchcraft`, `OpenCut`, serta perluasan Launcher (`LibreCAD`, `Krita`, `OBS Studio`, `Filee`). | Ekspansi penuh kreatif, 3D/CAD, & Office suite. |
| **Gelombang 4** | Fase 4 (Bulan 7–8) | `thewh1teagle/vibe` (Whisper), `ollama/ollama` (LLM lokal), `chili3d`/`forma` (sesuai lisensi induk), Plugin SDK WASM, & ekspansi penuh katalog **127 repo Tier 4**. | Ekosistem v1.0 publik lengkap + Full Offline Pack. |

---

*Dokumen 1B — Katalog & Audit Repositori GitHub OmniForge (Project Stephenson 218)*
