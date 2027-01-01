import { useEffect, useState } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { Download, Search, Square, ShieldAlert, Play, Video, Film } from 'lucide-react';
import {
  cancelDownload,
  formatBytes,
  isTauriRuntime,
  listSidecars,
  probeDownloadUrl,
  runFfmpegSidecar,
  runYtDlpSidecar,
  startDownload,
  type DownloadProgress,
  type DownloadResult,
  type ProbeInfo,
  type SidecarView,
} from '../lib/tauri';

interface DownloaderViewProps {
  onToast: (level: string, message: string) => void;
}

export function DownloaderView({ onToast }: DownloaderViewProps) {
  const [tab, setTab] = useState<'idm' | 'ytdlp' | 'ffmpeg'>('idm');
  const [sidecars, setSidecars] = useState<SidecarView[]>([]);

  // IDM Multi-Stream state
  const [url, setUrl] = useState('');
  const [connections, setConnections] = useState(4);
  const [probe, setProbe] = useState<ProbeInfo | null>(null);
  const [probing, setProbing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [jobId, setJobId] = useState('');
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [result, setResult] = useState<DownloadResult | null>(null);

  // yt-dlp sidecar state
  const [mediaUrl, setMediaUrl] = useState('');
  const [audioOnly, setAudioOnly] = useState(false);
  const [ytRunning, setYtRunning] = useState(false);

  // ffmpeg sidecar state
  const [ffInput, setFfInput] = useState('');
  const [ffExt, setFfExt] = useState('mp4');
  const [ffRunning, setFfRunning] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    listSidecars().then(setSidecars).catch(() => {});
  }, []);

  const ytSidecar = sidecars.find((s) => s.id === 'yt-dlp');
  const ffSidecar = sidecars.find((s) => s.id === 'ffmpeg-lgpl');

  const ensureTauri = () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk mengunduh/mengonversi secara lokal.');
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
      onToast('success', info.acceptRanges ? 'Server mendukung HTTP Range (multi-stream aktif!)' : 'Server memakai single-stream.');
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setProbing(false);
    }
  };

  const handleDownload = async () => {
    if (!ensureTauri() || !url.trim()) return;
    const dest = await save({ defaultPath: probe?.fileName || 'download.bin' });
    if (!dest) return;
    const id = `dl-${Date.now()}`;
    setJobId(id);
    setDownloading(true);
    setProgress(null);
    setResult(null);
    try {
      const res = await startDownload(id, url.trim(), dest, connections, (p) => setProgress(p));
      setResult(res);
      onToast('success', `Unduhan selesai (${formatBytes(res.totalBytes)}) • SHA-256 terverifikasi.`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setDownloading(false);
    }
  };

  const handleRunYtDlp = async () => {
    if (!ensureTauri() || !mediaUrl.trim()) return;
    const outDir = await open({ directory: true, title: 'Pilih folder simpan media' });
    if (!outDir || Array.isArray(outDir)) return;
    setLogs([]);
    setYtRunning(true);
    try {
      await runYtDlpSidecar(mediaUrl.trim(), outDir, audioOnly, (line) => {
        setLogs((prev) => [...prev.slice(-40), line]);
      });
      onToast('success', 'Unduhan yt-dlp selesai!');
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setYtRunning(false);
    }
  };

  const handleRunFfmpeg = async () => {
    if (!ensureTauri() || !ffInput) return;
    const out = await save({ defaultPath: `converted.${ffExt}` });
    if (!out) return;
    setLogs([]);
    setFfRunning(true);
    try {
      await runFfmpegSidecar(ffInput, out, (line) => {
        setLogs((prev) => [...prev.slice(-40), line]);
      });
      onToast('success', `Konversi FFmpeg selesai: ${out}`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setFfRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="of-card flex flex-wrap items-center justify-between gap-3 p-6">
        <div>
          <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
            TIER 1 (`reqwest`) & TIER 3 SIDECAR (`yt-dlp` / `FFmpeg`)
          </div>
          <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
            <Download className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
            Downloader & Media Hub
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab('idm')} className={`${tab === 'idm' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}>
            IDM Multi-Stream
          </button>
          <button onClick={() => setTab('ytdlp')} className={`${tab === 'ytdlp' ? 'of-btn-primary' : 'of-btn-secondary'} inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold`}>
            <Video className="h-3.5 w-3.5" /> yt-dlp
          </button>
          <button onClick={() => setTab('ffmpeg')} className={`${tab === 'ffmpeg' ? 'of-btn-primary' : 'of-btn-secondary'} inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold`}>
            <Film className="h-3.5 w-3.5" /> FFmpeg
          </button>
        </div>
      </div>

      {tab === 'idm' && (
        <>
          <div className="of-card space-y-4 p-6">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/archive.zip" className="of-elevated flex-1 rounded-lg px-3 py-2 text-sm outline-none" />
              <button disabled={probing || !url.trim()} onClick={handleProbe} className="of-btn-secondary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50">
                <Search className="h-4 w-4" /> {probing ? 'Memeriksa...' : 'Probe URL'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-3 text-sm">
                <span style={{ color: 'var(--of-muted)' }}>Koneksi Paralel:</span>
                <input type="range" min={1} max={8} value={connections} onChange={(e) => setConnections(Number(e.target.value))} />
                <span className="of-elevated rounded px-2 py-0.5 font-mono text-xs font-bold">{connections}x</span>
              </label>

              {downloading ? (
                <button onClick={() => cancelDownload(jobId)} className="of-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold" style={{ borderColor: 'var(--of-danger)', color: 'var(--of-danger)' }}>
                  <Square className="h-4 w-4" /> Batalkan
                </button>
              ) : (
                <button disabled={!url.trim()} onClick={handleDownload} className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50">
                  <Download className="h-4 w-4" /> Mulai Unduh
                </button>
              )}
            </div>

            {probe && (
              <div className="of-elevated grid grid-cols-1 gap-2 rounded-lg p-3 text-xs sm:grid-cols-3">
                <div className="truncate">File: <b className="font-mono">{probe.fileName}</b></div>
                <div>Ukuran: <b>{probe.contentLength ? formatBytes(probe.contentLength) : 'Tidak diketahui'}</b></div>
                <div>Multi-Stream: <b style={{ color: probe.acceptRanges ? 'var(--of-success)' : 'var(--of-warning)' }}>{probe.acceptRanges ? 'Didukung (206)' : 'Single-Stream'}</b></div>
              </div>
            )}

            {progress && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap justify-between gap-2 text-xs" style={{ color: 'var(--of-muted)' }}>
                  <span className="capitalize">{progress.stage} • {progress.activeConnections} koneksi</span>
                  <span>{formatBytes(progress.downloadedBytes)}{progress.totalBytes ? ` / ${formatBytes(progress.totalBytes)}` : ''} • {formatBytes(progress.speedBps)}/s ({progress.percent.toFixed(1)}%)</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--of-surface-elevated)' }}>
                  <div className="h-full transition-all" style={{ width: `${Math.min(100, progress.percent)}%`, background: 'var(--of-accent)' }} />
                </div>
              </div>
            )}
          </div>

          {result && (
            <div className="of-card space-y-1 p-5 text-xs" style={{ borderColor: 'var(--of-success)' }}>
              <div className="font-bold" style={{ color: 'var(--of-success)' }}>
                Unduhan Selesai ({result.usedMultistream ? 'Multi-Stream' : 'Single-Stream'} • {result.elapsedMs} ms)
              </div>
              <div className="break-all font-mono">{result.outputPath}</div>
              <div className="break-all font-mono">SHA-256: {result.sha256}</div>
            </div>
          )}
        </>
      )}

      {tab === 'ytdlp' && (
        <div className="of-card space-y-4 p-6 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b>Sidecar `yt-dlp` (Tier 3 Out-of-Process)</b>
            <span className="rounded-full px-2.5 py-0.5 font-semibold" style={{ background: ytSidecar?.installed ? 'rgba(16,185,129,0.16)' : 'rgba(245,158,11,0.15)', color: ytSidecar?.installed ? 'var(--of-success)' : 'var(--of-warning)' }}>
              {ytSidecar?.installed ? (ytSidecar.fromSystemPath ? 'Terdeteksi di PATH' : 'Terpasang Lokal') : 'Belum Terpasang (Pengaturan → Sidecar)'}
            </span>
          </div>
          <input value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="Tempel tautan video/playlist..." className="of-elevated w-full rounded-lg px-3 py-2 text-sm" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={audioOnly} onChange={(e) => setAudioOnly(e.target.checked)} />
              Ekstrak Audio saja (MP3)
            </label>
            <button disabled={ytRunning || !mediaUrl.trim() || !ytSidecar?.installed} onClick={handleRunYtDlp} className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold disabled:opacity-50">
              <Play className="h-3.5 w-3.5" /> {ytRunning ? 'Mengunduh...' : 'Mulai Unduh Media'}
            </button>
          </div>
        </div>
      )}

      {tab === 'ffmpeg' && (
        <div className="of-card space-y-4 p-6 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b>Sidecar `FFmpeg LGPL` (Tier 3 Out-of-Process)</b>
            <span className="rounded-full px-2.5 py-0.5 font-semibold" style={{ background: ffSidecar?.installed ? 'rgba(16,185,129,0.16)' : 'rgba(245,158,11,0.15)', color: ffSidecar?.installed ? 'var(--of-success)' : 'var(--of-warning)' }}>
              {ffSidecar?.installed ? (ffSidecar.fromSystemPath ? 'Terdeteksi di PATH' : 'Terpasang Lokal') : 'Belum Terpasang (Pengaturan → Sidecar)'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={async () => {
                if (!ensureTauri()) return;
                const f = await open({ multiple: false });
                if (f && !Array.isArray(f)) setFfInput(f);
              }}
              className="of-btn-secondary rounded-lg px-3 py-2 font-semibold"
            >
              Pilih Video/Audio
            </button>
            <span className="truncate font-mono" style={{ color: 'var(--of-muted)' }}>{ffInput || '(belum dipilih)'}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select value={ffExt} onChange={(e) => setFfExt(e.target.value)} className="of-elevated rounded-lg px-3 py-2">
              {['mp4', 'mkv', 'webm', 'gif', 'mp3', 'wav', 'flac', 'ogg'].map((ext) => (
                <option key={ext} value={ext}>Format: .{ext.toUpperCase()}</option>
              ))}
            </select>
            <button disabled={ffRunning || !ffInput || !ffSidecar?.installed} onClick={handleRunFfmpeg} className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold disabled:opacity-50">
              <Play className="h-3.5 w-3.5" /> {ffRunning ? 'Mengonversi...' : 'Konversi Media'}
            </button>
          </div>
        </div>
      )}

      {logs.length > 0 && (
        <pre className="of-card max-h-56 overflow-auto p-4 font-mono text-[11px]" style={{ color: 'var(--of-muted)' }}>
          {logs.join('\n')}
        </pre>
      )}

      <div className="of-elevated flex items-start gap-3 rounded-xl p-4 text-xs" style={{ color: 'var(--of-muted)' }}>
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--of-warning)' }} />
        <div>
          <b>Disclaimer Kepatuhan Hak Cipta:</b> Modul pengunduh media OmniForge hanya ditujukan untuk penggunaan pribadi,
          arsip konten milik sendiri, atau konten berlisensi bebas/domain publik.
        </div>
      </div>
    </div>
  );
}
