import { useEffect, useState } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import {
  ScanLine,
  FolderOpen,
  Sparkles,
  FileDown,
  Trash2,
  FileText,
  Download,
  Copy,
  StickyNote,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  detectScanBounds,
  downloadOcrModels,
  exportScansToPdf,
  extractOcrText,
  formatBytes,
  getOcrModelsStatus,
  isTauriRuntime,
  processScanPage,
  saveMarkdownNote,
  type OcrDownloadEvent,
  type OcrModelsStatus,
  type OcrResult,
  type PdfInfo,
  type ScanFilter,
  type ScanPageResult,
} from '../lib/tauri';

interface ScannerViewProps {
  onToast: (level: string, message: string) => void;
  onOpenNotes?: () => void;
}

const FILTERS: { id: ScanFilter; label: string }[] = [
  { id: 'blackAndWhite', label: 'Hitam-Putih Tajam' },
  { id: 'magicColor', label: 'Magic Color' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'highContrast', label: 'High Contrast' },
  { id: 'original', label: 'Original' },
];

export function ScannerView({ onToast, onOpenNotes }: ScannerViewProps) {
  const [inputFiles, setInputFiles] = useState<string[]>([]);
  const [filter, setFilter] = useState<ScanFilter>('magicColor');
  const [autoCrop, setAutoCrop] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [scanned, setScanned] = useState<ScanPageResult[]>([]);
  const [exportedPdf, setExportedPdf] = useState<PdfInfo | null>(null);

  // Offline OCR (`ocrs` + `rten`) state
  const [ocrStatus, setOcrStatus] = useState<OcrModelsStatus | null>(null);
  const [downloadingOcr, setDownloadingOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrDownloadEvent | null>(null);
  const [runningOcr, setRunningOcr] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [ocrText, setOcrText] = useState('');

  useEffect(() => {
    getOcrModelsStatus().then(setOcrStatus).catch(() => {});
  }, []);

  const ensureTauri = () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk memproses scan & OCR secara lokal.');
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

  const handleDownloadOcrModels = async () => {
    if (!ensureTauri()) return;
    setDownloadingOcr(true);
    setOcrProgress(null);
    try {
      const status = await downloadOcrModels((ev) => setOcrProgress(ev));
      setOcrStatus(status);
      onToast('success', 'Model OCR offline (text-detection + text-recognition) siap digunakan!');
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setDownloadingOcr(false);
    }
  };

  const runOcrOnPath = async (imagePath: string) => {
    if (!ensureTauri()) return;
    setRunningOcr(true);
    try {
      const res = await extractOcrText(imagePath);
      setOcrResult(res);
      setOcrText(res.text);
      onToast('success', `OCR selesai: ${res.wordCount} kata diekstrak (${res.elapsedMs} ms).`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setRunningOcr(false);
    }
  };

  const handlePickAndOcr = async () => {
    if (!ensureTauri()) return;
    const selected = await open({
      multiple: false,
      filters: [{ name: 'Images for OCR', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    });
    if (!selected || Array.isArray(selected)) return;
    await runOcrOnPath(selected);
  };

  const handleCopyOcr = async () => {
    if (!ocrText) return;
    try {
      await navigator.clipboard.writeText(ocrText);
      onToast('success', 'Teks hasil OCR disalin ke clipboard.');
    } catch {
      onToast('error', 'Gagal menyalin teks ke clipboard.');
    }
  };

  const handleSendToNotes = async () => {
    if (!ensureTauri() || !ocrText.trim()) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const slug = `ocr-${stamp}`;
    const srcName = ocrResult?.inputPath.split(/[/\\]/).pop() ?? 'gambar';
    const md = `# Hasil OCR — ${srcName}\n\n> Diekstrak 100% offline dengan \`ocrs\` + \`rten\` (${ocrResult?.wordCount ?? 0} kata, ${ocrResult?.elapsedMs ?? 0} ms)\n\n${ocrText}\n`;
    try {
      await saveMarkdownNote(slug, md);
      onToast('success', `Disimpan ke Catatan Markdown (${slug}.md).`);
      onOpenNotes?.();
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

      {/* Offline Rust OCR Panel (ocrs + rten) */}
      <div className="of-card space-y-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--of-accent)' }}>
              OFFLINE AI OCR • `ocrs 0.14` + `rten 0.28` (0 MB di Installer Inti)
            </div>
            <h3 className="mt-1 flex items-center gap-2 text-lg font-bold">
              <FileText className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
              Ekstrak Teks Gambar (OCR Offline)
            </h3>
            <p className="mt-1 text-xs" style={{ color: 'var(--of-muted)' }}>
              Model neural ONNX (`text-detection.onnx` + `text-recognition.onnx`, ~{ocrStatus?.totalExpectedMb ?? 11.6} MB)
              diunduh sekali saat dibutuhkan dan dijalankan 100% lokal (aman untuk W^X Android & privasi penuh).
            </p>
          </div>

          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
            style={{
              background: ocrStatus?.ready ? 'rgba(16,185,129,0.14)' : 'rgba(245,158,11,0.14)',
              color: ocrStatus?.ready ? 'var(--of-success)' : 'var(--of-warning)',
            }}
          >
            {ocrStatus?.ready ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Model Siap
              </>
            ) : (
              <>
                <AlertCircle className="h-3.5 w-3.5" /> Model Belum Diunduh
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!ocrStatus?.ready && (
            <button
              disabled={downloadingOcr}
              onClick={handleDownloadOcrModels}
              className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {downloadingOcr ? 'Mengunduh Model...' : 'Unduh Model OCR (~11.6 MB)'}
            </button>
          )}
          <button
            disabled={runningOcr || downloadingOcr || !ocrStatus?.ready}
            onClick={handlePickAndOcr}
            className={`${ocrStatus?.ready ? 'of-btn-primary' : 'of-btn-secondary'} inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50`}
          >
            <FileText className="h-4 w-4" />
            {runningOcr ? 'Mengekstrak Teks...' : 'OCR Gambar Langsung'}
          </button>
          {ocrStatus && (
            <span className="truncate font-mono text-[10px]" style={{ color: 'var(--of-muted)' }}>
              {ocrStatus.modelsDir}
            </span>
          )}
        </div>

        {downloadingOcr && ocrProgress && (
          <div className="of-elevated space-y-1.5 rounded-lg p-3 text-xs">
            <div className="flex items-center justify-between font-semibold">
              <span>
                [{ocrProgress.step}/{ocrProgress.totalSteps}] {ocrProgress.modelName}
              </span>
              <span>{ocrProgress.percent.toFixed(1)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/30">
              <div
                className="h-full transition-all"
                style={{
                  width: `${Math.min(100, Math.max(2, ocrProgress.percent))}%`,
                  background: 'var(--of-accent)',
                }}
              />
            </div>
            <div style={{ color: 'var(--of-muted)' }}>
              {formatBytes(ocrProgress.downloadedBytes)}
              {ocrProgress.totalBytes ? ` / ${formatBytes(ocrProgress.totalBytes)}` : ''}
            </div>
          </div>
        )}

        {ocrResult && (
          <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--of-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div style={{ color: 'var(--of-muted)' }}>
                <b>{ocrResult.lineCount}</b> baris • <b>{ocrResult.wordCount}</b> kata •{' '}
                <b>{ocrResult.elapsedMs}</b> ms •{' '}
                <span className="font-mono">{ocrResult.inputPath.split(/[/\\]/).pop()}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleCopyOcr}
                  className="of-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold"
                >
                  <Copy className="h-3.5 w-3.5" /> Salin Teks
                </button>
                <button
                  onClick={handleSendToNotes}
                  className="of-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold"
                >
                  <StickyNote className="h-3.5 w-3.5" /> Simpan ke Catatan Markdown
                </button>
              </div>
            </div>
            <textarea
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              rows={8}
              placeholder="Tidak ada teks terdeteksi."
              className="of-elevated w-full rounded-lg p-3 font-mono text-xs outline-none"
            />
          </div>
        )}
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
                <div className="flex items-center gap-2">
                  <button
                    disabled={runningOcr || !ocrStatus?.ready}
                    onClick={() => runOcrOnPath(s.outputPath)}
                    className="of-btn-secondary inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold disabled:opacity-40"
                    title={ocrStatus?.ready ? 'Jalankan OCR offline pada halaman ini' : 'Unduh model OCR terlebih dahulu'}
                  >
                    <FileText className="h-3 w-3" /> OCR
                  </button>
                  <span className="font-semibold" style={{ color: 'var(--of-success)' }}>
                    {formatBytes(s.outputBytes)}
                  </span>
                </div>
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
