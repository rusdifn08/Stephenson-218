import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Palette,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ViewId } from '../data/pillars';

type DetectedKind = 'url' | 'jwt' | 'json' | 'hex' | 'sha256' | 'none';

interface DetectionResult {
  kind: DetectedKind;
  raw: string;
  prettyJson?: string;
  jwtHeader?: string;
  jwtPayload?: string;
  jwtExpired?: boolean | null;
  hexNorm?: string;
  rgb?: string;
  hsl?: string;
}

function decodeBase64Url(segment: string): string {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(segment.length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function hexToRgbHsl(hex: string): { norm: string; rgb: string; hsl: string } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);

  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    norm: `#${full.toUpperCase()}`,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`,
  };
}

function analyzeClipboardText(input: string): DetectionResult {
  const trimmed = input.trim();
  if (!trimmed) return { kind: 'none', raw: '' };

  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return { kind: 'url', raw: trimmed };
  }

  if (/^[a-fA-F0-9]{64}$/.test(trimmed)) {
    return { kind: 'sha256', raw: trimmed.toLowerCase() };
  }

  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) {
    const { norm, rgb, hsl } = hexToRgbHsl(trimmed);
    return { kind: 'hex', raw: trimmed, hexNorm: norm, rgb, hsl };
  }

  if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(trimmed)) {
    try {
      const [h, p] = trimmed.split('.');
      const headerObj = JSON.parse(decodeBase64Url(h));
      const payloadObj = JSON.parse(decodeBase64Url(p));
      const exp = typeof payloadObj?.exp === 'number' ? payloadObj.exp * 1000 : null;
      return {
        kind: 'jwt',
        raw: trimmed,
        jwtHeader: JSON.stringify(headerObj, null, 2),
        jwtPayload: JSON.stringify(payloadObj, null, 2),
        jwtExpired: exp !== null ? exp < Date.now() : null,
      };
    } catch {
      // Fall through if not valid base64url JSON
    }
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      return {
        kind: 'json',
        raw: trimmed,
        prettyJson: JSON.stringify(parsed, null, 2),
      };
    } catch {
      // Not valid JSON
    }
  }

  return { kind: 'none', raw: trimmed };
}

interface SmartClipboardBarProps {
  onNavigate: (view: ViewId) => void;
  onToast: (level: string, message: string) => void;
}

export function SmartClipboardBar({ onNavigate, onToast }: SmartClipboardBarProps) {
  // Privacy-first: OFF by default. Never silently reads clipboard unless opted in.
  const [enabled, setEnabled] = useState(false);
  const [manualText, setManualText] = useState('');
  const [detection, setDetection] = useState<DetectionResult>({ kind: 'none', raw: '' });

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onToast('success', `${label} disalin ke clipboard.`);
    } catch {
      onToast('error', 'Gagal menyalin ke clipboard.');
    }
  };

  const scanSystemClipboard = useCallback(
    async (silent = false) => {
      if (!navigator.clipboard?.readText) {
        if (!silent) onToast('info', 'Clipboard API tidak tersedia di browser ini. Tempel manual di kolom input.');
        return;
      }
      try {
        const text = await navigator.clipboard.readText();
        const res = analyzeClipboardText(text);
        setManualText(text);
        setDetection(res);
        if (!silent) {
          if (res.kind === 'none') {
            onToast('info', 'Tidak ada pola khusus (URL/JWT/JSON/HEX/SHA-256) di clipboard.');
          } else {
            onToast('success', `Smart Clipboard mendeteksi: ${res.kind.toUpperCase()}`);
          }
        }
      } catch {
        if (!silent) {
          onToast('info', 'Izin baca clipboard ditolak. Anda tetap bisa menempel teks secara manual.');
        }
      }
    },
    [onToast],
  );

  useEffect(() => {
    if (!enabled) return;
    const onFocus = () => {
      void scanSystemClipboard(true);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [enabled, scanSystemClipboard]);

  const handleManualChange = (val: string) => {
    setManualText(val);
    setDetection(analyzeClipboardText(val));
  };

  return (
    <div className="of-card space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
          <div>
            <div className="text-sm font-bold">Smart Clipboard Detector (FR-02 • Lokal & Opt-in)</div>
            <div className="text-[11px]" style={{ color: 'var(--of-muted)' }}>
              Deteksi otomatis URL, JSON, JWT, warna HEX, dan SHA-256 100% di memori lokal (default NONAKTIF untuk privasi).
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="of-elevated inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => {
                const next = e.target.checked;
                setEnabled(next);
                if (next) void scanSystemClipboard(true);
              }}
            />
            <span>Auto-cek saat fokus</span>
          </label>
          <button
            onClick={() => void scanSystemClipboard(false)}
            className="of-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
          >
            <ClipboardCheck className="h-3.5 w-3.5" /> Periksa Clipboard
          </button>
        </div>
      </div>

      <input
        value={manualText}
        onChange={(e) => handleManualChange(e.target.value)}
        placeholder="Atau tempel manual URL / JSON / JWT (eyJ...) / #HEX / SHA-256 di sini..."
        className="of-elevated w-full rounded-lg px-3 py-2 font-mono text-xs outline-none"
      />

      {detection.kind !== 'none' && (
        <div className="of-elevated space-y-2.5 rounded-lg p-3.5 text-xs">
          {detection.kind === 'url' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="mr-2 rounded bg-blue-500/20 px-2 py-0.5 font-bold" style={{ color: 'var(--of-accent)' }}>
                  URL
                </span>
                <span className="truncate font-mono">{detection.raw}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => onNavigate('downloader')}
                  className="of-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold"
                >
                  <Download className="h-3.5 w-3.5" /> Unduh (IDM)
                </button>
                <button
                  onClick={() => onNavigate('vault')}
                  className="of-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold"
                >
                  <QrCode className="h-3.5 w-3.5" /> Buat QR
                </button>
              </div>
            </div>
          )}

          {detection.kind === 'sha256' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="mr-2 rounded bg-emerald-500/20 px-2 py-0.5 font-bold" style={{ color: 'var(--of-success)' }}>
                  SHA-256
                </span>
                <span className="font-mono break-all">{detection.raw}</span>
              </div>
              <button
                onClick={() => onNavigate('vault')}
                className="of-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Verifikasi di Vault
              </button>
            </div>
          )}

          {detection.kind === 'hex' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span
                  className="h-9 w-9 shrink-0 rounded-lg border"
                  style={{ background: detection.hexNorm, borderColor: 'var(--of-border)' }}
                />
                <div className="space-y-0.5 font-mono">
                  <div className="flex items-center gap-1.5 font-bold">
                    <Palette className="h-3.5 w-3.5" style={{ color: 'var(--of-accent)' }} />
                    {detection.hexNorm}
                  </div>
                  <div style={{ color: 'var(--of-muted)' }}>
                    {detection.rgb} • {detection.hsl}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => void copyValue(detection.rgb ?? '', 'RGB')}
                  className="of-btn-secondary inline-flex items-center gap-1 rounded px-2 py-1 font-semibold"
                >
                  <Copy className="h-3 w-3" /> RGB
                </button>
                <button
                  onClick={() => void copyValue(detection.hsl ?? '', 'HSL')}
                  className="of-btn-secondary inline-flex items-center gap-1 rounded px-2 py-1 font-semibold"
                >
                  <Copy className="h-3 w-3" /> HSL
                </button>
              </div>
            </div>
          )}

          {detection.kind === 'json' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded bg-blue-500/20 px-2 py-0.5 font-bold" style={{ color: 'var(--of-accent)' }}>
                  JSON VALID
                </span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => void copyValue(detection.prettyJson ?? '', 'JSON rapi')}
                    className="of-btn-secondary inline-flex items-center gap-1 rounded px-2.5 py-1 font-semibold"
                  >
                    <Copy className="h-3 w-3" /> Salin Rapi
                  </button>
                  <button
                    onClick={() => onNavigate('micro-apps')}
                    className="of-btn-primary inline-flex items-center gap-1 rounded px-2.5 py-1 font-semibold"
                  >
                    <ExternalLink className="h-3 w-3" /> Micro-Apps
                  </button>
                </div>
              </div>
              <pre className="max-h-40 overflow-auto rounded bg-black/30 p-2.5 font-mono text-[11px]">
                {detection.prettyJson}
              </pre>
            </div>
          )}

          {detection.kind === 'jwt' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 font-bold" style={{ color: 'var(--of-warning)' }}>
                    <KeyRound className="h-3 w-3" /> JWT DECODED
                  </span>
                  {detection.jwtExpired !== null && (
                    <span
                      className="rounded px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        background: detection.jwtExpired ? 'rgba(239,68,68,0.18)' : 'rgba(16,185,129,0.18)',
                        color: detection.jwtExpired ? 'var(--of-danger)' : 'var(--of-success)',
                      }}
                    >
                      {detection.jwtExpired ? 'EXPIRED' : 'AKTIF'}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => void copyValue(detection.jwtPayload ?? '', 'Payload JWT')}
                  className="of-btn-secondary inline-flex items-center gap-1 rounded px-2.5 py-1 font-semibold"
                >
                  <Copy className="h-3 w-3" /> Salin Payload
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <pre className="max-h-36 overflow-auto rounded bg-black/30 p-2 font-mono text-[11px]">
                  {`// HEADER\n${detection.jwtHeader}`}
                </pre>
                <pre className="max-h-36 overflow-auto rounded bg-black/30 p-2 font-mono text-[11px]">
                  {`// PAYLOAD\n${detection.jwtPayload}`}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
