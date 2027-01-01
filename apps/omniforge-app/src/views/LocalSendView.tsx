import { useCallback, useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { Wifi, Radio, Send, Square, FolderOpen, RefreshCw } from 'lucide-react';
import {
  discoverLocalSendPeers,
  formatBytes,
  getLocalSendStatus,
  isTauriRuntime,
  sendLocalSendFile,
  startLocalSendReceiver,
  stopLocalSendReceiver,
  type PeerInfo,
  type ReceiverStatus,
  type TransferResult,
} from '../lib/tauri';

interface LocalSendViewProps {
  onToast: (level: string, message: string) => void;
}

export function LocalSendView({ onToast }: LocalSendViewProps) {
  const [alias, setAlias] = useState('OmniForge-PC');
  const [port, setPort] = useState(53317);
  const [saveDir, setSaveDir] = useState('');
  const [status, setStatus] = useState<ReceiverStatus | null>(null);

  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [scanning, setScanning] = useState(false);
  const [targetIp, setTargetIp] = useState('127.0.0.1');
  const [targetPort, setTargetPort] = useState(53317);
  const [sending, setSending] = useState(false);
  const [lastTransfer, setLastTransfer] = useState<TransferResult | null>(null);

  const refreshStatus = useCallback(() => {
    getLocalSendStatus().then(setStatus).catch(() => {});
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const ensureTauri = () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk mengaktifkan transfer LAN lokal.');
      return false;
    }
    return true;
  };

  const handlePickSaveDir = async () => {
    if (!ensureTauri()) return;
    const dir = await open({ directory: true, title: 'Pilih folder tujuan file masuk' });
    if (!dir || Array.isArray(dir)) return;
    setSaveDir(dir);
  };

  const handleToggleReceiver = async () => {
    if (!ensureTauri()) return;
    try {
      if (status?.running) {
        await stopLocalSendReceiver();
        onToast('info', 'Penerima LAN dihentikan.');
      } else {
        if (!saveDir) {
          onToast('warning', 'Pilih folder simpan terlebih dahulu.');
          return;
        }
        const st = await startLocalSendReceiver(alias.trim() || 'OmniForge-PC', saveDir, port);
        setStatus(st);
        onToast('success', `Penerima LAN aktif di ${st.localIp}:${st.port}`);
        return;
      }
      refreshStatus();
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleDiscover = async () => {
    if (!ensureTauri()) return;
    setScanning(true);
    try {
      const list = await discoverLocalSendPeers(1500);
      setPeers(list);
      onToast('info', list.length > 0 ? `Ditemukan ${list.length} perangkat di Wi-Fi.` : 'Belum ada perangkat lain terdeteksi.');
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setScanning(false);
    }
  };

  const handleSendFile = async () => {
    if (!ensureTauri()) return;
    const file = await open({ multiple: false, title: 'Pilih file untuk dikirim via LAN' });
    if (!file || Array.isArray(file)) return;
    setSending(true);
    setLastTransfer(null);
    try {
      const res = await sendLocalSendFile(targetIp.trim(), targetPort, file);
      setLastTransfer(res);
      onToast(
        res.verified ? 'success' : 'warning',
        res.verified ? `Terkirim & SHA-256 cocok (${res.fileName})` : 'Terkirim tetapi checksum tidak cocok!',
      );
      refreshStatus();
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="of-card p-6">
        <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
          TIER 1 • NATIVE RUST (`crates/omni-localsend` • Desktop ↔ Android)
        </div>
        <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
          <Wifi className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
          LocalSend — Transfer File Wi-Fi Tanpa Internet
        </h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--of-muted)' }}>
          Kirim dan terima file antar PC dan HP melalui jaringan lokal tanpa server cloud, tanpa kompresi,
          dengan verifikasi hash <b>SHA-256</b> otomatis.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Receiver */}
        <div className="of-card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold">
              <Radio className="h-4 w-4" style={{ color: status?.running ? 'var(--of-success)' : 'var(--of-muted)' }} />
              Terima File (Receiver)
            </h3>
            <button onClick={refreshStatus} className="of-btn-secondary rounded p-1.5" title="Refresh">
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <label className="sm:col-span-2">
              Alias Perangkat
              <input
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                disabled={status?.running}
                className="of-elevated mt-1 w-full rounded px-2.5 py-1.5"
              />
            </label>
            <label>
              Port TCP
              <input
                type="number"
                value={port}
                onChange={(e) => setPort(Number(e.target.value))}
                disabled={status?.running}
                className="of-elevated mt-1 w-full rounded px-2.5 py-1.5"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={handlePickSaveDir}
              disabled={status?.running}
              className="of-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold disabled:opacity-50"
            >
              <FolderOpen className="h-3.5 w-3.5" /> Folder Simpan
            </button>
            <span className="truncate font-mono" style={{ color: 'var(--of-muted)' }}>
              {saveDir || status?.saveDir || '(belum dipilih)'}
            </span>
          </div>

          <button
            onClick={handleToggleReceiver}
            className={`${status?.running ? 'of-btn-secondary' : 'of-btn-primary'} inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold`}
            style={status?.running ? { borderColor: 'var(--of-danger)', color: 'var(--of-danger)' } : undefined}
          >
            {status?.running ? (
              <><Square className="h-4 w-4" /> Hentikan Penerima</>
            ) : (
              <><Radio className="h-4 w-4" /> Aktifkan Penerima LAN</>
            )}
          </button>

          <div className="of-elevated space-y-1 rounded-lg p-3 text-xs">
            <div>Status: <b style={{ color: status?.running ? 'var(--of-success)' : 'var(--of-muted)' }}>{status?.running ? 'Aktif' : 'Nonaktif'}</b></div>
            <div>Alamat Lokal: <b className="font-mono">{status?.localIp ?? '127.0.0.1'}:{status?.port ?? port}</b></div>
          </div>

          {status && status.receivedFiles.length > 0 && (
            <div className="space-y-1.5 text-xs">
              <div className="font-semibold">File Masuk Terbaru:</div>
              {status.receivedFiles.map((f, idx) => (
                <div key={`${f.sha256}-${idx}`} className="of-elevated flex items-center justify-between gap-2 rounded px-3 py-1.5">
                  <span className="truncate font-mono">{f.fileName}</span>
                  <span style={{ color: 'var(--of-success)' }}>{formatBytes(f.sizeBytes)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sender */}
        <div className="of-card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold">
              <Send className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
              Kirim File (Sender)
            </h3>
            <button
              disabled={scanning}
              onClick={handleDiscover}
              className="of-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              {scanning ? 'Memindai...' : 'Pindai Wi-Fi'}
            </button>
          </div>

          {peers.length > 0 && (
            <div className="space-y-1.5 text-xs">
              {peers.map((p) => (
                <button
                  key={p.fingerprint}
                  onClick={() => {
                    setTargetIp(p.ip);
                    setTargetPort(p.port);
                  }}
                  className="of-elevated flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:border-blue-500"
                >
                  <div>
                    <div className="font-bold">{p.alias}</div>
                    <div style={{ color: 'var(--of-muted)' }}>{p.deviceModel} • {p.deviceType}</div>
                  </div>
                  <span className="font-mono">{p.ip}:{p.port}</span>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <label className="sm:col-span-2">
              IP Tujuan
              <input
                value={targetIp}
                onChange={(e) => setTargetIp(e.target.value)}
                className="of-elevated mt-1 w-full rounded px-2.5 py-1.5 font-mono"
              />
            </label>
            <label>
              Port
              <input
                type="number"
                value={targetPort}
                onChange={(e) => setTargetPort(Number(e.target.value))}
                className="of-elevated mt-1 w-full rounded px-2.5 py-1.5 font-mono"
              />
            </label>
          </div>

          <button
            disabled={sending}
            onClick={handleSendFile}
            className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> {sending ? 'Mengirim...' : 'Pilih & Kirim File LAN'}
          </button>

          {lastTransfer && (
            <div className="of-elevated space-y-1 rounded-lg p-3 text-xs" style={{ borderColor: 'var(--of-success)' }}>
              <div className="font-bold" style={{ color: lastTransfer.verified ? 'var(--of-success)' : 'var(--of-warning)' }}>
                {lastTransfer.verified ? 'Terkirim & Terverifikasi SHA-256!' : 'Terkirim (cek hash gagal)'}
              </div>
              <div className="font-mono">{lastTransfer.fileName} → {lastTransfer.peer} ({formatBytes(lastTransfer.sizeBytes)})</div>
              <div className="break-all font-mono text-[10px]" style={{ color: 'var(--of-muted)' }}>
                SHA-256: {lastTransfer.sha256}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
