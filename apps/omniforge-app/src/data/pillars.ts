export type ViewId =
  | 'home'
  | 'downloader'
  | 'scanner'
  | 'image-lab'
  | 'pdf-suite'
  | 'micro-apps'
  | 'notes'
  | 'localsend'
  | 'system-tools'
  | 'vault'
  | 'launcher-hub'
  | 'settings';

export interface PillarDef {
  id: string;
  labelId: string;
  labelEn: string;
  targetView: ViewId;
  tierBadge: string;
  status: 'ready' | 'planned';
}

export const PILLARS: PillarDef[] = [
  {
    id: 'converter-pdf',
    labelId: '1. Konverter & PDF',
    labelEn: '1. Converter & PDF',
    targetView: 'pdf-suite',
    tierBadge: 'T1/T2',
    status: 'ready',
  },
  {
    id: 'downloader',
    labelId: '2. Downloader & IDM',
    labelEn: '2. Downloader & IDM',
    targetView: 'downloader',
    tierBadge: 'T1/T3',
    status: 'ready',
  },
  {
    id: 'scanner',
    labelId: '3. Document Scanner',
    labelEn: '3. Document Scanner',
    targetView: 'scanner',
    tierBadge: 'T1/T5',
    status: 'ready',
  },
  {
    id: 'design-media',
    labelId: '4. Editing & Grafis',
    labelEn: '4. Editing & Graphics',
    targetView: 'image-lab',
    tierBadge: 'T1/T4',
    status: 'ready',
  },
  {
    id: '3d-cad',
    labelId: '5. 3D & CAD',
    labelEn: '5. 3D & CAD',
    targetView: 'launcher-hub',
    tierBadge: 'T2/T4',
    status: 'ready',
  },
  {
    id: 'office',
    labelId: '6. Office & Catatan',
    labelEn: '6. Office & Notes',
    targetView: 'notes',
    tierBadge: 'T1/T4',
    status: 'ready',
  },
  {
    id: 'utilities',
    labelId: '7. Transfer & Sistem',
    labelEn: '7. Transfer & System',
    targetView: 'localsend',
    tierBadge: 'T1/T2',
    status: 'ready',
  },
];

export interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  view: ViewId;
  keywords: string[];
}

export const COMMAND_ITEMS: CommandItem[] = [
  {
    id: 'cmd-home',
    title: 'Beranda & Universal Dropzone',
    subtitle: 'Dashboard utama & drag-drop file',
    view: 'home',
    keywords: ['home', 'beranda', 'dropzone', 'dashboard'],
  },
  {
    id: 'cmd-downloader',
    title: 'Multi-Stream Downloader (IDM-Style — Tier 1 Rust)',
    subtitle: 'Unduh file paralel HTTP Range (1-8 koneksi) + verifikasi SHA-256',
    view: 'downloader',
    keywords: ['download', 'unduh', 'idm', 'accelerator', 'range', 'reqwest'],
  },
  {
    id: 'cmd-scanner',
    title: 'Smart Document Scanner (Ala TapScanner — Tier 1 Rust)',
    subtitle: 'Auto-crop perspektif, filter B&W/Magic Color, ekspor PDF 0 watermark',
    view: 'scanner',
    keywords: ['scan', 'scanner', 'tapscanner', 'camscanner', 'dokumen', 'crop', 'pdf'],
  },
  {
    id: 'cmd-ocr',
    title: 'OCR Offline (ocrs 0.14 + rten 0.28 — Tier 1 Rust)',
    subtitle: 'Ekstrak teks dari foto/scan 100% lokal + simpan ke Catatan Markdown',
    view: 'scanner',
    keywords: ['ocr', 'ocrs', 'rten', 'text', 'teks', 'ekstrak', 'scan', 'onnx'],
  },
  {
    id: 'cmd-creative-studio',
    title: 'Creative Studio — Whiteboard & Screenshot Mockup (Tier 2)',
    subtitle: 'Kanvas gambar vektor, export PNG/JSON, & pembungkus mockup gradien',
    view: 'micro-apps',
    keywords: ['whiteboard', 'excalidraw', 'mockup', 'screenshot', 'canvas', 'craft', 'creative'],
  },
  {
    id: 'cmd-oxipng',
    title: 'PNG Optimizer (oxipng — Tier 1 Rust)',
    subtitle: 'Kompresi PNG lossless paralel dengan Rayon',
    view: 'image-lab',
    keywords: ['png', 'image', 'gambar', 'compress', 'kompres', 'oxipng'],
  },
  {
    id: 'cmd-pdf',
    title: 'PDF Suite (lopdf — Tier 1 Rust)',
    subtitle: 'Inspeksi, Gabung (Merge), & Pisah (Split) PDF lokal',
    view: 'pdf-suite',
    keywords: ['pdf', 'merge', 'gabung', 'split', 'pisah', 'lopdf', 'info'],
  },
  {
    id: 'cmd-micro',
    title: 'Micro-Apps Sandbox & Omni-Tools (Tier 2)',
    subtitle: 'JSON, Base64, SHA-256, Text Stats & Git Submodule iib0011/omni-tools',
    view: 'micro-apps',
    keywords: ['json', 'base64', 'hash', 'sha256', 'omni-tools', 'wasm', 'sandbox'],
  },
  {
    id: 'cmd-localsend',
    title: 'LocalSend LAN Transfer (Desktop ↔ Android — Tier 1 Rust)',
    subtitle: 'Kirim & terima file Wi-Fi lokal tanpa internet + SHA-256',
    view: 'localsend',
    keywords: ['localsend', 'airdrop', 'transfer', 'wifi', 'lan', 'kirim'],
  },
  {
    id: 'cmd-notes',
    title: 'Catatan Markdown Offline (pulldown-cmark — Tier 1 Rust)',
    subtitle: 'Editor scratchpad lokal, tabel GFM, checklist tugas & ekspor HTML',
    view: 'notes',
    keywords: ['notes', 'catatan', 'markdown', 'md', 'todo', 'scratchpad', 'office'],
  },
  {
    id: 'cmd-system',
    title: 'Fast Search (ripgrep/fd), Duplicate Finder & Bulk Renamer',
    subtitle: 'Pencari file duplikat 2-tahap ala czkawka & pengubah nama massal',
    view: 'system-tools',
    keywords: ['duplicate', 'duplikat', 'czkawka', 'rename', 'bulk', 'system', 'file'],
  },
  {
    id: 'cmd-vault',
    title: 'Vault AES-256-GCM, SHA-256, Password & QR SVG (Tier 1 Rust)',
    subtitle: 'Enkripsi file .omfg (Argon2id), verifikasi hash, password OsRng, & QR offline',
    view: 'vault',
    keywords: ['vault', 'encrypt', 'enkripsi', 'decrypt', 'aes', 'password', 'hash', 'sha256', 'qr', 'qrcode'],
  },
  {
    id: 'cmd-launcher',
    title: 'Unified Portable App Launcher (Tier 4)',
    subtitle: 'PhotoCraft, PDFCraft, CADCraft, Blender, FreeCAD, LibreOffice, Krita, OBS',
    view: 'launcher-hub',
    keywords: ['launcher', 'blender', 'freecad', 'librecad', 'libreoffice', 'onlyoffice', 'krita', 'obs', 'photocraft', 'cadcraft'],
  },
  {
    id: 'cmd-ocr',
    title: 'OCR Offline (ocrs Rust + RTen)',
    subtitle: 'Ekstrak teks dari foto/scan 100% offline & kirim ke Catatan Markdown',
    view: 'scanner',
    keywords: ['ocr', 'ocrs', 'rten', 'text', 'teks', 'ekstrak', 'scan', 'onnx'],
  },
  {
    id: 'cmd-creative',
    title: 'Creative Studio (Whiteboard & Mockup — Tier 2)',
    subtitle: 'Kanvas whiteboard vektor & screenshot mockup frame 100% lokal',
    view: 'micro-apps',
    keywords: ['whiteboard', 'canvas', 'mockup', 'screenshot', 'craft', 'excalidraw', 'draw'],
  },
  {
    id: 'cmd-disk',
    title: 'Disk Usage Analyzer (omni-sys — Tier 1 Rust)',
    subtitle: 'Peta subfolder terbesar, ekstensi file, file kosong & file paling besar',
    view: 'system-tools',
    keywords: ['disk', 'usage', 'storage', 'space', 'folder', 'size', 'ukuran', 'besar'],
  },
  {
    id: 'cmd-archive',
    title: 'Archive Manager ZIP Aman (omni-sys — Tier 1 Rust)',
    subtitle: 'Kompres ZIP DEFLATE, inspeksi isi & ekstrak aman anti Zip-Slip',
    view: 'system-tools',
    keywords: ['zip', 'archive', 'arsip', 'extract', 'ekstrak', 'compress', 'kompres'],
  },
  {
    id: 'cmd-3d-viewer',
    title: '3D Model Viewer STL/OBJ (Pillar 5 — Tier 2)',
    subtitle: 'Orbit, Zoom, Solid/Wireframe/X-Ray, BBox stats & Snapshot PNG offline',
    view: 'micro-apps',
    keywords: ['3d', 'stl', 'obj', 'cad', 'mesh', 'viewer', 'model', 'blender'],
  },
  {
    id: 'cmd-settings',
    title: 'Pengaturan, Sidecar Manager & Lisensi',
    subtitle: 'Tema Terang/Gelap, Bahasa ID/EN, Sidecar Manager (Tier 3), & Opsi B',
    view: 'settings',
    keywords: ['settings', 'pengaturan', 'theme', 'tema', 'license', 'lisensi', 'sidecar', 'yt-dlp', 'ffmpeg'],
  },
];
