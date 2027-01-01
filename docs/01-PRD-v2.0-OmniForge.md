# PRODUCT REQUIREMENTS DOCUMENT (PRD) — DOKUMEN 1

# OmniForge (Project Stephenson 218)

**All-in-One Open-Source Super-App & Unified Portable Launcher Lintas Platform (Desktop & Android) Berbasis Rust + Tauri v2**

---

| Atribut | Spesifikasi |
| :--- | :--- |
| **Nama Kode Produk** | OmniForge (Project Stephenson 218) — Working Title |
| **Versi Dokumen** | 2.0 (Master PRD — Upgraded: Desktop + Android & 5-Tier Hybrid Architecture) |
| **Tanggal Pembuatan** | 31 Desember 2026 |
| **Fondasi Teknologi** | Rust + Tauri v2 (Desktop & Mobile Android) + Web/WASM Micro-Frontend + Sidecar Manager + Unified Portable Launcher |
| **Target Platform** | Windows 10/11 (x64/ARM64), macOS (Apple Silicon/Intel), Linux (AppImage/deb/Flatpak), Android 10+ / API 29+ (`arm64-v8a`/`armeabi-v7a`, APK/AAB) |
| **Target Ukuran Installer Inti** | Desktop: **< 18 MB** (batas keras `< 20 MB`); Android Base APK: **< 25 MB** (`arm64-v8a`) — modul berat *on-demand*, Portable Launcher `0 MB` di installer awal |
| **Strategi Pengembangan** | Kurasi, Cloning (Git Submodules), Modifikasi, Pembungkusan (*Wrapping*), & Portable Launcher Management proyek Open-Source GitHub |
| **Status Dokumen** | Siap Ditinjau — Tahap A (Dokumen 1 dari Seri Proyek) |

> **Ringkasan Visi Produk**
>
> OmniForge dirancang sebagai satu aplikasi tunggal (*local-first*, *privacy-first*, gratis, dan bebas iklan) yang menjalankan **dua peran terpadu**: (1) sebagai **Built-in Super-App Workspace** untuk alat harian, konverter universal, downloader & accelerator ala IDM, Smart Document Scanner (ala TapScanner), editor grafis/multimedia (`Graphite`), 3D/CAD ringan, dan Office suite di **Desktop maupun Android**; serta (2) sebagai **Unified Open-Source Portable Launcher & Hub** khusus **Desktop** untuk mengunduh, memperbarui, dan meluncurkan aplikasi kelas berat (`Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`/`ONLYOFFICE`, `Krita`, `OBS Studio`) secara portabel dari satu antarmuka yang seragam.

### Ringkasan Perubahan dari PRD v1.0 ke v2.0

| Aspek | PRD v1.0 | PRD v2.0 (Dokumen Ini) |
| :--- | :--- | :--- |
| **Cakupan Platform** | Desktop saja (Windows, macOS, Linux) | **Desktop + Android** (Android 10+ / API 29+, APK/AAB) |
| **Peran Produk** | Built-in Super-App saja | **Peran Ganda:** Built-in Super-App + **Unified Portable App Launcher** (Desktop) |
| **Arsitektur Modular** | 4-Tier (Native, Web/WASM, Sidecar, Plugin) | **5-Tier Hybrid Modular** (penambahan **Tier 4 Portable App Launcher** & **Tier 5 Platform-Specific Capabilities**) |
| **Cakupan Pilar Fitur** | Downloader, Konverter/PDF, Utilitas, Kreatif/Sandbox, Transfer/Catatan, Sistem, AI Lokal | **7 Pilar Diperluas:** ditambah **Smart Document Scanner (TapScanner)**, **IDM-Style Accelerator**, **Graphite.rs**, **3D/CAD (Fornjot/Truck/Chili3D + Blender/FreeCAD/LibreCAD)**, & **Office Suite (Univer/Typst + LibreOffice/ONLYOFFICE)** |
| **Integrasi Android** | Tidak dibahas | **Kamera TapScanner (CameraX)**, **Share Sheet Intent Receiver**, **Scoped Storage/SAF**, **Foreground Service**, serta analisis jujur batasan **W^X / SELinux** |
| **Kebutuhan Fungsional** | 8 FR (`FR-01` s/d `FR-08`) | **12 FR (`FR-01` s/d `FR-12`)** |
| **Peta Jalan** | 3 Fase (6 Bulan) | **4 Fase (8 Bulan)** termasuk Android MVP, Portable Launcher, 3D/CAD, & Office Suite |

---

## Daftar Isi

1. [Ringkasan Eksekutif](#1-ringkasan-eksekutif)
2. [Tujuan Produk dan Metrik Keberhasilan (KPI)](#2-tujuan-produk-dan-metrik-keberhasilan-kpi)
3. [Target Pengguna dan Persona](#3-target-pengguna-dan-persona)
4. [Katalog 7 Pilar Fitur & Ekosistem Open-Source GitHub (Diperluas)](#4-katalog-7-pilar-fitur--ekosistem-open-source-github-diperluas)
5. [Arsitektur Teknis — 5-Tier Hybrid Modular Architecture (Desktop & Android)](#5-arsitektur-teknis--5-tier-hybrid-modular-architecture-desktop--android)
6. [Spesifikasi Kebutuhan Fungsional (FR-01 s/d FR-12)](#6-spesifikasi-kebutuhan-fungsional-fr-01-sd-fr-12)
7. [Kebutuhan Non-Fungsional (NFR)](#7-kebutuhan-non-fungsional-nfr)
8. [Strategi Kepatuhan Lisensi Open-Source & Kebijakan Distribusi](#8-strategi-kepatuhan-lisensi-open-source--kebijakan-distribusi)
9. [Peta Jalan Pengembangan Bertahap (Roadmap v2.0 — 4 Fase)](#9-peta-jalan-pengembangan-bertahap-roadmap-v20--4-fase)
10. [Analisis Risiko dan Strategi Mitigasi](#10-analisis-risiko-dan-strategi-mitigasi)
11. [Rencana Seri Dokumen Proyek (Alur A → B → C → D)](#11-rencana-seri-dokumen-proyek-alur-a--b--c--d)

---

## 1. Ringkasan Eksekutif

### 1.1 Latar Belakang Masalah

Pengguna perangkat modern—baik di komputer Desktop maupun ponsel Android—menghadapi lima permasalahan struktural yang berulang setiap hari:

1. **Fragmentasi Aplikasi (*App Fatigue*):** Untuk mengunduh video, menggabungkan PDF, memindai dokumen kertas, mengompresi gambar, mengedit grafis vektor, mentransfer file antar perangkat, dan mencari file duplikat, pengguna terpaksa memasang 10 hingga 25 aplikasi terpisah dengan antarmuka yang tidak seragam.
2. **Pembengkakan Penyimpanan & RAM (Era Electron):** Banyak aplikasi desktop modern membundel browser Chromium secara penuh. Satu aplikasi utilitas sederhana dapat memakan ruang 150–300 MB dan ratusan megabyte RAM. Menggabungkan belasan aplikasi berbasis Electron membuat perangkat berspesifikasi menengah atau rendah cepat melambat.
3. **Risiko Privasi & Paywall pada Alat Web:** Situs konverter PDF, downloader video, atau penghapus latar belakang online sering dibanjiri iklan agresif, pembatasan kuota/ukuran file (*paywall*), serta risiko kebocoran data karena dokumen pribadi diunggah ke server pihak ketiga.
4. **Kesenjangan Ekosistem Desktop vs Android:** Banyak aplikasi mobile gratis (seperti pemindai dokumen ala TapScanner/CamScanner) menyisipkan watermark, membatasi jumlah ekspor PDF, atau dipenuhi iklan; sementara alur kerja berbagi tautan dari ponsel ke downloader maupun pengiriman hasil scan ke laptop sering terputus dan merepotkan.
5. **Rumitnya Pengelolaan Aplikasi Open-Source Kelas Berat:** Aplikasi kreatif dan teknik luar biasa seperti `Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`, `Krita`, dan `OBS Studio` tersebar di situs rilis yang berbeda-beda, memerlukan pembaruan manual, dan tidak memiliki pusat peluncuran (*unified hub*) atau pertukaran file terintegrasi dengan utilitas harian.

### 1.2 Solusi yang Ditawarkan — Peran Ganda OmniForge

OmniForge menyelesaikan kelima masalah tersebut dalam satu ekosistem berbasis **Rust + Tauri v2** dengan pendekatan **Kurasi, Cloning, Modifikasi, Unifikasi, dan Orkestrasi** melalui dua peran utama:

1. **Sebagai Built-in Super-App Workspace (Desktop & Android):**
   - Menjalankan langsung alat harian, konverter 250+ format, PDF suite, media downloader + multi-stream accelerator, Smart Document Scanner (kamera langsung di Android), editor grafis/multimedia (`Graphite` WASM, `oxipng`), viewer/CAD ringan (`Chili3D`, `Fornjot`, `Truck`), Office suite ringan (`Univer`, `Typst`), papan tulis (`Excalidraw`), transfer LAN (`LocalSend`), dan pembersih file (`czkawka`) di dalam satu *Unified Shell*.
   - Seluruh pemrosesan file berlangsung secara lokal (*local-first* / *offline-first*), kecuali fitur yang memang membutuhkan koneksi jaringan (downloader, pembaruan sidecar/launcher, dan transfer LAN).
2. **Sebagai Unified Open-Source Portable Launcher & Hub (Khusus Desktop):**
   - Bertindak sebagai *App Store Open-Source & Portable Launcher* terpadu untuk aplikasi kelas berat (`Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`/`ONLYOFFICE`, `Krita`, `OBS Studio`).
   - Pengguna dapat mengunduh rilis resmi/portable dari GitHub atau sumber upstream tepercaya dalam 1 klik, memverifikasi integritas **SHA-256**, mengelola pembaruan tanpa mengotori sistem operasi/registry host, meluncurkannya dari satu dashboard, serta langsung meneruskan file (*file hand-off / Open With*) dari modul Super-App ke aplikasi berat tersebut.

---

## 2. Tujuan Produk dan Metrik Keberhasilan (KPI)

Keberhasilan OmniForge diukur secara terpisah namun selaras antara platform **Desktop** dan **Android**:

| Kategori Metrik | Target Desktop | Target Android | Keterangan / Metode Pengukuran |
| :--- | :--- | :--- | :--- |
| **Ukuran Installer Inti** | **< 18 MB** (batas keras `< 20 MB`) | **< 25 MB** (Base APK `arm64-v8a`) | Paket Tauri v2 + modul inti Rust/WASM terkompresi tanpa membundel biner Tier 3 atau aplikasi Tier 4 di awal. |
| **Konsumsi RAM (Idle)** | **< 90 MB** | **< 120 MB** | Penggunaan memori saat dashboard utama terbuka tanpa proses konversi, pemindaian, atau unduhan aktif. |
| **Waktu *Cold Start*** | **< 1,5 detik** (SSD standar) | **< 2,0 detik** (perangkat kelas menengah) | Waktu dari peluncuran aplikasi hingga UI utama siap menerima input. |
| **Cakupan Mini-Apps & Launcher** | Fase 1: `35+` alat built-in; Fase 2: `100+` alat + Launcher MVP; Fase 3–4: `150+` alat + Full Launcher | Fase 1: Shell & utilitas inti; Fase 2: TapScanner + Share-Sheet Downloader + LocalSend; Fase 3–4: Web/WASM pilihan | Jumlah modul fungsional yang stabil dan dapat digunakan langsung dari satu antarmuka. |
| **Privasi & Telemetri** | **0 Byte Data Keluar** | **0 Byte Data Keluar** | Tidak ada pengiriman file pengguna atau pelacakan analitik ke server eksternal secara bawaan. |
| **Kecepatan Sinkronisasi Upstream** | **< 10 menit** | **< 10 menit** | Waktu pengembang menarik pembaruan repo GitHub sumber melalui alur *Git Submodules staging branch*. |
| **Keandalan Portable Launcher** | **100% SHA-256 Verified** | *N/A (Degradasi elegan ke LocalSend hand-off)* | Seluruh paket Tier 4 diekstrak secara terisolasi di direktori OmniForge tanpa memodifikasi registry/sistem global. |
| **Kualitas Scan Dokumen (Android)** | Impor gambar / webcam | Auto edge-detection + perspective warp **< 1,5 detik/halaman** | Pengujian pada foto dokumen A4 dengan kontras standar di perangkat kelas menengah. |

---

## 3. Target Pengguna dan Persona

OmniForge dirancang untuk lima segmen pengguna utama dengan skenario kerja lintas **Desktop ↔ Android**:

1. **Pelajar, Mahasiswa, dan Peneliti**
   - *Kebutuhan:* Memindai catatan papan tulis atau halaman buku dengan kamera Android (bebas watermark & kuota harian), mengubah foto menjadi PDF rapi ber-OCR, mengirimnya ke laptop via `LocalSend`, lalu menggabungkan PDF atau menyusun laporan dengan `Typst` / `Markdown`.
   - *Alur Lintas Perangkat:* Android TapScanner → `LocalSend` LAN → Desktop PDF Suite & `Typst`.

2. **Kreator Konten, Desainer Grafis, dan Animator 3D**
   - *Kebutuhan:* Mengunduh referensi video/audio bebas iklan, memotong klip cepat, mengompresi aset PNG/JPEG/WebP secara massal (`oxipng`), menghapus latar belakang gambar secara lokal (ONNX RMBG), mengedit grafis vektor/raster (`Graphite`), serta mengelola instalasi portabel `Blender`, `Krita`, dan `OBS Studio`.
   - *Alur Lintas Perangkat:* Android Share Sheet menyimpan tautan referensi → sinkronisasi/kirim ke Desktop Downloader → olah di `Graphite` / `Blender`.

3. **Insinyur, Arsitek, dan Maker 3D/CAD**
   - *Kebutuhan:* Melihat, menginspeksi, atau membuat sketsa CAD/3D parametrik ringan secara cepat di Desktop maupun tablet Android (`Chili3D`, `Fornjot`, `Truck`, viewer 3D Rust), lalu membuka proyek penuh di `FreeCAD` atau `LibreCAD` lewat Desktop Portable Launcher.
   - *Alur Lintas Perangkat:* Tablet Android `Chili3D` (review cepat) → Desktop Launcher `FreeCAD` / `LibreCAD` (editing presisi).

4. **Pekerja Kantoran dan UMKM**
   - *Kebutuhan:* Mengelola spreadsheet/dokumen/presentasi offline (`Univer` atau Launcher `LibreOffice`/`ONLYOFFICE`), memindai struk dan kuitansi dengan HP Android, mengubah nama file faktur secara massal (*Bulk Renamer*), membuat kode QR, serta bertukar dokumen antar HP dan PC tanpa internet.
   - *Alur Lintas Perangkat:* Android TapScanner kuitansi → `LocalSend` → Desktop `Univer` / `LibreOffice`.

5. **Developer dan Power User**
   - *Kebutuhan:* Pemformatan JSON/YAML/SQL, encoder/decoder Base64/JWT, Regex tester (`omni-tools`, `it-tools`), deteksi clipboard otomatis ala `DevToys`, pencarian kode/file super cepat (`ripgrep`/`fd`), pembersih duplikat (`czkawka`), dan download manager multi-koneksi berkecepatan tinggi ala IDM.
   - *Alur Lintas Perangkat:* Desktop sebagai command center utama dengan dukungan ekstensi/plugin WASM dan CLI sidecar.

---

## 4. Katalog 7 Pilar Fitur & Ekosistem Open-Source GitHub (Diperluas)

Seluruh fitur OmniForge dikelompokkan ke dalam **7 Pilar Aplikasi Utama**. Tabel berikut memetakan proyek rujukan awal, kategori lisensi, tier integrasi, dan target platform.

> **Catatan:** Kurasi teknis mendalam sebanyak **30–50 repositori GitHub** (beserta URL resmi, bahasa pemrograman, status pemeliharaan, detail lisensi, dan instruksi cloning/integrasi per repo) akan didokumentasikan secara terpisah pada **Tahap B** (`docs/02-github-repo-catalog.md`).

| Pilar | Proyek / Repo GitHub Rujukan | Kategori Lisensi | Tier Integrasi | Platform Target | Fungsi Utama dalam OmniForge |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Universal File Converter & PDF Suite** | `VERT-sh/VERT` | AGPL-3.0 | Tier 2 (WASM / Isolasi) | Desktop & Android (batas RAM) | Konverter file lokal berbasis WebAssembly untuk 250+ format gambar, audio, dokumen, dan video tanpa cloud. |
| **1. Converter & PDF** | `Stirling-Tools/Stirling-PDF` (Modul/Konsep) | MIT / Dual* | Tier 1 & 2 (Port/Adapt) | Desktop & Android | Suite manipulasi PDF lengkap: gabung, pisah, putar, kompres, tanda tangan, watermark, dan PDF ke gambar. |
| **1. Converter & PDF** | `typst/typst` & `lopdf` | Apache-2.0 / MIT | Tier 1 (Rust Crate) | Desktop & Android | Mesin pembuatan dokumen PDF modern super cepat dari Rust serta pembaca/penulis struktur PDF. |
| **1. Converter & PDF** | `FFmpeg` & `jgm/pandoc` | LGPL/GPL (`FFmpeg`), GPL-2.0+ (`pandoc`) | Tier 3 (Sidecar CLI) | Desktop (Android: NDK `.so` / alternatif Rust) | Pemrosesan video/audio tingkat lanjut dan konversi dokumen universal (DOCX, EPUB, LaTeX, MD, PDF). |
| **2. Media Downloader & IDM Accelerator** | `yt-dlp/yt-dlp` | Unlicense | Tier 3 (Sidecar CLI) | Desktop (Android: alternatif terpisah) | Mesin pengunduh video/audio dari 1.000+ situs beserta playlist, subtitle, thumbnail, dan metadata. |
| **2. Downloader & IDM** | `NickvisionApps/Parabolic` & `imputnet/cobalt` (Pola UX) | MIT | Referensi UI / Adaptasi | Desktop & Android | Inspirasi UX antrean unduhan paralel, pemilih format MP4/MP3/FLAC/OPUS, dan manajemen riwayat. |
| **2. Downloader & IDM** | `aria2/aria2` & Pola `AB Download Manager` / `Gopeed` | GPL-2.0 / GPL-3.0 / Apache-2.0 | Tier 3 (Sidecar) / Referensi UX | Desktop | Pengunduhan multi-koneksi berkecepatan tinggi, manajemen segmen, pause/resume, dan penjadwalan. |
| **2. Downloader & IDM** | Mesin Multi-Stream Native Rust (`reqwest` + HTTP Range) | MIT / Apache-2.0 | Tier 1 (Rust Crate) | Desktop & Android | *Download accelerator* native lintas platform dengan *chunking*, *resume*, *retry*, dan *Share Sheet* receiver Android. |
| **3. Smart Document Scanner** | Plugin Kamera Tauri v2 (`CameraX` Kotlin) | Apache-2.0 | Tier 5 (Platform Capability) | Android (Desktop: webcam / impor) | Pengambilan foto dokumen beresolusi tinggi dengan panduan bingkai, *flash*, dan mode *batch scan*. |
| **3. Smart Document Scanner** | `imageproc` (Rust) / OpenCV WASM | MIT / Apache-2.0 | Tier 1 / Tier 2 | Desktop & Android | Deteksi tepi kertas otomatis (*auto-crop*), pelurusan perspektif (*perspective correction*), dan filter tajam (B&W, Magic Color, Grayscale). |
| **3. Smart Document Scanner** | `robertknight/ocrs` | MIT / Apache-2.0 | Tier 1 / Tier 3 (Model) | Desktop & Android | Ekstraksi teks dari gambar hasil scan atau tangkapan layar (*OCR offline*) murni berbasis Rust. |
| **4. Editing, Desain & Multimedia** | `GraphiteEditor/Graphite` | Apache-2.0 | Tier 2 (Rust/WASM) | Desktop (Android: tablet/mode terbatas) | Editor grafis 2D modern (vektor, raster, dan *node-based workflow*) berjalan lokal via WASM. |
| **4. Editing & Multimedia** | `shssoichiro/oxipng` & `image-rs` | MIT / Apache-2.0 | Tier 1 (Rust Crate) | Desktop & Android | Kompresi gambar PNG/JPEG/WebP massal berkecepatan native tanpa penurunan kualitas visual signifikan. |
| **4. Editing & Multimedia** | ONNX RMBG (penghapus background) | MIT / Model-specific | Tier 3 (On-Demand) | Desktop (Android: opsional terbatas) | Penghapusan latar belakang gambar otomatis secara lokal menggunakan model AI ringan. |
| **4. Editing & Multimedia** | Pola `LosslessCut` / FFmpeg trimmer | GPL-2.0 / LGPL | Tier 2 / Tier 3 | Desktop | Pemotong video/audio cepat tanpa re-encoding berulang serta editor audio ringan. |
| **4. Editing & Multimedia** | `Krita` & `OBS Studio` | GPL-3.0 / GPL-2.0 | **Tier 4 (Portable Launcher)** | **Desktop saja** | Aplikasi ilustrasi digital profesional dan perekaman/streaming layar berfitur penuh. |
| **5. 3D Modeling & CAD / AutoCAD** | `Chili3D` (WASM CAD) | AGPL-3.0* | Tier 2 (WASM) | Desktop & Tablet Android (WebGL2) | Pemodelan 3D CAD berbasis browser/WASM yang dapat ditanam langsung di WebView. |
| **5. 3D & CAD** | `Fornjot` (Rust CAD) & `Truck` (Rust CAD Kernel) | 0BSD/Apache-2.0 (`Truck`) / Lihat verifikasi Tahap B | Tier 1 / Tier 2 | Desktop & Android (viewer terbatas) | Kernel dan eksperimen CAD parametrik murni berbasis Rust untuk inspeksi dan pemodelan ringan. |
| **5. 3D & CAD** | `Bevy` / `Fyrox` / `Rerun` (Viewer 3D Rust) | MIT / Apache-2.0 | Tier 1 / Tier 2 (WASM) | Desktop & Tablet Android | Penampil model 3D (glTF/OBJ/STL/STEP ringan) dan visualisasi scene berbasis Rust. |
| **5. 3D & CAD** | `Blender`, `FreeCAD`, `LibreCAD` | GPL-2.0+ / LGPL-2.0+ / GPL-2.0 | **Tier 4 (Portable Launcher)** | **Desktop saja** | Aplikasi 3D modeling/animasi dan CAD 2D/3D kelas industri yang dikelola secara portabel. |
| **6. Office Suite & Produktivitas** | `dream-num/univer` (Univer) | Apache-2.0 | Tier 2 (Clone Web) | Desktop & Android (tablet optimal) | Spreadsheet, dokumen, dan presentasi lokal yang dapat ditanam langsung ke dalam tab OmniForge. |
| **6. Office & Produktivitas** | Catatan Markdown Lokal (`pulldown-cmark`) & Ref. `AppFlowy` / `AFFiNE` | MIT / AGPL-3.0 | Tier 1 & 2 | Desktop & Android | Scratchpad catatan Markdown cepat dengan *live preview*, daftar tugas, dan penyimpanan berbasis file lokal. |
| **6. Office & Produktivitas** | `LibreOffice` / `ONLYOFFICE Desktop Editors` | MPL-2.0 / AGPL-3.0 | **Tier 4 (Portable Launcher)** | **Desktop saja** | Paket Office desktop lengkap untuk kompatibilitas dokumen kompleks (`.docx`, `.xlsx`, `.pptx`, `.odt`). |
| **7. Utilitas, Kreatif, Transfer, Sistem & AI** | `iib0011/omni-tools` & `CorentinTh/it-tools` | MIT / GPL-3.0 | Tier 2 (Clone Web / Port MIT) | Desktop & Android | Koleksi 100+ alat harian & developer (teks, CSV/JSON/XML, QR, warna, cron, hash, JWT, enkripsi). |
| **7. Utilitas & Kreatif** | Konsep `DevToys` Smart Clipboard | MIT | Tier 1 (Rust Native) | Desktop (Android: paste prompt manual) | Deteksi isi clipboard otomatis (opt-in) untuk langsung menawarkan alat yang relevan. |
| **7. Utilitas & Kreatif** | `excalidraw/excalidraw` & Modul *Craft Anything* | MIT | Tier 2 (Clone Web) | Desktop & Android | Papan tulis sketsa/diagram offline (`.excalidraw`) dan sandbox kreatif lokal (mockup, gradien, QR artistik). |
| **7. Utilitas & Transfer** | `localsend/localsend` (Protokol) | MIT / Apache-2.0 | Tier 1 (Rust Native) | **Desktop ↔ Android** | Transfer file & teks antar PC dan HP melalui Wi-Fi lokal tanpa internet, tanpa server cloud, tanpa kompresi. |
| **7. Sistem & Pencarian** | `qarmin/czkawka` (`czkawka_core`), `BurntSushi/ripgrep`, `fd` | MIT / Apache-2.0 | Tier 1 (Rust Crate) | Desktop (Android: folder terpilih/SAF) | Pencari file duplikat, gambar mirip, file kosong, Bulk Renamer, Disk Usage Analyzer, dan pencarian teks super cepat. |
| **7. AI Lokal (Opsional)** | `whisper.cpp` (transkripsi suara) | MIT | Tier 3 (On-Demand) | Desktop (Android: opsional model *tiny/base*) | Transkripsi audio/video ke teks (SRT/TXT) secara lokal dan offline. |

*\*Catatan: Lisensi pasti, versi sub-modul, dan opsi komersial/dual-licensing dari setiap repositori wajib diverifikasi ulang pada **Tahap B** sebelum kode di-clone ke monorepo.*

---

## 5. Arsitektur Teknis — 5-Tier Hybrid Modular Architecture (Desktop & Android)

### 5.1 Mengapa Rust + Tauri v2 (Desktop + Android dalam Satu Codebase)?

| Aspek Evaluasi | Rust + Tauri v2 | Electron (Node.js) | Flutter / React Native |
| :--- | :--- | :--- | :--- |
| **Ukuran Installer Dasar** | **Desktop: 5–18 MB**; **Android: ~12–25 MB** | 120–250 MB (Desktop saja) | 15–40 MB (perlu plugin native ekstra) |
| **Konsumsi RAM Idle** | **Desktop: 40–90 MB**; **Android: 70–120 MB** | 250–600 MB | 90–180 MB |
| **Dukungan Desktop + Mobile** | **Ya** (Windows, macOS, Linux, Android, iOS) | Tidak (Desktop saja) | Ya (tapi integrasi desktop web repo lebih berat) |
| **Performa Backend Lokal** | **Native (Rust + Tokio + Rayon)** | Single-thread JS (perlu addon C++/WASM) | Dart/JS bridge; tugas berat tetap butuh Rust/C++ |
| **Integrasi Repo Web/WASM GitHub** | **Sangat Mudah** (langsung embed di WebView sistem) | Sangat Mudah | Sulit (sering perlu rewrite UI atau WebView terbatas) |
| **Keamanan & Isolasi** | **Memory-Safe + Tauri Capabilities (ACL)** | Perlu pengerasan manual ekstra | Tergantung plugin pihak ketiga |

### 5.2 Penjelasan Rinci 5-Tier Hybrid Modular Architecture

Untuk menjaga installer inti tetap kecil, cepat, aman, dan realistis secara teknis di Desktop maupun Android, setiap fitur OmniForge dipetakan ke salah satu dari **5 Tier** berikut:

```mermaid
flowchart TD
    Shell["OmniForge Unified Shell (Tauri v2 WebView + Adaptive UI)"]
    Bridge["OmniForge Bridge SDK (IPC, Storage, Theme, Events)"]
    Shell --> Bridge

    Bridge --> T1["Tier 1: Native Rust Core (Tertanam, Desktop < 20 MB / Android < 25 MB)"]
    Bridge --> T2["Tier 2: Cloned Web & WASM Micro-Apps (Git Submodules + Brotli)"]
    Bridge --> T3["Tier 3: On-Demand Sidecar Engine Manager (0 MB Awal, SHA-256)"]
    Bridge --> T4["Tier 4: Unified Portable App Launcher (Khusus Desktop Heavyweights)"]
    Bridge --> T5["Tier 5: Platform-Specific Capabilities (Desktop OS vs Android Native)"]

    T1 --> T1A["PDF (lopdf/typst), oxipng, LocalSend, czkawka, ripgrep, Multi-Stream Rust, OCR (ocrs)"]
    T2 --> T2A["omni-tools, Excalidraw, Graphite WASM, Chili3D, Univer, VERT, Craft Anything"]
    T3 --> T3A["Desktop: yt-dlp, ffmpeg, aria2, pandoc, ONNX/Whisper"]
    T3 --> T3B["Android: JNI/NDK .so resmi atau port Rust/WASM (Patuh W^X/SELinux)"]
    T4 --> T4A["Blender, FreeCAD, LibreCAD, LibreOffice/ONLYOFFICE, Krita, OBS"]
    T5 --> T5A["Desktop: Multi-Tab, Sidebar, Ctrl+K, Drag & Drop, Tray, Smart Clipboard"]
    T5 --> T5B["Android: Bottom Nav, CameraX TapScanner, Share Sheet, SAF, Foreground Service"]
```

1. **Tier 1 — Native Rust Core (Tertanam di Biner Inti)**
   - Menampung fitur frekuensi tinggi dan ringan yang dikompilasi langsung ke biner Rust: mesin *multi-stream downloader* (`reqwest`), kompresi gambar (`oxipng`, `image-rs`), pengolahan citra scanner (`imageproc`), manipulasi/pembuatan PDF (`lopdf`, `typst`), OCR offline (`ocrs`), protokol transfer LAN (`LocalSend`), pencari duplikat (`czkawka_core`), pencarian teks/file (`ripgrep`/`fd`), hashing, enkripsi, generator QR, dan *Smart Clipboard* Desktop.
   - *Estimasi dampak ukuran:* `+1–6 MB` (tergantung feature flags per platform).

2. **Tier 2 — Cloned Web & WASM Micro-Apps (Aset Statis Terkompresi)**
   - Menampung repositori open-source berbasis Web/WASM (`omni-tools`, `Excalidraw`, `Graphite` WASM, `Chili3D`, `Univer`, `VERT`, *Craft Anything*).
   - Di-clone ke monorepo melalui **Git Submodules**, dibungkus oleh **OmniForge Bridge SDK**, dilakukan *code splitting*, minifikasi, dan kompresi **Brotli**, serta dimuat secara *lazy loading* per tab agar RAM idle tetap rendah.
   - *Catatan:* Modul Web/WASM sangat berat (`Graphite`, `Chili3D`, `Univer`) dapat dijadikan *optional downloadable asset pack* apabila berisiko melewati batas keras ukuran installer inti (`< 20 MB` Desktop / `< 25 MB` Android).

3. **Tier 3 — On-Demand Sidecar Engine Manager (`0 MB` di Installer Awal)**
   - Di **Desktop**, mesin CLI berat (`yt-dlp`, `ffmpeg`, `aria2`, `pandoc`, model AI ONNX RMBG & `whisper.cpp`) **tidak dibundel** di installer utama. Saat pertama kali dibutuhkan, aplikasi mengunduh rilis resmi, memverifikasi checksum **SHA-256**, dan menyimpannya di direktori cache lokal. Tersedia pula opsi **Full Offline Pack** (ZIP terpisah).
   - > **Catatan Realitas Teknis Android (Batasan W^X & SELinux):**
     > Pada **Android 10+ (API 29+)**, sistem operasi menerapkan kebijakan keamanan **W^X (*Write XOR Execute*)** dan **SELinux** yang melarang aplikasi mengeksekusi biner ELF pihak ketiga yang diunduh ke direktori data internal/eksternal (`noexec` mount). Oleh karena itu, mekanisme *download-then-`Command::new()`* ala Desktop **tidak dapat digunakan** pada Android rilis standar (dan juga melanggar kebijakan Google Play Store).
     >
     > **Strategi Adaptasi Realistis di Android:**
     > - Utamakan **port Rust native** dan **WASM** (Tier 1 & Tier 2) untuk kompresi, PDF, scanner, OCR (`ocrs`), dan *multi-stream HTTP downloader*.
     > - Untuk fungsi media berat (misal codec video/audio ala FFmpeg), gunakan pustaka **JNI/NDK `.so`** yang dikemas secara sah di dalam `jniLibs` (dibuat dengan *ABI splits* `arm64-v8a` atau opsi paket terpisah / *Dynamic Feature Module*).
     > - Untuk ekstraksi situs video di Android (yang biasanya membutuhkan `yt-dlp` + runtime Python), rancang *adapter* terpisah berbasis HTTP/parser native yang dapat diperbarui atau integrasikan fitur **Kirim ke Desktop OmniForge** via `LocalSend` / *companion sync* bila pengguna membutuhkan `yt-dlp` penuh.

4. **Tier 4 — Unified Portable App Launcher (Khusus Desktop Heavyweights)**
   - Menangani aplikasi open-source masif yang tidak praktis maupun tidak efisien jika ditanam di WebView: `Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice` / `ONLYOFFICE`, `Krita`, dan `OBS Studio`.
   - *Cara kerja di Desktop:*
     1. Katalog metadata terkurasi (JSON manifest bertanda tangan digital) menyimpan sumber rilis resmi GitHub/upstream, versi terbaru, ukuran, platform/arsitektur, lisensi, dan checksum SHA-256.
     2. Pengguna menekan **Install Portable** (1 klik) → unduh → verifikasi SHA-256 → ekstrak ke folder terisolasi (`%LOCALAPPDATA%\OmniForge\apps\<app-id>\<version>\` di Windows, `~/.local/share/omniforge/apps/` di Linux, atau `~/Library/Application Support/OmniForge/apps/` di macOS).
     3. Meluncurkan aplikasi dari dashboard atau langsung meneruskan file aktif (*Open With* dari Dropzone/Tab) sebagai argumen CLI.
     4. Mendukung manajemen update, rollback versi, dan uninstall bersih tanpa mengubah registry atau PATH sistem.
   - *Perilaku di Android:* Katalog Tier 4 tetap dapat dilihat sebagai referensi/status, namun tombol instalasi desktop disembunyikan dan diganti aksi **"Kirim file ke PC via LocalSend"** untuk membuka file tersebut di Desktop OmniForge.

5. **Tier 5 — Platform-Specific Capabilities & Adaptive UX**
   - Satu basis frontend & Rust core dengan adaptasi otomatis sesuai *breakpoint* layar dan target kompilasi (`#[cfg(desktop)]` vs `#[cfg(mobile)]`):
     - **Desktop:** Collapsible Sidebar 7 Pilar, Multi-Tab Workspace, Command Palette (`Ctrl+K` / `Cmd+K`), Universal Drag & Drop Dropzone, System Tray (background download & LAN receive), Smart Clipboard watcher (opt-in), dan *browser hook* opsional (Native Messaging host) untuk IDM-style downloader.
     - **Android:** Bottom Navigation Bar (Beranda, Scanner, Download, Transfer, Lainnya) + Drawer 7 Pilar, modul kamera **CameraX** untuk TapScanner, **Android Share Sheet Intent Receiver** (`ACTION_SEND` / `ACTION_SEND_MULTIPLE`), **Scoped Storage / Storage Access Framework (SAF)**, serta **Foreground Service** dengan notifikasi progres agar download dan transfer `LocalSend` tidak dihentikan sistem.

### 5.3 Optimasi Ukuran Biner Rust & Feature Flags Lintas Platform

`Cargo.toml` pada workspace induk wajib menerapkan profil rilis agresif:

```toml
[profile.release]
opt-level = "z"      # Optimasi khusus untuk ukuran biner terkecil
lto = true           # Link-Time Optimization untuk membuang kode mati
codegen-units = 1    # Optimasi lintas unit kompilasi maksimal
panic = "abort"      # Menghapus tabel stack unwinding
strip = true         # Menghapus simbol debug dari biner final
```

Untuk menjaga kompilasi Android tetap bersih dan tidak menarik dependensi khusus Desktop (seperti `tray-icon`, `global-shortcut`, `portable-launcher`, atau `sidecar-cli-spawner`), gunakan **conditional dependencies**:

```toml
[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]
# Crate khusus Desktop: system tray, global shortcut, portable launcher, sidecar CLI
tauri-plugin-shell = "2"
tauri-plugin-global-shortcut = "2"

[target.'cfg(target_os = "android")'.dependencies]
# Crate/bridge khusus Android bila diperlukan (CameraX, Share Intent, Foreground Service)
```

Di level aset frontend, seluruh modul Tier 2 wajib menggunakan *dynamic `import()`*, *route-based code splitting*, dan kompresi aset Brotli/Gzip, serta *lazy-loading* file `.wasm` hanya ketika tab alat terkait dibuka pengguna.

### 5.4 Matriks Kompatibilitas Fitur Desktop vs Android

| Kapabilitas / Modul | Windows | macOS | Linux | Android (10+ / API 29+) |
| :--- | :---: | :---: | :---: | :---: |
| **Unified Shell & Command Palette** | Multi-Tab + `Ctrl+K` | Multi-Tab + `Cmd+K` | Multi-Tab + `Ctrl+K` | Bottom Nav + Drawer + Search |
| **Universal Dropzone / Share Sheet** | Drag & Drop | Drag & Drop | Drag & Drop | Share Sheet (`ACTION_SEND`) |
| **Smart Clipboard Detector** | Penuh (opt-in) | Penuh (opt-in) | Terbatas (Wayland/X11) | Prompt manual saat buka app (kebijakan clipboard Android 10+) |
| **Multi-Stream Downloader (Rust)** | Penuh | Penuh | Penuh | Penuh + Foreground Service |
| **`yt-dlp` / `ffmpeg` Sidecar (Tier 3)** | Penuh | Penuh | Penuh | **Terbatas** (patuh W^X; pakai JNI `.so`/Rust/hand-off Desktop) |
| **Smart Document Scanner (TapScanner)** | Webcam / Impor | Webcam / Impor | Webcam / Impor | **Penuh** (CameraX langsung + auto-crop + OCR) |
| **PDF Suite & Konverter Dasar** | Penuh | Penuh | Penuh | Penuh (konversi berat mengikuti batas RAM) |
| **Graphite / Chili3D / Univer (WASM)** | Penuh | Penuh | Penuh | Tablet/Flagship disarankan (terbatas memori WebView/WebGL2) |
| **LocalSend (Transfer LAN)** | Penuh | Penuh | Penuh | Penuh (+ Foreground Service) |
| **Czkawka / Ripgrep / Bulk Renamer** | Penuh | Penuh | Penuh | Terbatas pada folder yang diizinkan SAF / MediaStore |
| **Portable App Launcher (Tier 4)** | Penuh | Penuh (`.dmg`/`.app` portable) | Penuh (AppImage/tar.gz) | Tidak berlaku (opsi kirim file ke Desktop) |

---

## 6. Spesifikasi Kebutuhan Fungsional (FR-01 s/d FR-12)

### FR-01: Adaptive Unified Shell, Multi-Tab, Bottom Navigation, dan Command Palette
- **Desktop:** Satu jendela utama dengan *collapsible sidebar* 7 pilar, **Multi-Tab Workspace** (membuka banyak modul sekaligus tanpa jendela baru), *Pin to Favorites*, *Recent Tools*, dan tema Terang/Gelap/Sistem yang disinkronkan ke semua micro-app.
- **Android:** Tata letak responsif dengan *Bottom Navigation Bar* (Beranda, Scanner, Downloader, Transfer, Alat/Lainnya) dan *Drawer* 7 pilar.
- **Global Command Palette (`Ctrl+K` / `Cmd+K`):** Pencarian *fuzzy* super cepat untuk melompat ke 150+ alat maupun aplikasi Tier 4 dalam hitungan milidetik (tombol ikon cari di Android).

### FR-02: Smart Clipboard Detector, Universal Dropzone, dan Android Share Sheet
- **Universal Dropzone (Desktop):** Menarik dan melepas file ke beranda memunculkan rekomendasi aksi otomatis berdasarkan ekstensi/MIME (mis. `.pdf` → Kompres/Gabung/Pisah/OCR; `.mp4` → Konversi/Potong/Ekstrak Audio; `.blend`/`.fcstd`/`.dxf` → Buka via Launcher terkait; `.png`/`.jpg` → Kompres/Hapus BG/Scan).
- **Smart Clipboard (Desktop, Opt-in):** Mendeteksi URL video, JSON, JWT, warna HEX, atau Base64 dan menampilkan bar aksi cepat 1 klik tanpa membacanya ke luar perangkat.
- **Android Share Sheet Receiver:** Menerima intent `ACTION_SEND` / `ACTION_SEND_MULTIPLE` dari aplikasi lain (YouTube, browser, galeri, file manager) untuk langsung diarahkan ke Downloader, Converter, PDF Suite, Scanner, atau `LocalSend`.

### FR-03: All-in-One Media Downloader Hub & IDM-Style Multi-Stream Accelerator
- **Media Downloader:** Mendukung satu atau banyak URL (*Batch Queue* dan *Playlist*), pilihan resolusi video (4K, 1080p, 720p), ekstraksi audio (MP3, FLAC, OPUS, M4A), penyematan thumbnail/metadata, serta subtitle otomatis melalui `yt-dlp` + `ffmpeg` di Desktop.
- **IDM-Style Multi-Stream Accelerator (Tier 1 Rust):** Pengunduhan file langsung multi-koneksi (*segmented HTTP Range requests*), indikator kecepatan real-time, visualisasi progres per segmen, tombol jeda/lanjutkan (*pause/resume*), penjadwalan/batas kecepatan, dan *browser hook* opsional di Desktop (ekstensi browser + Native Messaging host).
- **Kepatuhan Hak Cipta:** Wajib menyertakan halaman *disclaimer* bahwa modul hanya ditujukan untuk penggunaan pribadi, arsip konten milik sendiri, atau konten berlisensi bebas, dan tidak mendukung pelanggaran hak cipta/DMCA.

### FR-04: Universal File Converter (250+ Format) dan Full PDF Suite
- **Konverter Universal:** Konversi massal gambar (PNG, JPG, WebP, AVIF, SVG, ICO), audio (MP3, WAV, FLAC, OGG), video (MP4, MKV, WebM, GIF), dan dokumen (MD, HTML, DOCX, PDF, EPUB) secara lokal (WASM + `pandoc`/`FFmpeg` di Desktop).
- **PDF Suite Lengkap:** Gabung PDF, pisah halaman, susun ulang visual, kompresi ukuran, kunci/buka kata sandi, tambah watermark/nomor halaman, tanda tangan visual, gambar ↔ PDF, pembuatan PDF modern via `Typst`, serta OCR teks offline (`ocrs`).

### FR-05: Smart Document Scanner (Ala TapScanner / CamScanner Gratis)
- **Akuisisi Dokumen:** Kamera langsung melalui plugin **CameraX** (Android) dengan deteksi tepi *live overlay* dan dukungan mode multi-halaman (*batch scan*); di Desktop menggunakan webcam atau impor foto/galeri.
- **Pemrosesan Citra Lokal (Rust `imageproc` / OpenCV WASM):** *Auto edge-detection*, penyesuaian manual 4 titik sudut, pelurusan perspektif (*perspective correction*), pembersihan bayangan, serta filter dokumen (Original, Grayscale, Hitam-Putih Tajam, Magic Color).
- **Ekspor & OCR:** Penggabungan beberapa halaman hasil scan ke satu file PDF multi-halaman (`lopdf`) dengan opsi kompresi dan ekstraksi teks **OCR offline** (`robertknight/ocrs`), **0 watermark** dan **0 batasan jumlah halaman**.

### FR-06: Editing, Desain Grafis, Image Lab, dan Multimedia
- **Editor Grafis 2D (`Graphite` WASM):** Mengintegrasikan editor vektor, raster, dan *node-based* secara lokal di dalam tab aplikasi.
- **Image Lab:** Kompresi gambar massal berbasis Rust (`oxipng`/`image-rs`), ubah ukuran, potong, konversi format/warna, dan penghapus latar belakang lokal (ONNX RMBG Tier 3).
- **Multimedia Ringan:** Pemotong video/audio cepat tanpa re-encoding berulang (pola `LosslessCut`/FFmpeg) dan konversi/normalisasi audio sederhana.
- **Whiteboard & Creative Sandbox:** Integrasi penuh `Excalidraw` (simpan/buka file `.excalidraw` lokal) serta modul kreatif *Craft Anything* (mockup tangkapan layar, gradien, QR artistik, generator kartu/meme).

### FR-07: 3D Modeling & CAD / AutoCAD Hub
- **Modul Built-in Ringan (Tier 1 & Tier 2):** Menyediakan penampil model 3D (glTF/OBJ/STL) berbasis Rust/WASM serta integrasi modul CAD ringan seperti `Chili3D` (WASM) dan eksperimen/kernel `Fornjot`/`Truck` untuk inspeksi dan pemodelan cepat tanpa memasang software raksasa.
- **Hand-Off ke Desktop Heavyweights (Tier 4):** Tombol satu klik untuk membuka file `.blend`, `.fcstd`, `.step`, `.iges`, atau `.dxf`/`.dwg` (dukungan format mengikuti aplikasi target) langsung di `Blender`, `FreeCAD`, atau `LibreCAD` melalui Unified Portable App Launcher.

### FR-08: Office Suite & Produktivitas Lokal
- **Modul Built-in Ringan (Tier 1 & Tier 2):** Integrasi `Univer` untuk spreadsheet, dokumen, dan presentasi lokal di dalam tab; editor catatan Markdown cepat (`pulldown-cmark`) dengan *live preview*; serta compiler dokumen `Typst` untuk laporan/PDF terstruktur.
- **Hand-Off ke Desktop Heavyweights (Tier 4):** Integrasi peluncuran portabel untuk `LibreOffice` / `ONLYOFFICE Desktop Editors` guna menangani dokumen kantor kompleks dengan kompatibilitas tinggi.

### FR-09: Utilitas Harian, Sistem, Pencarian, dan Transfer Lintas Perangkat
- **Utilitas Harian & Developer:** Koleksi 100+ alat (`omni-tools`, `it-tools` / port MIT) mencakup manipulasi teks, CSV/JSON/XML, QR generator, hash, JWT, enkripsi lokal, konverter warna, dan regex tester.
- **Local AirDrop (`LocalSend` Protocol):** Penemuan otomatis perangkat di jaringan Wi-Fi lokal untuk mengirim file/teks dua arah **Desktop ↔ Android** tanpa internet, tanpa server perantara, dan tanpa kompresi.
- **Pembersih & Produktivitas File:** Pemindai file duplikat, gambar mirip, file kosong (`czkawka_core`), pencarian teks/file super cepat (`ripgrep`/`fd`), *Bulk Renamer* dengan pratinjau Regex/penomoran, serta *Disk Usage Analyzer* (di Android terbatas pada direktori yang diizinkan SAF).

### FR-10: Built-in Engine & Sidecar Manager (Tier 3)
- Halaman khusus di menu **Pengaturan → Mesin & Modul** untuk memantau status seluruh sidecar (`Terpasang` / `Belum Terpasang` / `Tersedia Pembaruan` / `Ukuran Disk`).
- Pengguna dapat memasang, memperbarui, atau menghapus mesin tertentu (`yt-dlp`, `ffmpeg`, `aria2`, `pandoc`, model ONNX/Whisper) kapan saja.
- **Verifikasi SHA-256 wajib** pada setiap unduhan sebelum biner diekstrak atau dapat dijalankan.
- Menyediakan impor manual dari **Full Offline Pack (ZIP)** untuk lingkungan tanpa internet.
- Di Android, layar ini hanya menampilkan status komponen yang kompatibel (misal model OCR `ocrs` / Whisper opsional) dan menjelaskan mekanisme ketersediaan fitur.

### FR-11: Unified Portable App Launcher & Hub (Tier 4 — Khusus Desktop)
- Dashboard katalog aplikasi heavyweight open-source (`Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`, `ONLYOFFICE`, `Krita`, `OBS Studio`) lengkap dengan kategori, versi rilis resmi, ukuran unduhan, lisensi, dan status instalasi.
- **1-Klik Install / Update / Uninstall Portable:** Mengunduh rilis resmi upstream, memverifikasi checksum **SHA-256**, mengekstrak ke folder terisolasi OmniForge tanpa memodifikasi registry atau sistem global, serta menjaga direktori konfigurasi portabel bila didukung aplikasi.
- **Cross-App File Hand-Off:** Mendukung peluncuran aplikasi dengan argumen file langsung dari tab Super-App atau Universal Dropzone (mis. klik kanan file `.stl`/`.obj` → *"Buka di Blender Portable"*).
- **Opsi Add Existing Installation:** Pengguna yang sudah memasang `Blender`/`LibreOffice`/dll. secara manual di OS dapat mendaftarkan path executable-nya agar tetap muncul di satu Launcher terpadu.

### FR-12: Developer Experience, Git Submodules, & Ekosistem Plugin
- Seluruh repositori pihak ketiga ditempatkan terstruktur di `vendor/` atau `modules/` sebagai **Git Submodules** (atau *internal fork* yang tertaut ke upstream dengan commit hash terkunci).
- Setiap micro-app berkomunikasi dengan backend Rust melalui **OmniForge Bridge SDK** (API standar untuk akses file berbasis izin, dialog sistem, notifikasi, transfer file antar tab/launcher, dan sinkronisasi tema).
- Menyediakan antarmuka **Plugin Eksternal** (WASM / JSON manifest) agar komunitas dapat menambahkan alat baru atau entri katalog Launcher tanpa mengompilasi ulang aplikasi utama.

---

## 7. Kebutuhan Non-Fungsional (NFR)

- **Keamanan & Isolasi (Sandboxing):** Memanfaatkan **Tauri v2 Capabilities (ACL)** dengan prinsip *Least Privilege*. Setiap micro-app hanya mendapat izin command Rust dan cakupan path file minimum yang diperlukan. Di Android, akses file wajib mengikuti **Scoped Storage / Storage Access Framework (SAF)** dengan permintaan runtime permission minimal (kamera hanya saat membuka TapScanner, notifikasi hanya saat tugas latar berjalan).
- **Privasi Mutlak (*Local-First*):** Aplikasi tetap berfungsi penuh dalam mode pesawat (*offline*), kecuali untuk fitur yang secara intrinsik membutuhkan jaringan (Downloader, pembaruan sidecar/launcher, dan transfer LAN `LocalSend`). **0 byte telemetri keluar** secara bawaan.
- **Kinerja Konkuren, Memori & Baterai:** Proses berat (konversi media, OCR, pemindaian duplikat, multi-stream download) dijalankan secara asinkron di Rust menggunakan **Tokio runtime** dan **Rayon thread pool** agar UI tidak pernah membeku (*UI freeze*). Di Android, jumlah *thread* dan *concurrent worker* otomatis dibatasi untuk mencegah *Out-Of-Memory (OOM)* dan *thermal throttling*; tugas panjang (download, transfer `LocalSend`) berjalan di dalam **Foreground Service** dengan notifikasi status yang dapat dijeda/dihentikan pengguna.
- **Multi-Bahasa (`i18n`):** Bahasa Indonesia dan Bahasa Inggris tersedia sejak rilis pertama menggunakan file JSON terstruktur yang mudah diperluas ke bahasa lain.
- **Isolasi Kegagalan (*Fault Tolerance*):** Pemisahan tegas antara *Core Shell*, masing-masing tab micro-app (*React/UI Error Boundary* per tab), proses sidecar CLI (Tier 3), dan proses aplikasi portabel (Tier 4). Crash pada satu modul atau aplikasi eksternal tidak boleh menjatuhkan jendela utama OmniForge.

---

## 8. Strategi Kepatuhan Lisensi Open-Source & Kebijakan Distribusi

Karena OmniForge menggabungkan puluhan proyek dengan beragam lisensi, kepatuhan hukum adalah syarat mutlak sebelum distribusi publik.

### 8.1 Aturan Integrasi Berdasarkan Jenis Lisensi

| Kategori Lisensi | Contoh Proyek di OmniForge v2.0 | Aturan Integrasi Sah |
| :--- | :--- | :--- |
| **Permisif** (MIT, Apache-2.0, BSD, 0BSD, Unlicense) | `omni-tools`, `Excalidraw`, `Graphite`, `Univer`, `typst`, `lopdf`, `oxipng`, `image-rs`, `czkawka`, `ripgrep`/`fd`, `LocalSend`, `ocrs`, `yt-dlp`, `whisper.cpp`, `Truck`, `Bevy`/`Fyrox` | Bebas di-clone, dimodifikasi, dan dikompilasi/dibundel ke dalam aplikasi. Wajib menyertakan atribusi hak cipta dan teks lisensi asli di menu **Lisensi Pihak Ketiga**. |
| **Weak Copyleft** (LGPL-2.1/3.0, MPL-2.0) | `FFmpeg` (build LGPL), `FreeCAD` (LGPL), `LibreOffice` (MPL-2.0) | Diintegrasikan sebagai proses eksternal (Tier 3 sidecar CLI atau Tier 4 Launcher) atau *dynamic linking* agar tidak mewajibkan kode induk berubah lisensi. |
| **Strong Copyleft** (GPL-2.0/3.0, AGPL-3.0) | `it-tools` (GPL-3.0), `VERT` (AGPL-3.0), `Chili3D` (AGPL-3.0*), `pandoc` (GPL-2.0+), `aria2` (GPL-2.0), `LosslessCut` (GPL-2.0), `Blender` (GPL-2.0+), `LibreCAD` (GPL-2.0), `Krita` (GPL-3.0), `OBS Studio` (GPL-2.0) | **Untuk modul built-in / kode langsung:** Ikuti **Opsi A** atau **Opsi B** di bawah. **Untuk Tier 4 Portable App Launcher:** Aman secara hukum untuk *semua* opsi karena hanya mengunduh dan menjalankan aplikasi eksternal terpisah (*mere aggregation*, tanpa linking ke biner inti). |

### 8.2 Mengapa Tier 4 Portable App Launcher Aman Secara Hukum?
Pada **Tier 4**, OmniForge **tidak menyalin kode sumber**, **tidak melakukan static/dynamic linking**, dan **tidak memodifikasi** biner aplikasi seperti `Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`, `Krita`, atau `OBS Studio`. OmniForge bertindak layaknya *package manager / launcher* yang mengunduh rilis resmi upstream, memverifikasi SHA-256, dan memanggil executable-nya sebagai proses OS terpisah dengan argumen path file. Pola ini merupakan *mere aggregation* dan eksekusi terpisah yang kompatibel dengan GPL/LGPL/MPL.

### 8.3 Opsi Lisensi Induk OmniForge (Perlu Keputusan Final Sebelum Tahap C/D)

| Opsi | Lisensi Induk OmniForge | Konsekuensi bagi Integrasi Repo Strong Copyleft |
| :--- | :--- | :--- |
| **Opsi A (Direkomendasikan untuk Open-Source Penuh)** | **GPL-3.0 / AGPL-3.0** | Kompatibel penuh untuk meng-clone & memodifikasi langsung proyek GPL-3.0 / AGPL-3.0 (seperti `it-tools`, `VERT`, `Chili3D`) ke dalam aset terintegrasi, dengan kewajiban membuka source code modifikasi OmniForge. |
| **Opsi B (Induk Permisif / Fleksibel)** | **MIT / Apache-2.0** | Kode GPL/AGPL **tidak boleh** disalin/ditanam ke biner atau bundle inti yang dikompilasi sebagai satu karya. Jalankan sebagai proses sidecar terpisah via IPC/CLI, jadikan Launcher eksternal (Tier 4), atau bangun ulang fitur setara dengan library MIT/Apache-2.0 (mis. fokus ke `omni-tools`, `Graphite`, `Univer`, `Fornjot`/`Truck`, crate Rust). |

### 8.4 Kebijakan Kepatuhan Hak Cipta Downloader & Distribusi Android
- **Disclaimer Downloader Wajib:** Modul pengunduh media menampilkan pemberitahuan hukum yang jelas pada penggunaan pertama dan menu Pengaturan bahwa pengguna bertanggung jawab penuh memastikan konten yang diunduh adalah milik pribadi, domain publik, atau berlisensi bebas.
- **Perbedaan Kanal Distribusi Android:**
  - **GitHub Releases (Direct APK) & F-Droid:** Mendukung distribusi penuh fitur open-source (termasuk downloader, `LocalSend`, scanner, dan utilitas lengkap).
  - **Google Play Store:** Memiliki pembatasan ketat terhadap downloader media dari platform pihak ketiga (mis. YouTube ToS) serta melarang pengunduhan *executable code* dinamis. Jika OmniForge kelak masuk Play Store, diperlukan **flavor build khusus (`playstore`)** yang menonaktifkan fitur ekstraksi media situs terlarang dan memastikan tidak ada pengunduhan biner executable.

---

## 9. Peta Jalan Pengembangan Bertahap (Roadmap v2.0 — 4 Fase)

Pengembangan dilakukan secara iteratif agar fondasi Desktop dan Android stabil sejak awal dan setiap modul dapat diuji satu per satu:

| Fase | Target Waktu | Ruang Lingkup Fitur & Deliverables |
| :--- | :--- | :--- |
| **Fase 1: Fondasi Inti & MVP** | Bulan 1 – 2 | - Inisialisasi monorepo **Rust + Tauri v2 (Desktop + Android skeleton)** dengan profil rilis minimal.<br>- **Adaptive Unified Shell** (Sidebar 7 pilar, Multi-Tab Desktop, Bottom Nav Android, Command Palette `Ctrl+K`, Universal Dropzone).<br>- Integrasi **35+ alat awal** (PoC Tier 1 Native Rust: `oxipng`, PDF dasar `lopdf`, hash/QR + PoC Tier 2: subset `omni-tools`).<br>- Mesin *multi-stream downloader* native Rust dasar + Sidecar Manager Desktop awal (`yt-dlp`, `ffmpeg`).<br>- Rilis Alpha Desktop (`< 18–20 MB`) & APK internal Android (`< 25 MB`). |
| **Fase 2: Android Scanner, Transfer & Launcher MVP** | Bulan 3 – 4 | - **Smart Document Scanner Android** (CameraX, auto-crop, perspective warp, filter tajam, multi-page PDF, OCR `ocrs`).<br>- **Android Share Sheet Receiver** (`ACTION_SEND`) & Foreground Service untuk downloader/transfer.<br>- **LocalSend Protocol** (transfer LAN dua arah Desktop ↔ Android).<br>- Universal Converter & PDF Suite penuh + `Excalidraw` + *Craft Anything* + `czkawka` + Bulk Renamer.<br>- **Tier 4 Portable App Launcher MVP (Desktop):** `Blender`, `FreeCAD`, `LibreOffice`. |
| **Fase 3: Kreatif, 3D/CAD & Office Suite** | Bulan 5 – 6 | - Integrasi `Graphite` WASM (editor grafis 2D vektor/raster/node).<br>- Integrasi `Univer` Office Suite + `Typst` compiler + catatan Markdown lokal.<br>- Modul 3D/CAD ringan (`Chili3D` WASM, `Fornjot`/`Truck`, penampil 3D Rust).<br>- Perluasan **Desktop Portable Launcher**: `LibreCAD`, `Krita`, `OBS Studio`, `ONLYOFFICE`. |
| **Fase 4: AI Lokal, Plugin SDK & Rilis v1.0** | Bulan 7 – 8 | - Modul AI Lokal Opsional (penghapus background ONNX RMBG, transkripsi `whisper.cpp`).<br>- **OmniForge Plugin SDK** (WASM/JSON manifest) & registri komunitas.<br>- **Full Offline Pack**, Code Signing Windows/macOS, signed APK Android, & Auto-Updater terenkripsi.<br>- Audit lisensi akhir & **Peluncuran Publik v1.0**. |

---

## 10. Analisis Risiko dan Strategi Mitigasi

| Identifikasi Risiko | Dampak | Strategi Mitigasi Teknis |
| :--- | :--- | :--- |
| **Pembengkakan ukuran installer akibat aset Web/WASM (`Graphite`, `Univer`, `Chili3D`, `VERT`)** | Tinggi | *Code splitting*, kompresi Brotli, berbagi dependensi UI bersama, dan memindahkan aset WASM berukuran besar ke *optional downloadable asset pack* agar installer inti tetap `< 20 MB` (Desktop) / `< 25 MB` (Android). |
| **Batasan Android 10+ W^X & SELinux memblokir eksekusi sidecar CLI (`yt-dlp`, `ffmpeg`, `aria2`)** | Tinggi | Jangan desain Android bergantung pada unduhan biner ELF. Gunakan crate Rust native, WASM, pustaka JNI/NDK `.so` di `jniLibs` (ABI split), atau opsi *hand-off* ke Desktop OmniForge. |
| **Keterbatasan RAM/WebGL2 WebView Android pada modul berat (WASM 3D/CAD & editor grafis)** | Sedang–Tinggi | Terapkan deteksi kapabilitas perangkat, *lazy load* 1 tab berat per waktu, pesan peringatan ramah untuk perangkat RAM rendah, dan fokuskan mode penuh di Desktop/Tablet. |
| **Perubahan merusak (*breaking changes*) dari repo GitHub upstream** | Sedang | Kunci setiap Git Submodule pada *commit hash* atau *release tag* stabil; lakukan sinkronisasi upstream melalui *staging branch* dengan uji regresi sebelum digabung. |
| **Antivirus menandai biner sidecar / launcher sebagai *false positive*** | Tinggi | Gunakan biner resmi upstream, wajibkan verifikasi SHA-256, dan terapkan *Code Signing* resmi pada installer OmniForge (Windows/macOS). |
| **Perubahan URL atau struktur arsip rilis upstream pada Tier 4 Portable Launcher** | Sedang | Pisahkan metadata rilis ke *manifest JSON ter-versi* yang dapat diperbarui tanpa rilis ulang aplikasi inti, lengkap dengan *fallback mirror* resmi dan opsi *Add Existing Installation*. |
| **Konflik gaya CSS antar aplikasi hasil cloning** | Sedang | Gunakan *Design Tokens* CSS variables bersama dan isolasi `iframe` / *Shadow DOM* untuk micro-app yang memiliki stylesheet global agresif. |
| **Perbedaan perilaku WebView lintas OS (WebView2, WebKit, WebKitGTK, Android System WebView)** | Sedang | Uji otomatis lintas OS di CI/CD GitHub Actions serta gunakan API browser standar dengan *feature detection*. |
| **Kebijakan Google Play Store terhadap downloader media & kode dinamis** | Sedang | Rilis utama bebas melalui GitHub Releases / F-Droid; siapkan build flavor terpisah (`playstore`) jika kelak menargetkan distribusi Play Store. |

---

## 11. Rencana Seri Dokumen Proyek (Alur A → B → C → D)

Sesuai urutan kerja bertahap yang disepakati (**A → B → C → D**), berikut peta dokumen dan status pengerjaannya:

| Tahap | Dokumen / Deliverable | Ruang Lingkup | Status |
| :---: | :--- | :--- | :---: |
| **A** | `docs/01-PRD-v2.0-OmniForge.md` *(Dokumen Ini)* | Master PRD v2.0: Visi peran ganda, Desktop + Android, 7 pilar diperluas, arsitektur 5-Tier, FR-01..FR-12, NFR, lisensi, roadmap 4 fase, & risiko. | **Selesai (Siap Ditinjau)** |
| **B** | `docs/02-github-repo-catalog.md` | Kurasi mendalam 30–50 repositori GitHub open-source aktif (URL, bahasa, lisensi, kompatibilitas Win/Mac/Linux/Android, Tier 1–4, cara cloning/integrasi). | Berikutnya |
| **C** | `docs/03-technical-architecture-monorepo.md` | *Technical Architecture & Monorepo Blueprint* Rust + Tauri v2 (Desktop & Android), Git Submodules, *OmniForge Bridge SDK*, IPC schema, serta desain Sidecar & Portable Launcher Manager. | Direncanakan |
| **D** | Inisialisasi Monorepo & MVP Tahap 1 | Setup proyek Tauri v2 (Desktop + Android) optimal, kerangka *Adaptive Unified Shell*, serta integrasi PoC 2 modul pertama (1 Tier 1 Native Rust + 1 Tier 2 Web/WASM). | Direncanakan |
| *Lanjutan* | Dokumen 4–6 (Playbook, Design System, CI/CD) | *GitHub Cloning & Submodule Playbook*, *UI/UX Design System & Wireframe Blueprint (Desktop + Android)*, serta *Security, QA, License Audit & CI/CD Release Guide*. | Direncanakan |

---

*Versi 2.0 — OmniForge (Project Stephenson 218) Master PRD Blueprint*
