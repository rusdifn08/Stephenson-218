import { useCallback, useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { ShieldCheck, Cpu, Smartphone, Sun, Moon, PackagePlus, Wrench } from 'lucide-react';
import type { ThemeMode } from '@omniforge/design-tokens';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';
import {
  getShellCapabilities,
  installSidecarOffline,
  isTauriRuntime,
  listSidecars,
  type ShellCapabilities,
  type SidecarView,
} from '../lib/tauri';

interface SettingsViewProps {
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  lang: Lang;
  onLangChange: (l: Lang) => void;
  onToast: (level: string, message: string) => void;
}

export function SettingsView({
  theme,
  onThemeChange,
  lang,
  onLangChange,
  onToast,
}: SettingsViewProps) {
  const t = TRANSLATIONS[lang];
  const [caps, setCaps] = useState<ShellCapabilities | null>(null);
  const [sidecars, setSidecars] = useState<SidecarView[]>([]);

  const loadSidecars = useCallback(() => {
    listSidecars().then(setSidecars).catch(() => {});
  }, []);

  useEffect(() => {
    getShellCapabilities().then(setCaps).catch(() => {});
    loadSidecars();
  }, [loadSidecars]);

  const handleImportSidecar = async (id: string, name: string) => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk mengimpor paket sidecar offline.');
      return;
    }
    const file = await open({ multiple: false, title: `Pilih arsip/biner offline untuk ${name}` });
    if (!file || Array.isArray(file)) return;
    try {
      await installSidecarOffline(id, file);
      onToast('success', `${name} berhasil diimpor ke direktori sidecar lokal.`);
      loadSidecars();
    } catch (err) {
      onToast('error', String(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="of-card space-y-4 p-6">
        <h2 className="text-xl font-bold">{t.settings}</h2>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--of-border)' }}>
          <div>
            <div className="font-semibold">Tema Aplikasi (Design Tokens Sync)</div>
            <div className="text-xs" style={{ color: 'var(--of-muted)' }}>
              Otomatis disinkronkan ke seluruh micro-app Tier 2 di dalam iframe sandbox.
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onThemeChange('light')}
              className={`${theme === 'light' ? 'of-btn-primary' : 'of-btn-secondary'} inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold`}
            >
              <Sun className="h-3.5 w-3.5" /> {t.themeLight}
            </button>
            <button
              onClick={() => onThemeChange('dark')}
              className={`${theme === 'dark' ? 'of-btn-primary' : 'of-btn-secondary'} inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold`}
            >
              <Moon className="h-3.5 w-3.5" /> {t.themeDark}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--of-border)' }}>
          <div>
            <div className="font-semibold">Bahasa / Language</div>
            <div className="text-xs" style={{ color: 'var(--of-muted)' }}>i18n JSON built-in (ID / EN).</div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onLangChange('id')}
              className={`${lang === 'id' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
            >
              Indonesia
            </button>
            <button
              onClick={() => onLangChange('en')}
              className={`${lang === 'en' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
            >
              English
            </button>
          </div>
        </div>
      </div>

      {/* Tier 3 Engine & Sidecar Manager */}
      <div className="of-card space-y-3 p-6">
        <div className="flex items-center gap-2 text-base font-bold">
          <Wrench className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
          Tier 3 Engine & Sidecar Manager (On-Demand)
        </div>
        <p className="text-xs" style={{ color: 'var(--of-muted)' }}>
          Seluruh biner CLI berat berukuran <code>0 MB</code> di installer awal dan diisolasi untuk kepatuhan Opsi B.
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {sidecars.map((sc) => (
            <div key={sc.id} className="of-elevated flex flex-col justify-between gap-2 rounded-xl p-4 text-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <b className="text-sm">{sc.name}</b>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      background: sc.installed ? 'rgba(16,185,129,0.16)' : 'rgba(245,158,11,0.14)',
                      color: sc.installed ? 'var(--of-success)' : 'var(--of-warning)',
                    }}
                  >
                    {sc.installed
                      ? sc.fromSystemPath
                        ? 'Terdeteksi di PATH'
                        : 'Terpasang Lokal'
                      : 'Belum terpasang'}
                  </span>
                </div>
                <div className="mt-1" style={{ color: 'var(--of-muted)' }}>{sc.description}</div>
                {sc.detectedVersion && (
                  <div className="mt-1 truncate font-mono text-[10px]" style={{ color: 'var(--of-success)' }}>
                    {sc.detectedVersion}
                  </div>
                )}
                <div className="mt-1 font-mono text-[10px]" style={{ color: 'var(--of-muted)' }}>
                  {sc.license} • {sc.kind}
                </div>
              </div>
              <button
                onClick={() => handleImportSidecar(sc.id, sc.name)}
                className="of-btn-secondary inline-flex w-fit items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                <PackagePlus className="h-3.5 w-3.5" /> Impor Offline Pack
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="of-card space-y-2 p-5 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Cpu className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
            Runtime Info
          </div>
          <div>OS / Arch: <b>{caps ? `${caps.os} (${caps.arch})` : '...'}</b></div>
          <div>Versi: <b>{caps?.version ?? '0.3.0'}</b></div>
          <div>Lisensi Induk: <b>{caps?.license ?? 'MIT OR Apache-2.0'}</b></div>
          <div className="break-all">Packs Dir: <code>{caps?.packsDir ?? 'packs/'}</code></div>
        </div>

        <div className="of-card space-y-2 p-5 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold">
            <ShieldCheck className="h-4 w-4" style={{ color: 'var(--of-success)' }} />
            Kepatuhan Opsi B & Android-Ready
          </div>
          <p style={{ color: 'var(--of-muted)' }}>
            Seluruh crate inti dan submodule terverifikasi permisif (<code>MIT OR Apache-2.0</code>). Repo
            GPL/AGPL/LGPL diisolasi di manifest Tier 3 & Tier 4.
          </p>
          <div className="flex items-center gap-1.5 pt-1" style={{ color: 'var(--of-accent)' }}>
            <Smartphone className="h-3.5 w-3.5" />
            <span>Siap <code>tauri android init</code> saat Android SDK/NDK terpasang.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
