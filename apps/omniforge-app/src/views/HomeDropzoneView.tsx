import { useState, type DragEvent } from 'react';
import {
  Upload,
  ImageDown,
  FileText,
  Blocks,
  Rocket,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { ViewId } from '../data/pillars';
import type { Lang } from '../i18n/translations';
import { SmartClipboardBar } from '../components/SmartClipboardBar';
import { TRANSLATIONS } from '../i18n/translations';

interface DroppedFileInfo {
  name: string;
  ext: string;
  recommendation: string;
  targetView: ViewId;
}

function classifyFile(fileName: string): DroppedFileInfo {
  const parts = fileName.split('.');
  const ext = parts.length > 1 ? parts.pop()!.toLowerCase() : '';
  if (['png'].includes(ext)) {
    return {
      name: fileName,
      ext: `.${ext}`,
      recommendation: 'Kompres Lossless (oxipng — Tier 1 Rust)',
      targetView: 'image-lab',
    };
  }
  if (['jpg', 'jpeg', 'webp'].includes(ext)) {
    return {
      name: fileName,
      ext: `.${ext}`,
      recommendation: 'Pindai / Rapikan Dokumen (Smart Scanner — Tier 1 Rust)',
      targetView: 'scanner',
    };
  }
  if (['pdf'].includes(ext)) {
    return {
      name: fileName,
      ext: `.${ext}`,
      recommendation: 'Inspeksi / Gabung / Pisah (lopdf — Tier 1 Rust)',
      targetView: 'pdf-suite',
    };
  }
  if (['zip'].includes(ext)) {
    return {
      name: fileName,
      ext: `.${ext}`,
      recommendation: 'Inspeksi / Ekstrak Aman ZIP (omni-sys — Tier 1 Rust)',
      targetView: 'system-tools',
    };
  }
  if (['stl', 'obj'].includes(ext)) {
    return {
      name: fileName,
      ext: `.${ext}`,
      recommendation: 'Pratinjau 3D Viewer (STL/OBJ — Tier 2) atau Buka di Blender/FreeCAD',
      targetView: 'micro-apps',
    };
  }
  if (['blend', 'fcstd', 'dxf', 'dwg', 'docx', 'xlsx', 'pptx', 'kra', 'psd'].includes(ext)) {
    return {
      name: fileName,
      ext: `.${ext}`,
      recommendation: 'Buka via Portable App Launcher (Tier 4)',
      targetView: 'launcher-hub',
    };
  }
  return {
    name: fileName,
    ext: ext ? `.${ext}` : '(file)',
    recommendation: 'Olah di Quick Tools Sandbox / Omni-Tools (Tier 2)',
    targetView: 'micro-apps',
  };
}

interface HomeDropzoneViewProps {
  lang: Lang;
  onNavigate: (view: ViewId) => void;
  onToast: (level: string, message: string) => void;
}

export function HomeDropzoneView({ lang, onNavigate, onToast }: HomeDropzoneViewProps) {
  const t = TRANSLATIONS[lang];
  const [dragging, setDragging] = useState(false);
  const [dropped, setDropped] = useState<DroppedFileInfo[]>([]);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    setDropped(files.map((f) => classifyFile(f.name)));
  };

  return (
    <div className="space-y-6">
      {/* Universal Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className="of-card flex flex-col items-center justify-center border-2 border-dashed p-10 text-center transition-colors"
        style={{
          borderColor: dragging ? 'var(--of-accent)' : 'var(--of-border)',
          background: dragging ? 'rgba(59, 130, 246, 0.08)' : 'var(--of-surface)',
        }}
      >
        <div
          className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ background: 'rgba(59, 130, 246, 0.14)', color: 'var(--of-accent)' }}
        >
          <Upload className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold">{t.dropzoneTitle}</h2>
        <p className="mt-1 max-w-xl text-sm" style={{ color: 'var(--of-muted)' }}>
          {t.dropzoneSubtitle}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs">
          <span className="of-elevated inline-flex items-center gap-1 rounded-full px-3 py-1">
            <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--of-success)' }} />
            {t.dropzoneHint}
          </span>
          <span className="of-elevated inline-flex items-center gap-1 rounded-full px-3 py-1">
            <Smartphone className="h-3.5 w-3.5" style={{ color: 'var(--of-accent)' }} />
            Desktop + Android-Ready
          </span>
        </div>
      </div>

      {dropped.length > 0 && (
        <div className="of-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">{t.recommendedActions}</h3>
            <button
              onClick={() => setDropped([])}
              className="of-btn-secondary rounded-lg px-3 py-1 text-xs font-medium"
            >
              {t.clearFiles}
            </button>
          </div>
          <div className="space-y-2">
            {dropped.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="of-elevated flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-2.5"
              >
                <div>
                  <div className="text-sm font-semibold">{f.name}</div>
                  <div className="text-xs" style={{ color: 'var(--of-muted)' }}>
                    {f.recommendation}
                  </div>
                </div>
                <button
                  onClick={() => onNavigate(f.targetView)}
                  className="of-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  Buka Alat
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Opt-in Smart Clipboard Bar (FR-02) */}
      <SmartClipboardBar onNavigate={onNavigate} onToast={onToast} />

      {/* Quick Launch PoC Cards */}
      <div>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider" style={{ color: 'var(--of-muted)' }}>
          {t.architectureTitle}
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <button
            onClick={() => onNavigate('image-lab')}
            className="of-card p-5 text-left transition-colors hover:border-blue-500"
          >
            <ImageDown className="mb-3 h-6 w-6" style={{ color: 'var(--of-accent)' }} />
            <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
              TIER 1 • NATIVE RUST
            </div>
            <div className="mt-1 font-bold">Image Lab (`oxipng`)</div>
            <p className="mt-1 text-xs" style={{ color: 'var(--of-muted)' }}>
              Kompresi PNG lossless paralel via Rayon + progres Tauri Channel real-time.
            </p>
          </button>

          <button
            onClick={() => onNavigate('pdf-suite')}
            className="of-card p-5 text-left transition-colors hover:border-blue-500"
          >
            <FileText className="mb-3 h-6 w-6" style={{ color: 'var(--of-accent)' }} />
            <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
              TIER 1 • NATIVE RUST
            </div>
            <div className="mt-1 font-bold">PDF Suite (`lopdf`)</div>
            <p className="mt-1 text-xs" style={{ color: 'var(--of-muted)' }}>
              Inspeksi halaman, gabung multi-PDF, dan pisah rentang halaman 100% offline.
            </p>
          </button>

          <button
            onClick={() => onNavigate('micro-apps')}
            className="of-card p-5 text-left transition-colors hover:border-blue-500"
          >
            <Blocks className="mb-3 h-6 w-6" style={{ color: 'var(--of-accent)' }} />
            <div className="text-xs font-semibold" style={{ color: 'var(--of-accent)' }}>
              TIER 2 • SANDBOXED WEB
            </div>
            <div className="mt-1 font-bold">Micro-Apps & Omni-Tools</div>
            <p className="mt-1 text-xs" style={{ color: 'var(--of-muted)' }}>
              Quick Tools via `@omniforge/bridge` + status submodule `iib0011/omni-tools`.
            </p>
          </button>

          <button
            onClick={() => onNavigate('launcher-hub')}
            className="of-card p-5 text-left transition-colors hover:border-blue-500"
          >
            <Rocket className="mb-3 h-6 w-6" style={{ color: 'var(--of-warning)' }} />
            <div className="text-xs font-semibold" style={{ color: 'var(--of-warning)' }}>
              TIER 4 • PORTABLE HUB
            </div>
            <div className="mt-1 font-bold">Portable App Launcher</div>
            <p className="mt-1 text-xs" style={{ color: 'var(--of-muted)' }}>
              Katalog PhotoCraft, PDFCraft, CADCraft, Blender, FreeCAD, LibreOffice, Krita, OBS.
            </p>
          </button>
        </div>
      </div>
    </div>
  );
}
