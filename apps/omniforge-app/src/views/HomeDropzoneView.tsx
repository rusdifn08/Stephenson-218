import { useState, type DragEvent } from 'react';
import { Upload, ChevronRight, ArrowUpRight } from 'lucide-react';
import { AppIcon, type AppIconId } from '../components/AppIcons';
import { SmartClipboardBar } from '../components/SmartClipboardBar';
import type { ViewId } from '../data/pillars';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';

interface DroppedFileInfo {
  name: string;
  ext: string;
  iconId: AppIconId;
  recommendation: string;
  targetView: ViewId;
}

function classifyFile(fileName: string): DroppedFileInfo {
  const parts = fileName.split('.');
  const ext = parts.length > 1 ? parts.pop()!.toLowerCase() : '';
  if (['png'].includes(ext)) {
    return { name: fileName, ext: `.${ext}`, iconId: 'image-lab', recommendation: 'Kompres lossless PNG atau konversi format di Image Lab', targetView: 'image-lab' };
  }
  if (['jpg', 'jpeg', 'webp'].includes(ext)) {
    return { name: fileName, ext: `.${ext}`, iconId: 'scanner', recommendation: 'Rapikan dokumen, crop perspektif & OCR di Scanner', targetView: 'scanner' };
  }
  if (['pdf'].includes(ext)) {
    return { name: fileName, ext: `.${ext}`, iconId: 'pdf-suite', recommendation: 'Inspeksi, gabung, pisah, putar & watermark di PDF Suite', targetView: 'pdf-suite' };
  }
  if (['zip'].includes(ext)) {
    return { name: fileName, ext: `.${ext}`, iconId: 'archive-zip', recommendation: 'Inspeksi isi & ekstrak aman (anti Zip-Slip)', targetView: 'system-tools' };
  }
  if (['stl', 'obj'].includes(ext)) {
    return { name: fileName, ext: `.${ext}`, iconId: 'viewer-3d', recommendation: 'Pratinjau di 3D Model Viewer atau buka di Blender/FreeCAD', targetView: 'micro-apps' };
  }
  if (['blend', 'fcstd', 'dxf', 'dwg', 'docx', 'xlsx', 'pptx', 'kra', 'psd'].includes(ext)) {
    return { name: fileName, ext: `.${ext}`, iconId: 'launcher-hub', recommendation: 'Luncurkan aplikasi terkait melalui Portable App Hub', targetView: 'launcher-hub' };
  }
  return { name: fileName, ext: ext ? `.${ext}` : '(file)', iconId: 'quick-tools', recommendation: 'Olah cepat di Quick Tools Sandbox', targetView: 'micro-apps' };
}

type AppCategory = 'all' | 'docs' | 'media' | 'system' | 'security';

interface AppCardDef {
  id: string;
  icon: AppIconId;
  title: string;
  desc: string;
  tags: string[];
  category: Exclude<AppCategory, 'all'>;
  target: ViewId;
}

const BUILTIN_APPS: AppCardDef[] = [
  {
    id: 'scanner',
    icon: 'scanner',
    title: 'Document Scanner & OCR',
    desc: 'Deteksi tepi kertas, koreksi perspektif, OCR offline & ekspor PDF tanpa watermark.',
    tags: ['PDF', 'OCR', 'Auto-Crop'],
    category: 'docs',
    target: 'scanner',
  },
  {
    id: 'pdf-suite',
    icon: 'pdf-suite',
    title: 'PDF Suite',
    desc: 'Inspeksi halaman, gabung, pisah rentang, rotasi 90°–270° & watermark teks.',
    tags: ['Merge', 'Split', 'Rotate'],
    category: 'docs',
    target: 'pdf-suite',
  },
  {
    id: 'notes',
    icon: 'notes',
    title: 'Catatan Markdown',
    desc: 'Editor GFM lokal dengan checklist, tabel, live preview aman & ekspor HTML.',
    tags: ['GFM', 'Lokal', 'HTML'],
    category: 'docs',
    target: 'notes',
  },
  {
    id: 'image-lab',
    icon: 'image-lab',
    title: 'Image Lab',
    desc: 'Optimasi PNG lossless paralel (oxipng) & konversi massal WebP, JPG, BMP, ICO.',
    tags: ['oxipng', 'WebP', 'Resize'],
    category: 'media',
    target: 'image-lab',
  },
  {
    id: 'downloader',
    icon: 'downloader',
    title: 'Downloader & Media Hub',
    desc: 'Unduh paralel 1–8 koneksi HTTP Range, runner yt-dlp & konverter FFmpeg.',
    tags: ['IDM 8x', 'yt-dlp', 'FFmpeg'],
    category: 'media',
    target: 'downloader',
  },
  {
    id: 'creative-studio',
    icon: 'creative-studio',
    title: 'Creative Studio',
    desc: 'Kanvas whiteboard vektor & pembungkus screenshot mockup berbingkai gradien.',
    tags: ['Whiteboard', 'Mockup', 'PNG'],
    category: 'media',
    target: 'micro-apps',
  },
  {
    id: 'viewer-3d',
    icon: 'viewer-3d',
    title: '3D Model Viewer',
    desc: 'Penampil model STL & OBJ offline dengan mode Solid, Wireframe & X-Ray.',
    tags: ['STL', 'OBJ', 'CAD'],
    category: 'media',
    target: 'micro-apps',
  },
  {
    id: 'localsend',
    icon: 'localsend',
    title: 'LocalSend LAN',
    desc: 'Transfer file cepat antar PC dan Android via Wi-Fi lokal + cek SHA-256.',
    tags: ['Wi-Fi', 'P2P', 'Lossless'],
    category: 'system',
    target: 'localsend',
  },
  {
    id: 'disk-analyzer',
    icon: 'disk-analyzer',
    title: 'Disk & ZIP Manager',
    desc: 'Peta penggunaan folder, ekstensi terbesar, buat ZIP DEFLATE & ekstrak aman.',
    tags: ['Disk Map', 'ZIP', 'Anti Zip-Slip'],
    category: 'system',
    target: 'system-tools',
  },
  {
    id: 'system-tools',
    icon: 'system-tools',
    title: 'Fast Search & Sistem',
    desc: 'Pencarian regex ripgrep/fd, pemindai file duplikat 2-tahap & bulk renamer.',
    tags: ['ripgrep', 'Duplikat', 'Rename'],
    category: 'system',
    target: 'system-tools',
  },
  {
    id: 'vault',
    icon: 'vault',
    title: 'Vault, Hash & QR',
    desc: 'Enkripsi file AES-256-GCM + Argon2id (.omfg), cek SHA-256 & QR Code SVG.',
    tags: ['AES-256', 'SHA-256', 'QR'],
    category: 'security',
    target: 'vault',
  },
  {
    id: 'quick-tools',
    icon: 'quick-tools',
    title: 'Quick Tools Sandbox',
    desc: 'Formatter JSON, Base64, CSV ↔ Tabel Markdown, penguji Regex, UUID & waktu.',
    tags: ['JSON', 'CSV', 'Regex'],
    category: 'security',
    target: 'micro-apps',
  },
];

const FEATURED_PORTABLE: { id: AppIconId; name: string; role: string }[] = [
  { id: 'blender', name: 'Blender', role: '3D & Animasi' },
  { id: 'freecad', name: 'FreeCAD', role: 'Parametric CAD' },
  { id: 'krita', name: 'Krita', role: 'Ilustrasi 2D' },
  { id: 'libreoffice', name: 'LibreOffice', role: 'Office Suite' },
  { id: 'obs-studio', name: 'OBS Studio', role: 'Rekam & Stream' },
  { id: 'storytold-photocraft', name: 'PhotoCraft', role: 'Editor Foto' },
  { id: 'storytold-cadcraft', name: 'CADCraft', role: 'Drafting 2D' },
  { id: 'storytold-pdfcraft', name: 'PDFCraft', role: 'Editor PDF' },
];

const CATEGORIES: { id: AppCategory; labelId: string; labelEn: string }[] = [
  { id: 'all', labelId: 'Semua', labelEn: 'All' },
  { id: 'docs', labelId: 'Dokumen & OCR', labelEn: 'Docs & OCR' },
  { id: 'media', labelId: 'Media & 3D', labelEn: 'Media & 3D' },
  { id: 'system', labelId: 'Sistem & Transfer', labelEn: 'System & LAN' },
  { id: 'security', labelId: 'Keamanan & Dev', labelEn: 'Security & Dev' },
];

interface HomeDropzoneViewProps {
  lang: Lang;
  onNavigate: (view: ViewId) => void;
  onToast: (level: string, message: string) => void;
}

export function HomeDropzoneView({ lang, onNavigate, onToast }: HomeDropzoneViewProps) {
  const t = TRANSLATIONS[lang];
  const [category, setCategory] = useState<AppCategory>('all');
  const [dragging, setDragging] = useState(false);
  const [dropped, setDropped] = useState<DroppedFileInfo[]>([]);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    setDropped(files.map((f) => classifyFile(f.name)));
  };

  const visibleApps = BUILTIN_APPS.filter((a) => category === 'all' || a.category === category);

  return (
    <div className="space-y-6">
      {/* Compact Workspace Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {lang === 'id' ? 'Workspace OmniForge' : 'OmniForge Workspace'}
          </h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--of-muted)' }}>
            {lang === 'id'
              ? 'Koleksi alat dokumen, media, 3D, dan utilitas sistem yang berjalan penuh di perangkat Anda.'
              : 'All-in-one document, media, 3D, and system tools running entirely on your device.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="of-chip font-medium">12 Modul Bawaan</span>
          <span className="of-chip font-medium">10 Aplikasi Portable</span>
          <span className="of-chip font-mono">v0.4.0</span>
        </div>
      </div>

      {/* Compact Universal Dropzone Strip */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className="of-card flex flex-wrap items-center justify-between gap-3 border-dashed px-4 py-3 transition-colors"
        style={{
          borderColor: dragging ? 'var(--of-accent)' : 'var(--of-border-strong)',
          background: dragging ? 'var(--of-accent-soft)' : 'var(--of-surface)',
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            style={{ background: 'var(--of-surface-elevated)', border: '1px solid var(--of-border)', color: dragging ? 'var(--of-accent)' : 'var(--of-muted)' }}
          >
            <Upload className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold">{t.dropzoneTitle}</div>
            <div className="truncate text-[11.5px]" style={{ color: 'var(--of-muted)' }}>
              {t.dropzoneSubtitle}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['.pdf', '.png', '.zip', '.stl', '.blend'].map((ext) => (
            <span key={ext} className="of-chip font-mono">{ext}</span>
          ))}
        </div>
      </div>

      {dropped.length > 0 && (
        <div className="of-card space-y-2.5 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--of-muted)' }}>
              {t.recommendedActions} ({dropped.length})
            </h3>
            <button onClick={() => setDropped([])} className="of-btn-secondary rounded-md px-2.5 py-1 text-[11px] font-medium">
              {t.clearFiles}
            </button>
          </div>
          <div className="space-y-1.5">
            {dropped.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="of-elevated flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <AppIcon id={f.iconId} size="sm" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{f.name}</div>
                    <div className="truncate text-[11px]" style={{ color: 'var(--of-muted)' }}>{f.recommendation}</div>
                  </div>
                </div>
                <button
                  onClick={() => onNavigate(f.targetView)}
                  className="of-btn-primary rounded-md px-3 py-1.5 text-[11.5px] font-semibold"
                >
                  Buka Alat
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Built-in Applications Catalog */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--of-subtle)' }}>
            {lang === 'id' ? 'Aplikasi Bawaan' : 'Built-in Applications'}
          </h2>
          <div className="of-segmented">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`of-seg-btn ${category === c.id ? 'of-seg-btn-active' : ''}`}
              >
                {lang === 'id' ? c.labelId : c.labelEn}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleApps.map((app) => (
            <button
              key={app.id}
              onClick={() => onNavigate(app.target)}
              className="of-card-interactive group flex flex-col justify-between p-4 text-left"
            >
              <div className="flex items-start gap-3.5">
                <AppIcon id={app.icon} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13.5px] font-semibold tracking-tight">{app.title}</span>
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                      style={{ color: 'var(--of-subtle)' }}
                    />
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed" style={{ color: 'var(--of-muted)' }}>
                    {app.desc}
                  </p>
                </div>
              </div>
              <div className="mt-3.5 flex flex-wrap gap-1.5 border-t pt-2.5" style={{ borderColor: 'var(--of-border)' }}>
                {app.tags.map((tag) => (
                  <span key={tag} className="of-chip font-mono text-[10px]">{tag}</span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Portable Ecosystem Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--of-subtle)' }}>
            {lang === 'id' ? 'Ekosistem Portable Desktop' : 'Desktop Portable Ecosystem'}
          </h2>
          <button
            onClick={() => onNavigate('launcher-hub')}
            className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
            style={{ color: 'var(--of-accent)' }}
          >
            {lang === 'id' ? 'Kelola di Launcher Hub' : 'Manage in Launcher Hub'}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
          {FEATURED_PORTABLE.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate('launcher-hub')}
              className="of-card-interactive flex flex-col items-center gap-2 px-2 py-3.5 text-center"
            >
              <AppIcon id={item.id} size="md" />
              <div className="min-w-0 w-full">
                <div className="truncate text-[12px] font-semibold">{item.name}</div>
                <div className="truncate text-[10px]" style={{ color: 'var(--of-subtle)' }}>
                  {item.role}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Opt-in Smart Clipboard Bar */}
      <SmartClipboardBar onNavigate={onNavigate} onToast={onToast} />
    </div>
  );
}
