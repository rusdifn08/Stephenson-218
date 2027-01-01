import { useCallback, useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { ShieldCheck, Cpu, Smartphone, Sun, Moon, PackagePlus } from 'lucide-react';
import { AppIcon } from '../components/AppIcons';
import { PageHeader } from '../components/PageHeader';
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
    <div className="space-y-4">
      <PageHeader
        icon="settings"
        title={t.settings}
        subtitle="Tema tampilan, bahasa antarmuka, dan manajemen engine sidecar opsional."
      />

      <div className="of-card divide-y px-5" style={{ borderColor: 'var(--of-border)' }}>
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <div className="text-sm font-semibold">Tema Aplikasi</div>
            <div className="text-xs" style={{ color: 'var(--of-muted)' }}>
              Tersinkronisasi otomatis ke seluruh micro-app di dalam workspace.
            </div>
          </div>
          <div className="of-segmented">
            <button
              onClick={() => onThemeChange('light')}
              className={`of-seg-btn ${theme === 'light' ? 'of-seg-btn-active' : ''}`}
            >
              <Sun className="h-3.5 w-3.5" /> {t.themeLight}
            </button>
            <button
              onClick={() => onThemeChange('dark')}
              className={`of-seg-btn ${theme === 'dark' ? 'of-seg-btn-active' : ''}`}
            >
              <Moon className="h-3.5 w-3.5" /> {t.themeDark}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4" style={{ borderColor: 'var(--of-border)' }}>
          <div>
            <div className="text-sm font-semibold">Bahasa / Language</div>
            <div className="text-xs" style={{ color: 'var(--of-muted)' }}>Bahasa antarmuka aplikasi (ID / EN).</div>
          </div>
          <div className="of-segmented">
            <button
              onClick={() => onLangChange('id')}
              className={`of-seg-btn ${lang === 'id' ? 'of-seg-btn-active' : ''}`}
            >
              Indonesia
            </button>
            <button
              onClick={() => onLangChange('en')}
              className={`of-seg-btn ${lang === 'en' ? 'of-seg-btn-active' : ''}`}
            >
              English
            </button>
          </div>
        </div>
      </div>

      {/* Sidecar Engine Manager */}
      <div className="of-card space-y-3.5 p-5">
        <div>
          <h3 className="text-sm font-semibold">Engine & Sidecar Opsional (On-Demand)</h3>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--of-muted)' }}>
            Biner CLI berat tidak dibundel di installer inti (0 MB awal) dan dijalankan sebagai proses terpisah.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {sidecars.map((sc) => (
            <div key={sc.id} className="of-elevated flex flex-col justify-between gap-3 rounded-xl p-4 text-xs">
              <div className="flex items-start gap-3">
                <AppIcon id={sc.id} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <b className="truncate text-[13.5px]">{sc.name}</b>
                    <span
                      className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-medium"
                      style={{ color: sc.installed ? 'var(--of-success)' : 'var(--of-subtle)' }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: sc.installed ? 'var(--of-success)' : 'var(--of-border-strong)' }}
                      />
                      {sc.installed ? (sc.fromSystemPath ? 'PATH' : 'Lokal') : 'Belum'}
                    </span>
                  </div>
                  <div className="mt-1 leading-relaxed" style={{ color: 'var(--of-muted)' }}>{sc.description}</div>
                  {sc.detectedVersion && (
                    <div className="mt-1 truncate font-mono text-[10px]" style={{ color: 'var(--of-success)' }}>
                      {sc.detectedVersion}
                    </div>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <span className="of-chip font-mono text-[10px]">{sc.license}</span>
                    <span className="of-chip font-mono text-[10px]">{sc.kind}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => handleImportSidecar(sc.id, sc.name)}
                className="of-btn-secondary inline-flex w-fit items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium"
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
          <div>Versi: <b>{caps?.version ?? '0.4.0'}</b></div>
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
