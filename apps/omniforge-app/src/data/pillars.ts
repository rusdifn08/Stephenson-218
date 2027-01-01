import type { AppIconId } from '../components/AppIcons';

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
  { id: 'converter-pdf', labelId: 'Konverter & PDF', labelEn: 'Converter & PDF', targetView: 'pdf-suite', tierBadge: 'PDF', status: 'ready' },
  { id: 'downloader', labelId: 'Downloader & Media', labelEn: 'Downloader & Media', targetView: 'downloader', tierBadge: 'IDM', status: 'ready' },
  { id: 'scanner', labelId: 'Document Scanner', labelEn: 'Document Scanner', targetView: 'scanner', tierBadge: 'OCR', status: 'ready' },
  { id: 'design-media', labelId: 'Editing & Grafis', labelEn: 'Editing & Graphics', targetView: 'image-lab', tierBadge: 'IMG', status: 'ready' },
  { id: '3d-cad', labelId: '3D & CAD', labelEn: '3D & CAD', targetView: 'launcher-hub', tierBadge: '3D', status: 'ready' },
  { id: 'office', labelId: 'Office & Catatan', labelEn: 'Office & Notes', targetView: 'notes', tierBadge: 'MD', status: 'ready' },
  { id: 'utilities', labelId: 'Transfer & Sistem', labelEn: 'Transfer & System', targetView: 'localsend', tierBadge: 'LAN', status: 'ready' },
];

export interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  view: ViewId;
  iconId: AppIconId;
  keywords: string[];
}

export const COMMAND_ITEMS: CommandItem[] = [
  {
    id: 'cmd-home',
    title: 'Beranda & Launcher',
    subtitle: 'Katalog aplikasi lokal & dropzone file universal',
    view: 'home',
    iconId: 'home',
    keywords: ['home', 'beranda', 'dropzone', 'dashboard', 'launcher'],
  },
  {
    id: 'cmd-scanner',
    title: 'Document Scanner',
    subtitle: 'Auto-crop perspektif, filter tajam & ekspor PDF tanpa watermark',
    view: 'scanner',
    iconId: 'scanner',
    keywords: ['scan', 'scanner', 'tapscanner', 'camscanner', 'dokumen', 'crop', 'pdf'],
  },
  {
    id: 'cmd-ocr',
    title: 'OCR Offline (ocrs)',
    subtitle: 'Ekstrak teks dari foto/scan offline & simpan ke Catatan',
    view: 'scanner',
    iconId: 'ocr',
    keywords: ['ocr', 'ocrs', 'rten', 'text', 'teks', 'ekstrak', 'scan', 'onnx'],
  },
  {
    id: 'cmd-pdf',
    title: 'PDF Suite',
    subtitle: 'Inspeksi, gabung, pisah, putar halaman & watermark PDF',
    view: 'pdf-suite',
    iconId: 'pdf-suite',
    keywords: ['pdf', 'merge', 'gabung', 'split', 'pisah', 'lopdf', 'rotate', 'watermark'],
  },
  {
    id: 'cmd-oxipng',
    title: 'Image Lab',
    subtitle: 'Kompres PNG lossless (oxipng) & konversi WebP/JPG/BMP/ICO',
    view: 'image-lab',
    iconId: 'image-lab',
    keywords: ['png', 'image', 'gambar', 'compress', 'kompres', 'oxipng', 'webp', 'ico', 'resize'],
  },
  {
    id: 'cmd-downloader',
    title: 'Downloader & Media Hub',
    subtitle: 'Multi-stream HTTP Range (1–8x), yt-dlp & FFmpeg lokal',
    view: 'downloader',
    iconId: 'downloader',
    keywords: ['download', 'unduh', 'idm', 'accelerator', 'range', 'yt-dlp', 'ffmpeg'],
  },
  {
    id: 'cmd-notes',
    title: 'Catatan Markdown',
    subtitle: 'Editor GFM lokal dengan live preview & ekspor HTML',
    view: 'notes',
    iconId: 'notes',
    keywords: ['notes', 'catatan', 'markdown', 'md', 'todo', 'scratchpad', 'office'],
  },
  {
    id: 'cmd-creative',
    title: 'Creative Studio',
    subtitle: 'Whiteboard vektor & Screenshot Mockup Studio offline',
    view: 'micro-apps',
    iconId: 'creative-studio',
    keywords: ['whiteboard', 'canvas', 'mockup', 'screenshot', 'craft', 'excalidraw', 'draw'],
  },
  {
    id: 'cmd-3d-viewer',
    title: '3D Model Viewer (STL / OBJ)',
    subtitle: 'Orbit, Zoom, Solid/Wireframe/X-Ray & Snapshot PNG',
    view: 'micro-apps',
    iconId: 'viewer-3d',
    keywords: ['3d', 'stl', 'obj', 'cad', 'mesh', 'viewer', 'model', 'blender'],
  },
  {
    id: 'cmd-micro',
    title: 'Quick Tools Sandbox',
    subtitle: 'JSON, Base64, SHA-256, CSV↔Table, Regex, UUID & Timestamp',
    view: 'micro-apps',
    iconId: 'quick-tools',
    keywords: ['json', 'base64', 'hash', 'csv', 'regex', 'uuid', 'timestamp', 'omni-tools'],
  },
  {
    id: 'cmd-localsend',
    title: 'LocalSend LAN',
    subtitle: 'Kirim & terima file Wi-Fi lokal antar PC dan Android',
    view: 'localsend',
    iconId: 'localsend',
    keywords: ['localsend', 'airdrop', 'transfer', 'wifi', 'lan', 'kirim'],
  },
  {
    id: 'cmd-system',
    title: 'Fast Search & Duplikat',
    subtitle: 'Pencarian ripgrep/fd, duplicate finder & bulk renamer',
    view: 'system-tools',
    iconId: 'system-tools',
    keywords: ['search', 'ripgrep', 'fd', 'duplicate', 'duplikat', 'czkawka', 'rename', 'bulk'],
  },
  {
    id: 'cmd-disk',
    title: 'Disk Usage Analyzer',
    subtitle: 'Peta subfolder terbesar, ekstensi file & file kosong',
    view: 'system-tools',
    iconId: 'disk-analyzer',
    keywords: ['disk', 'usage', 'storage', 'space', 'folder', 'size', 'ukuran'],
  },
  {
    id: 'cmd-archive',
    title: 'Archive Manager (ZIP)',
    subtitle: 'Buat arsip DEFLATE, inspeksi isi & ekstrak aman anti Zip-Slip',
    view: 'system-tools',
    iconId: 'archive-zip',
    keywords: ['zip', 'archive', 'arsip', 'extract', 'ekstrak', 'compress'],
  },
  {
    id: 'cmd-vault',
    title: 'Vault, Hash & QR Offline',
    subtitle: 'Enkripsi AES-256-GCM (.omfg), SHA-256, password & QR SVG',
    view: 'vault',
    iconId: 'vault',
    keywords: ['vault', 'encrypt', 'enkripsi', 'decrypt', 'aes', 'password', 'hash', 'qr'],
  },
  {
    id: 'cmd-launcher',
    title: 'Portable App Hub',
    subtitle: 'Blender, FreeCAD, Krita, LibreOffice, OBS, PhotoCraft, CADCraft',
    view: 'launcher-hub',
    iconId: 'launcher-hub',
    keywords: ['launcher', 'blender', 'freecad', 'librecad', 'libreoffice', 'onlyoffice', 'krita', 'obs', 'photocraft', 'cadcraft'],
  },
  {
    id: 'cmd-settings',
    title: 'Pengaturan & Sidecar',
    subtitle: 'Tema Terang/Gelap, Bahasa ID/EN & manajemen engine sidecar',
    view: 'settings',
    iconId: 'settings',
    keywords: ['settings', 'pengaturan', 'theme', 'tema', 'license', 'sidecar', 'yt-dlp', 'ffmpeg'],
  },
];
