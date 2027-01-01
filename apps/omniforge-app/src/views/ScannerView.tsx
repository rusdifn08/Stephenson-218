import { useState } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { ScanLine, FolderOpen, Sparkles, FileDown, Trash2 } from 'lucide-react';
import {
  detectScanBounds,
  exportScansToPdf,
  formatBytes,
  isTauriRuntime,
  processScanPage,
  type PdfInfo,
  type ScanFilter,
  type ScanPageResult,
} from '../lib/tauri';

interface ScannerViewProps {
  onToast: (level: string, message: string) => void;
}

const FILTERS: { id: ScanFilter; label: string }[] = [
  { id: 'blackAndWhite', label: 'Hitam-Putih Tajam' },
  { id: 'magicColor', label: 'Magic Color' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'highContrast', label: 'High Contrast' },
  { id: 'original', label: 'Original' },
];

export function ScannerView({ onToast }: ScannerViewProps) {
  const [inputFiles, setInputFiles] = useState<string[]>([]);
  const [filter, setFilter] = useState<ScanFilter>('magicColor');
  const [autoCrop, setAutoCrop] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [scanned, setScanned] = useState<ScanPageResult[]>([]);
  const [exportedPdf, setExportedPdf] = useState<PdfInfo | null>(null);

  const ensureTauri = () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk memproses scan dokumen secara lokal.');
      return false;
    }
    return true;
  };

  const handlePick = async () => {
    if (!ensureTauri()) return;
    const selected = await open({
      multiple: true,
      filters: [{ name: 'Document Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    });
    if (!selected) return;
    setInputFiles(Array.isArray(selected) ? selected : [selected]);
    setExportedPdf(null);
  };

  const handleProcess = async () => {
    if (!ensureTauri() || inputFiles.length === 0) return;
    setProcessing(true);
    try {
      const results: ScanPageResult[] = [];
      for (const filePath of inputFiles) {
        const dotIdx = filePath.lastIndexOf('.');
        const base = dotIdx > 0 ? filePath.slice(0, dotIdx) : filePath;
        const outPath = `${base}.scanned.png`;
        const corners = autoCrop ? await detectScanBounds(filePath) : null;
        const res = await processScanPage(filePath, outPath, corners, filter);
        results.push(res);
      }
      setScanned((prev) => [...prev, ...results]);
      onToast('success', `${results.length} halaman dokumen berhasil dipindai & dirapikan!`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setProcessing(false);
    }
  };

  const handleExportPdf = async () => {
    if (!ensureTauri() || scanned.length === 0) return;
    const out = await save({
      defaultPath: 'scanned-document.pdf',
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (!out) return;
    try {
      const info = await exportScansToPdf(
        scanned.map((s) => s.outputPath),
        out,
      );
      setExportedPdf(info);
      onToast('success', `PDF multi-halaman berhasil diekspor (${info.pageCount} halaman, 0 watermark)!`);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="of-card p-6">
        <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
          TIER 1 • NATIVE RUST (`crates/omni-scanner` + `imageproc` + `lopdf`)
        </div>
        <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
          <ScanLine className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
          Smart Document Scanner (Ala TapScanner Gratis)
        </h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--of-muted)' }}>
          Deteksi tepi kertas otomatis, koreksi perspektif 4-titik, filter dokumen tajam, dan ekspor PDF multi-halaman
          <b> 0 watermark & tanpa batasan halaman</b>. *(Kamera langsung CameraX aktif pada build Android).*
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`${filter === f.id ? 'of-btn-primary' : 'of-btn-secondary'} rounded-full px-3 py-1.5 text-xs font-semibold`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoCrop}
              onChange={(e) => setAutoCrop(e.target.checked)}
            />
            <span>Auto Perspective Crop (Deteksi tepi kertas otomatis)</span>
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handlePick}
              className="of-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
            >
              <FolderOpen className="h-4 w-4" /> Pilih Foto ({inputFiles.length})
            </button>
            <button
              disabled={inputFiles.length === 0 || processing}
              onClick={handleProcess}
              className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" /> {processing ? 'Memproses...' : 'Proses Scan'}
            </button>
          </div>
        </div>
      </div>

      {scanned.length > 0 && (
        <div className="of-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">Antrean Halaman Hasil Scan ({scanned.length})</h3>
            <div className="flex gap-2">
              <button
                onClick={() => setScanned([])}
                className="of-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                <Trash2 className="h-3.5 w-3.5" /> Bersihkan
              </button>
              <button
                onClick={handleExportPdf}
                className="of-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold"
              >
                <FileDown className="h-3.5 w-3.5" /> Ekspor ke PDF ({scanned.length} hal.)
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            {scanned.map((s, idx) => (
              <div key={`${s.outputPath}-${idx}`} className="of-elevated flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate font-mono font-semibold">
                    #{idx + 1} {s.outputPath.split(/[/\\]/).pop()}
                  </div>
                  <div style={{ color: 'var(--of-muted)' }}>
                    {s.width}×{s.height} px • Filter: {s.filter} • {s.cropped ? 'Auto-cropped' : 'Full frame'}
                  </div>
                </div>
                <span className="font-semibold" style={{ color: 'var(--of-success)' }}>
                  {formatBytes(s.outputBytes)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {exportedPdf && (
        <div className="of-card p-4 text-xs" style={{ borderColor: 'var(--of-success)' }}>
          <b style={{ color: 'var(--of-success)' }}>PDF Berhasil Diekspor:</b>{' '}
          <span className="font-mono">{exportedPdf.path}</span> ({exportedPdf.pageCount} halaman,{' '}
          {formatBytes(exportedPdf.fileSizeBytes)})
        </div>
      )}
    </div>
  );
}
