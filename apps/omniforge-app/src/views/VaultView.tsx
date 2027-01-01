import { useState } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { Lock, Unlock, ShieldCheck, KeyRound, QrCode, Copy, FileDown } from 'lucide-react';
import {
  decryptVaultFile,
  encryptVaultFile,
  formatBytes,
  generateQrSvg,
  generateSecurePassword,
  hashAndVerifyFile,
  isTauriRuntime,
  saveQrSvg,
  type HashVerifyResult,
  type PasswordOptions,
  type VaultResult,
} from '../lib/tauri';

interface VaultViewProps {
  onToast: (level: string, message: string) => void;
}

export function VaultView({ onToast }: VaultViewProps) {
  const [tab, setTab] = useState<'vault' | 'hash-pwd' | 'qr'>('vault');

  // Vault state
  const [vaultFile, setVaultFile] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [vaultResult, setVaultResult] = useState<VaultResult | null>(null);

  // Hash & Password state
  const [expectedHash, setExpectedHash] = useState('');
  const [hashRes, setHashRes] = useState<HashVerifyResult | null>(null);
  const [pwdOpts, setPwdOpts] = useState<PasswordOptions>({
    length: 20,
    uppercase: true,
    lowercase: true,
    digits: true,
    symbols: true,
  });
  const [generatedPwd, setGeneratedPwd] = useState('');

  // QR SVG state
  const [qrInput, setQrInput] = useState('https://github.com/rusdifn08/Stephenson-218');
  const [qrSvg, setQrSvg] = useState('');

  const ensureTauri = () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk menjalankan modul kriptografi Rust lokal.');
      return false;
    }
    return true;
  };

  const handleVaultOp = async (mode: 'encrypt' | 'decrypt') => {
    if (!ensureTauri() || !vaultFile || !passphrase) return;
    const defaultName =
      mode === 'encrypt'
        ? `${vaultFile.split(/[/\\]/).pop() ?? 'file'}.omfg`
        : (vaultFile.split(/[/\\]/).pop() ?? 'file').replace(/\.omfg$/i, '');
    const out = await save({ defaultPath: defaultName });
    if (!out) return;
    setBusy(true);
    setVaultResult(null);
    try {
      const res =
        mode === 'encrypt'
          ? await encryptVaultFile(vaultFile, out, passphrase)
          : await decryptVaultFile(vaultFile, out, passphrase);
      setVaultResult(res);
      onToast('success', mode === 'encrypt' ? 'File berhasil dienkripsi (AES-256-GCM)!' : 'File berhasil didekripsi!');
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleHashPick = async () => {
    if (!ensureTauri()) return;
    const file = await open({ multiple: false });
    if (!file || Array.isArray(file)) return;
    try {
      const res = await hashAndVerifyFile(file, expectedHash.trim() || null);
      setHashRes(res);
      if (res.matches === true) onToast('success', 'Checksum SHA-256 COCOK!');
      else if (res.matches === false) onToast('error', 'Checksum SHA-256 TIDAK COCOK!');
      else onToast('info', 'Checksum SHA-256 dihitung.');
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleGenPwd = async () => {
    if (!ensureTauri()) return;
    try {
      const p = await generateSecurePassword(pwdOpts);
      setGeneratedPwd(p);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleGenQr = async () => {
    if (!ensureTauri() || !qrInput.trim()) return;
    try {
      const svg = await generateQrSvg(qrInput.trim());
      setQrSvg(svg);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleSaveQr = async () => {
    if (!ensureTauri() || !qrInput.trim()) return;
    const out = await save({
      defaultPath: 'omniforge-qr.svg',
      filters: [{ name: 'SVG Image', extensions: ['svg'] }],
    });
    if (!out) return;
    try {
      const bytes = await saveQrSvg(qrInput.trim(), out);
      onToast('success', `QR SVG tersimpan (${bytes} bytes).`);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="of-card flex flex-wrap items-center justify-between gap-3 p-6">
        <div>
          <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
            TIER 1 • NATIVE RUST (`crates/omni-crypto` • AES-256-GCM + Argon2id + QR SVG)
          </div>
          <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
            <ShieldCheck className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
            Vault, Hash & QR Offline
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab('vault')} className={`${tab === 'vault' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}>
            File Vault
          </button>
          <button onClick={() => setTab('hash-pwd')} className={`${tab === 'hash-pwd' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}>
            SHA-256 & Password
          </button>
          <button onClick={() => setTab('qr')} className={`${tab === 'qr' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}>
            QR Code SVG
          </button>
        </div>
      </div>

      {tab === 'vault' && (
        <div className="of-card space-y-4 p-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={async () => {
                if (!ensureTauri()) return;
                const f = await open({ multiple: false });
                if (f && !Array.isArray(f)) setVaultFile(f);
              }}
              className="of-btn-secondary rounded-lg px-3 py-2 font-semibold"
            >
              Pilih File
            </button>
            <span className="truncate font-mono" style={{ color: 'var(--of-muted)' }}>
              {vaultFile || '(belum dipilih)'}
            </span>
          </div>

          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Masukkan passphrase kuat (diturunkan dengan Argon2id)..."
            className="of-elevated w-full rounded-lg px-3 py-2 text-sm outline-none"
          />

          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy || !vaultFile || !passphrase}
              onClick={() => handleVaultOp('encrypt')}
              className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              <Lock className="h-4 w-4" /> Enkripsi (.omfg)
            </button>
            <button
              disabled={busy || !vaultFile || !passphrase}
              onClick={() => handleVaultOp('decrypt')}
              className="of-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              <Unlock className="h-4 w-4" /> Dekripsi (.omfg)
            </button>
          </div>

          {vaultResult && (
            <div className="of-elevated space-y-1 rounded-lg p-3 text-xs">
              <div className="font-bold" style={{ color: 'var(--of-success)' }}>Operasi Vault Selesai!</div>
              <div className="break-all font-mono">{vaultResult.outputPath}</div>
              <div>{formatBytes(vaultResult.inputBytes)} → {formatBytes(vaultResult.outputBytes)}</div>
            </div>
          )}
        </div>
      )}

      {tab === 'hash-pwd' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="of-card space-y-3 p-5 text-xs">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="h-4 w-4" style={{ color: 'var(--of-accent)' }} /> Verifikasi SHA-256
            </h3>
            <input
              value={expectedHash}
              onChange={(e) => setExpectedHash(e.target.value)}
              placeholder="(Opsional) Tempel hash SHA-256 pembanding..."
              className="of-elevated w-full rounded-lg px-3 py-2 font-mono"
            />
            <button onClick={handleHashPick} className="of-btn-primary rounded-lg px-4 py-2 font-semibold">
              Pilih File & Hitung SHA-256
            </button>
            {hashRes && (
              <div className="of-elevated space-y-1 rounded-lg p-3">
                <div className="truncate font-mono">{hashRes.path} ({formatBytes(hashRes.sizeBytes)})</div>
                <div className="break-all font-mono">{hashRes.sha256}</div>
                {hashRes.matches !== null && (
                  <div className="font-bold" style={{ color: hashRes.matches ? 'var(--of-success)' : 'var(--of-danger)' }}>
                    {hashRes.matches ? 'COCOK (File Utuh & Terverifikasi)' : 'TIDAK COCOK!'}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="of-card space-y-3 p-5 text-xs">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <KeyRound className="h-4 w-4" style={{ color: 'var(--of-accent)' }} /> Password Generator (OsRng)
            </h3>
            <label className="flex items-center gap-3">
              <span>Panjang: <b>{pwdOpts.length}</b></span>
              <input
                type="range"
                min={8}
                max={64}
                value={pwdOpts.length}
                onChange={(e) => setPwdOpts({ ...pwdOpts, length: Number(e.target.value) })}
              />
            </label>
            <div className="flex flex-wrap gap-3">
              {(['uppercase', 'lowercase', 'digits', 'symbols'] as const).map((k) => (
                <label key={k} className="inline-flex items-center gap-1.5 capitalize">
                  <input
                    type="checkbox"
                    checked={pwdOpts[k]}
                    onChange={(e) => setPwdOpts({ ...pwdOpts, [k]: e.target.checked })}
                  />
                  {k}
                </label>
              ))}
            </div>
            <button onClick={handleGenPwd} className="of-btn-primary rounded-lg px-4 py-2 font-semibold">
              Generate Password
            </button>
            {generatedPwd && (
              <div className="of-elevated flex items-center justify-between gap-2 rounded-lg p-3">
                <code className="break-all text-xs font-bold">{generatedPwd}</code>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(generatedPwd);
                    onToast('success', 'Password disalin!');
                  }}
                  className="of-btn-secondary rounded p-1.5"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'qr' && (
        <div className="of-card space-y-4 p-6">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="URL, teks, atau format WIFI:T:WPA;S:Nama;P:Pass;;"
              className="of-elevated flex-1 rounded-lg px-3 py-2 text-sm"
            />
            <button onClick={handleGenQr} className="of-btn-primary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold">
              <QrCode className="h-4 w-4" /> Buat QR
            </button>
            <button onClick={handleSaveQr} className="of-btn-secondary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold">
              <FileDown className="h-4 w-4" /> Simpan SVG
            </button>
          </div>

          {qrSvg && (
            <div className="flex justify-center p-4">
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`}
                alt="Generated QR Code"
                className="h-60 w-60 rounded-xl bg-white p-2 shadow-lg"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
