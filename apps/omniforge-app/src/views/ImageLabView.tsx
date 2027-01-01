import { useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { ImageDown, FolderOpen, Play } from 'lucide-react';
import {
  compressPngBatch,
  formatBytes,
  isTauriRuntime,
  type PngCompressResult,
} from '../lib/tauri';

interface ImageLabViewProps {
  onToast: (level: string, message: string) => void;
}

export function ImageLabView({ onToast }: ImageLabViewProps) {
  const [files, setFiles] = useState<string[]>([]);
  const [level, setLevel] = useState(3);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentItem, setCurrentItem] = useState('');
  const [results, setResults] = useState<PngCompressResult[]>([]);

  const handlePick = async () => {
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

  const totalOrig = results.reduce((s, r) => s + r.originalBytes, 0);
  const totalOpt = results.reduce((s, r) => s + r.optimizedBytes, 0);
  const totalSaved = totalOrig - totalOpt;

  return (
    <div className="space-y-5">
      <div className="of-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
              TIER 1 • NATIVE RUST (`crates/omni-image` + `oxipng`)
            </div>
            <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
              <ImageDown className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
              Batch PNG Lossless Optimizer
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--of-muted)' }}>
              Menghasilkan salinan <code>*.min.png</code> di folder yang sama menggunakan pool paralel Rayon.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handlePick}
              className="of-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
            >
              <FolderOpen className="h-4 w-4" />
              Pilih PNG
            </button>
            <button
              disabled={files.length === 0 || running}
              onClick={handleCompress}
              className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              {running ? 'Memproses...' : `Kompres (${files.length})`}
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-3 text-sm">
            <span style={{ color: 'var(--of-muted)' }}>Preset Level (0–6):</span>
            <input
              type="range"
              min={0}
              max={6}
              value={level}
              onChange={(e) => setLevel(Number(e.target.value))}
            />
            <span className="of-elevated rounded px-2 py-0.5 font-mono text-xs font-bold">{level}</span>
          </label>
        </div>

        {files.length > 0 && (
          <div className="mt-4 space-y-1 text-xs" style={{ color: 'var(--of-muted)' }}>
            {files.map((f) => (
              <div key={f} className="truncate font-mono">
                • {f}
              </div>
            ))}
          </div>
        )}

        {running && (
          <div className="mt-4">
            <div className="mb-1 flex justify-between text-xs" style={{ color: 'var(--of-muted)' }}>
              <span>{currentItem || 'Preparing...'}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--of-surface-elevated)' }}>
              <div
                className="h-full transition-all"
                style={{ width: `${progress}%`, background: 'var(--of-accent)' }}
              />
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
    </div>
  );
}
