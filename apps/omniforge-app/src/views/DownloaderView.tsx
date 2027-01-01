import { useState } from 'react';
import { save } from '@tauri-apps/plugin-dialog';
import { Download, Search, Square, ShieldAlert } from 'lucide-react';
import {
  cancelDownload,
  formatBytes,
  isTauriRuntime,
  probeDownloadUrl,
  startDownload,
  type DownloadProgress,
  type DownloadResult,
  type ProbeInfo,
} from '../lib/tauri';

interface DownloaderViewProps {
  onToast: (level: string, message: string) => void;
}

export function DownloaderView({ onToast }: DownloaderViewProps) {
  const [url, setUrl] = useState('');
  const [connections, setConnections] = useState(4);
  const [probe, setProbe] = useState<ProbeInfo | null>(null);
  const [probing, setProbing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [jobId, setJobId] = useState('');
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [result, setResult] = useState<DownloadResult | null>(null);

  const ensureTauri = () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk mengunduh dengan mesin multi-stream Rust.');
      return false;
    }
    return true;
  };

  const handleProbe = async () => {
    if (!ensureTauri() || !url.trim()) return;
    setProbing(true);
    setProbe(null);
    setResult(null);
    try {
      const info = await probeDownloadUrl(url.trim());
      setProbe(info);
      onToast(
        'success',
        info.acceptRanges
          ? 'Server mendukung HTTP Range (multi-stream aktif!)'
          : 'Server tidak mendukung Range (akan memakai single-stream).',
      );
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setProbing(false);
    }
  };

  const handleDownload = async () => {
    if (!ensureTauri() || !url.trim()) return;
    const defaultName = probe?.fileName || 'download.bin';
    const dest = await save({ defaultPath: defaultName });
    if (!dest) return;

    const id = `dl-${Date.now()}`;
    setJobId(id);
    setDownloading(true);
    setProgress(null);
    setResult(null);

    try {
      const res = await startDownload(id, url.trim(), dest, connections, (p) => {
        setProgress(p);
      });
      setResult(res);
      onToast('success', `Unduhan selesai (${formatBytes(res.totalBytes)}) • SHA-256 terverifikasi.`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setDownloading(false);
    }
  };

  const handleCancel = async () => {
    if (!jobId) return;
    try {
      await cancelDownload(jobId);
      onToast('info', 'Permintaan pembatalan dikirim.');
    } catch (err) {
      onToast('error', String(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="of-card p-6">
        <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
          TIER 1 • NATIVE RUST (`crates/omni-downloader` + `reqwest` rustls)
        </div>
        <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
          <Download className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
          IDM-Style Multi-Stream Downloader
        </h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--of-muted)' }}>
          Membagi unduhan besar menjadi hingga 8 segmen paralel bila server mendukung HTTP <code>Range</code>,
          lengkap dengan verifikasi hash SHA-256 otomatis dan <i>atomic rename</i>.
        </p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/archive.zip"
            className="of-elevated flex-1 rounded-lg px-3 py-2 text-sm outline-none"
          />
          <button
            disabled={probing || !url.trim()}
            onClick={handleProbe}
            className="of-btn-secondary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            {probing ? 'Memeriksa...' : 'Probe URL'}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-3 text-sm">
            <span style={{ color: 'var(--of-muted)' }}>Koneksi Paralel:</span>
            <input
              type="range"
              min={1}
              max={8}
              value={connections}
              onChange={(e) => setConnections(Number(e.target.value))}
            />
            <span className="of-elevated rounded px-2 py-0.5 font-mono text-xs font-bold">
              {connections}x
            </span>
          </label>

          <div className="flex gap-2">
            {downloading ? (
              <button
                onClick={handleCancel}
                className="of-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
                style={{ borderColor: 'var(--of-danger)', color: 'var(--of-danger)' }}
              >
                <Square className="h-4 w-4" /> Batalkan
              </button>
            ) : (
              <button
                disabled={!url.trim()}
                onClick={handleDownload}
                className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                <Download className="h-4 w-4" /> Mulai Unduh
              </button>
            )}
          </div>
        </div>

        {probe && (
          <div className="of-elevated mt-4 grid grid-cols-1 gap-2 rounded-lg p-3 text-xs sm:grid-cols-3">
            <div className="truncate">File: <b className="font-mono">{probe.fileName}</b></div>
            <div>Ukuran: <b>{probe.contentLength ? formatBytes(probe.contentLength) : 'Tidak diketahui'}</b></div>
            <div>Multi-Stream: <b style={{ color: probe.acceptRanges ? 'var(--of-success)' : 'var(--of-warning)' }}>{probe.acceptRanges ? 'Didukung (206)' : 'Single-Stream'}</b></div>
          </div>
        )}

        {progress && (
          <div className="mt-4 space-y-1.5">
            <div className="flex flex-wrap justify-between gap-2 text-xs" style={{ color: 'var(--of-muted)' }}>
              <span className="capitalize">
                {progress.stage} • {progress.activeConnections} koneksi
              </span>
              <span>
                {formatBytes(progress.downloadedBytes)}
                {progress.totalBytes ? ` / ${formatBytes(progress.totalBytes)}` : ''} •{' '}
                {formatBytes(progress.speedBps)}/s ({progress.percent.toFixed(1)}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--of-surface-elevated)' }}>
              <div
                className="h-full transition-all"
                style={{ width: `${Math.min(100, progress.percent)}%`, background: 'var(--of-accent)' }}
              />
            </div>
          </div>
        )}
      </div>

      {result && (
        <div className="of-card space-y-1 p-5 text-xs" style={{ borderColor: 'var(--of-success)' }}>
          <div className="font-bold" style={{ color: 'var(--of-success)' }}>
            Unduhan Selesai ({result.usedMultistream ? 'Multi-Stream' : 'Single-Stream'} • {result.elapsedMs} ms)
          </div>
          <div className="break-all font-mono">Path: {result.outputPath}</div>
          <div>Ukuran: <b>{formatBytes(result.totalBytes)}</b></div>
          <div className="break-all font-mono">SHA-256: {result.sha256}</div>
        </div>
      )}

      {/* Disclaimer Hak Cipta Wajib (PRD FR-03) */}
      <div className="of-elevated flex items-start gap-3 rounded-xl p-4 text-xs" style={{ color: 'var(--of-muted)' }}>
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--of-warning)' }} />
        <div>
          <b>Disclaimer Kepatuhan Hak Cipta:</b> Modul pengunduh media OmniForge hanya ditujukan untuk
          penggunaan pribadi, arsip konten milik sendiri, atau konten berlisensi bebas/domain publik.
          Pengguna bertanggung jawab penuh mematuhi ketentuan layanan & hukum hak cipta/DMCA setempat.
        </div>
      </div>
    </div>
  );
}
