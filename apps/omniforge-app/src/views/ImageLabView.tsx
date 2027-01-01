import { useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { ImageDown, FolderOpen, Play, ArrowRightLeft } from 'lucide-react';
import {
  compressPngBatch,
  convertImageBatch,
  formatBytes,
  isTauriRuntime,
  type ImageConvertResult,
  type PngCompressResult,
  type TargetImageFormat,
} from '../lib/tauri';

interface ImageLabViewProps {
  onToast: (level: string, message: string) => void;
}

const FORMATS: { id: TargetImageFormat; label: string }[] = [
  { id: 'webp', label: 'WebP' },
  { id: 'jpeg', label: 'JPG' },
  { id: 'png', label: 'PNG' },
  { id: 'bmp', label: 'BMP' },
  { id: 'ico', label: 'ICO (<=256px)' },
];

export function ImageLabView({ onToast }: ImageLabViewProps) {
  const [tab, setTab] = useState<'oxipng' | 'convert'>('oxipng');

  // oxipng state
  const [files, setFiles] = useState<string[]>([]);
  const [level, setLevel] = useState(3);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentItem, setCurrentItem] = useState('');
  const [results, setResults] = useState<PngCompressResult[]>([]);

  // converter state
  const [convFiles, setConvFiles] = useState<string[]>([]);
  const [format, setFormat] = useState<TargetImageFormat>('webp');
  const [maxWidth, setMaxWidth] = useState('');
  const [maxHeight, setMaxHeight] = useState('');
  const [quality, setQuality] = useState(86);
  const [converting, setConverting] = useState(false);
  const [convResults, setConvResults] = useState<ImageConvertResult[]>([]);

  const handlePickPng = async () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk memilih file lokal dengan oxipng.');
      return;
    }
    const selected = await open({
      multiple: true,
      filters: [{ name: 'PNG Images', extensions: ['png'] }],
    });
    if (!selected) return;
    setFiles(Array.isArray(selected) ? selected : [selected]);
    setResults([]);
  };

  const handleCompress = async () => {
    if (files.length === 0) return;
    setRunning(true);
    setProgress(0);
    setResults([]);
    try {
      const res = await compressPngBatch(files, level, null, (evt) => {
        if (evt.event === 'progress') {
          setProgress(evt.data.percent ?? 0);
          setCurrentItem(evt.data.currentItem ?? '');
        } else if (evt.event === 'completed') {
          setProgress(100);
        }
      });
      setResults(res);
      onToast('success', `Berhasil mengompresi ${res.length} file PNG!`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setRunning(false);
    }
  };

  const handlePickConv = async () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk mengonversi gambar lokal.');
      return;
    }
    const selected = await open({
      multiple: true,
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'ico'] }],
    });
    if (!selected) return;
    setConvFiles(Array.isArray(selected) ? selected : [selected]);
    setConvResults([]);
  };

  const handleConvert = async () => {
    if (convFiles.length === 0) return;
    setConverting(true);
    setConvResults([]);
    try {
      const res = await convertImageBatch(
        convFiles,
        {
          format,
          maxWidth: maxWidth.trim() ? Number(maxWidth) : null,
          maxHeight: maxHeight.trim() ? Number(maxHeight) : null,
          jpegQuality: quality,
        },
        null,
      );
      setConvResults(res);
      onToast('success', `Berhasil mengonversi ${res.length} gambar ke ${format.toUpperCase()}!`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setConverting(false);
    }
  };

  const totalOrig = results.reduce((s, r) => s + r.originalBytes, 0);
  const totalOpt = results.reduce((s, r) => s + r.optimizedBytes, 0);
  const totalSaved = totalOrig - totalOpt;

  return (
    <div className="space-y-5">
      <div className="of-card flex flex-wrap items-center justify-between gap-3 p-6">
        <div>
          <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
            TIER 1 • NATIVE RUST (`crates/omni-image` + `oxipng` + `image`)
          </div>
          <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
            <ImageDown className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
            Image Lab — Optimizer & Converter
          </h2>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab('oxipng')}
            className={`${tab === 'oxipng' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            PNG Optimizer
          </button>
          <button
            onClick={() => setTab('convert')}
            className={`${tab === 'convert' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            Universal Converter
          </button>
        </div>
      </div>

      {tab === 'oxipng' ? (
        <>
          <div className="of-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm" style={{ color: 'var(--of-muted)' }}>
                Menghasilkan salinan <code>*.min.png</code> secara paralel via Rayon.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handlePickPng}
                  className="of-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
                >
                  <FolderOpen className="h-4 w-4" /> Pilih PNG
                </button>
                <button
                  disabled={files.length === 0 || running}
                  onClick={handleCompress}
                  className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  <Play className="h-4 w-4" /> {running ? 'Memproses...' : `Kompres (${files.length})`}
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3 text-sm">
              <span style={{ color: 'var(--of-muted)' }}>Preset Level (0–6):</span>
              <input
                type="range"
                min={0}
                max={6}
                value={level}
                onChange={(e) => setLevel(Number(e.target.value))}
              />
              <span className="of-elevated rounded px-2 py-0.5 font-mono text-xs font-bold">{level}</span>
            </div>

            {running && (
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs" style={{ color: 'var(--of-muted)' }}>
                  <span>{currentItem || 'Preparing...'}</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--of-surface-elevated)' }}>
                  <div className="h-full transition-all" style={{ width: `${progress}%`, background: 'var(--of-accent)' }} />
                </div>
              </div>
            )}
          </div>

          {results.length > 0 && (
            <div className="of-card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Hasil Optimasi</h3>
                <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--of-success)' }}>
                  Total Hemat: {formatBytes(totalSaved)} ({totalOrig > 0 ? ((totalSaved / totalOrig) * 100).toFixed(1) : '0'}%)
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--of-border)', color: 'var(--of-muted)' }}>
                      <th className="py-2 pr-3">File</th>
                      <th className="py-2 pr-3">Asli</th>
                      <th className="py-2 pr-3">Hasil</th>
                      <th className="py-2">Hemat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r) => (
                      <tr key={r.outputPath} className="border-b" style={{ borderColor: 'var(--of-border)' }}>
                        <td className="py-2 pr-3 font-mono">{r.inputPath.split(/[/\\]/).pop()}</td>
                        <td className="py-2 pr-3">{formatBytes(r.originalBytes)}</td>
                        <td className="py-2 pr-3">{formatBytes(r.optimizedBytes)}</td>
                        <td className="py-2 font-semibold" style={{ color: 'var(--of-success)' }}>
                          {r.savedPercent.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="of-card space-y-4 p-6">
            <div className="flex flex-wrap gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFormat(f.id)}
                  className={`${format === f.id ? 'of-btn-primary' : 'of-btn-secondary'} rounded-full px-3 py-1.5 text-xs font-semibold`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <label>
                Maks Lebar (px, opsional)
                <input
                  type="number"
                  min={1}
                  value={maxWidth}
                  onChange={(e) => setMaxWidth(e.target.value)}
                  placeholder="Tetap"
                  className="of-elevated mt-1 w-full rounded px-2.5 py-1.5"
                />
              </label>
              <label>
                Maks Tinggi (px, opsional)
                <input
                  type="number"
                  min={1}
                  value={maxHeight}
                  onChange={(e) => setMaxHeight(e.target.value)}
                  placeholder="Tetap"
                  className="of-elevated mt-1 w-full rounded px-2.5 py-1.5"
                />
              </label>
              <label>
                Kualitas JPEG ({quality}%)
                <input
                  type="range"
                  min={30}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="mt-2.5 w-full"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handlePickConv}
                className="of-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
              >
                <FolderOpen className="h-4 w-4" /> Pilih Gambar ({convFiles.length})
              </button>
              <button
                disabled={convFiles.length === 0 || converting}
                onClick={handleConvert}
                className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                <ArrowRightLeft className="h-4 w-4" /> {converting ? 'Mengonversi...' : `Konversi ke ${format.toUpperCase()}`}
              </button>
            </div>
          </div>

          {convResults.length > 0 && (
            <div className="of-card overflow-x-auto p-5 text-xs">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--of-border)', color: 'var(--of-muted)' }}>
                    <th className="py-2 pr-3">Output</th>
                    <th className="py-2 pr-3">Dimensi</th>
                    <th className="py-2 pr-3">Asli</th>
                    <th className="py-2">Hasil</th>
                  </tr>
                </thead>
                <tbody>
                  {convResults.map((r) => (
                    <tr key={r.outputPath} className="border-b" style={{ borderColor: 'var(--of-border)' }}>
                      <td className="py-2 pr-3 font-mono">{r.outputPath.split(/[/\\]/).pop()}</td>
                      <td className="py-2 pr-3">{r.width}×{r.height}</td>
                      <td className="py-2 pr-3">{formatBytes(r.originalBytes)}</td>
                      <td className="py-2 font-semibold" style={{ color: 'var(--of-success)' }}>{formatBytes(r.outputBytes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
