# Third-Party Open-Source Notices

OmniForge (Project Stephenson 218) is dual-licensed under **MIT OR Apache-2.0** (Option B).
This document lists core third-party open-source dependencies integrated into OmniForge Core
and clarifies how optional Tier 3/4 external software is kept legally isolated.

## Core Rust Dependencies (Tier 1 — Compiled into Core Binary)

| Crate / Project | License | Role |
| :--- | :--- | :--- |
| `tauri` / `tauri-plugin-dialog` / `tauri-plugin-shell` | MIT OR Apache-2.0 | Cross-platform desktop & mobile host framework |
| `oxipng` | MIT | Lossless PNG compression (`crates/omni-image`) |
| `lopdf` | MIT | PDF inspect, merge, split & multi-page scan export (`crates/omni-pdf`, `crates/omni-scanner`) |
| `reqwest` + `rustls` | MIT OR Apache-2.0 | Multi-stream HTTP `Range` download engine (`crates/omni-downloader`) |
| `image` | MIT OR Apache-2.0 | Image decoding & encoding (`crates/omni-scanner`) |
| `imageproc` | MIT | Document perspective warp & Otsu threshold (`crates/omni-scanner`) |
| `ocrs` / `rten` | MIT OR Apache-2.0 | Offline pure-Rust OCR engine & neural inference runtime (`crates/omni-scanner`, on-demand `.onnx` models) |
| `ocrs` / `rten` | MIT OR Apache-2.0 | Pure-Rust offline OCR engine & ONNX neural runtime (`crates/omni-scanner`) |
| `ignore` / `grep-searcher` / `grep-regex` (`ripgrep` libs) | Unlicense OR MIT | Fast `.gitignore`-aware file & regex text search (`crates/omni-sys`) |
| `walkdir` | Unlicense OR MIT | Directory walker (`crates/omni-sys`) |
| `pulldown-cmark` | MIT | Offline GFM Markdown parser (`crates/omni-notes`) |
| `aes-gcm` / `argon2` / `rand` | MIT OR Apache-2.0 | Authenticated file vault AES-256-GCM + Argon2id & CSPRNG (`crates/omni-crypto`) |
| `qrcode` | MIT OR Apache-2.0 | Offline SVG QR code generator (`crates/omni-crypto`) |
| `zip` | MIT | Safe DEFLATE archive extractor with Zip-Slip protection (`crates/omni-core`) |
| `tokio` | MIT | Async runtime |
| `rayon` | MIT OR Apache-2.0 | Data-parallel thread pool |
| `serde` / `serde_json` / `thiserror` / `sha2` / `hex` / `uuid` | MIT OR Apache-2.0 | Serialization, errors, SHA-256 verification, & opaque handles |

## Core Frontend Dependencies

| Package | License | Role |
| :--- | :--- | :--- |
| `react` / `react-dom` | MIT | Adaptive Unified Shell UI |
| `tailwindcss` / `@tailwindcss/vite` | MIT | Design tokens & responsive layout |
| `lucide-react` | ISC | UI icons |
| `vite` / `typescript` | MIT / Apache-2.0 | Build & type checking |

## Tier 2 Git Submodules (Permissive, Isolated Static Asset Packs)

| Submodule | License | Notes |
| :--- | :--- | :--- |
| `iib0011/omni-tools` (`modules/omni-tools`) | MIT | Built separately via `scripts/build-modules.mjs` and served over `omniforge-pack://` |

## Tier 3 Sidecars & Tier 4 Portable Launcher (External Processes Only)

External applications listed in `manifests/sidecars.json` and `manifests/launcher-catalog.json`
(such as `yt-dlp`, `FFmpeg`, `Pandoc`, `Blender`, `FreeCAD`, `LibreCAD`, `LibreOffice`,
`ONLYOFFICE`, `Krita`, `OBS Studio`, and `storytold/*` ArtCraft releases) are **not** linked into
or bundled inside the OmniForge core binary. They are downloaded/registered by the user and run as
separate OS processes (*mere aggregation*). Official upstream project names and logos remain the
trademarks of their respective owners.
