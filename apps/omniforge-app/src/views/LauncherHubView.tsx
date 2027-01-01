import { useCallback, useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { Rocket, ExternalLink, Smartphone, Play, FolderPlus, Trash2, Archive } from 'lucide-react';
import {
  installLauncherOfflineZip,
  isTauriRuntime,
  launchLauncherApp,
  listLauncherCatalog,
  registerExistingLauncherApp,
  unregisterLauncherApp,
  type LauncherCatalogResponse,
} from '../lib/tauri';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';

interface LauncherHubViewProps {
  lang: Lang;
  onToast: (level: string, message: string) => void;
}

export function LauncherHubView({ lang, onToast }: LauncherHubViewProps) {
  const t = TRANSLATIONS[lang];
  const [data, setData] = useState<LauncherCatalogResponse | null>(null);
  const [filter, setFilter] = useState<string>('all');

  const refresh = useCallback(() => {
    listLauncherCatalog()
      .then(setData)
      .catch((e) => onToast('error', String(e)));
  }, [onToast]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleRegister = async (appId: string, name: string) => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk mendaftarkan executable lokal.');
      return;
    }
    const exe = await open({
      multiple: false,
      title: `Pilih executable untuk ${name}`,
    });
    if (!exe || Array.isArray(exe)) return;
    try {
      await registerExistingLauncherApp(appId, exe);
      onToast('success', `${name} berhasil didaftarkan ke Launcher Hub.`);
      refresh();
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleLaunch = async (appId: string, name: string) => {
    try {
      const pid = await launchLauncherApp(appId, []);
      onToast('success', `${name} diluncurkan (PID ${pid}).`);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleUnregister = async (appId: string, name: string) => {
    try {
      await unregisterLauncherApp(appId);
      onToast('info', `Registrasi ${name} dihapus.`);
      refresh();
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleImportZip = async (appId: string, name: string) => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk mengimpor arsip portable .zip.');
      return;
    }
    const zip = await open({
      multiple: false,
      title: `Pilih arsip portable .zip untuk ${name}`,
      filters: [{ name: 'ZIP Archive', extensions: ['zip'] }],
    });
    if (!zip || Array.isArray(zip)) return;
    try {
      await installLauncherOfflineZip(appId, zip);
      onToast('success', `${name} berhasil diekstrak portabel (Zip-Slip checked)!`);
      refresh();
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const apps = (data?.apps ?? []).filter((a) => filter === 'all' || a.pillar === filter);
  const pillars = ['all', 'design-media', '3d-cad', 'office', 'converter-pdf'];

  return (
    <div className="space-y-5">
      <div className="of-card p-6">
        <div className="text-xs font-semibold" style={{ color: 'var(--of-warning)' }}>
          TIER 4 • UNIFIED PORTABLE APP LAUNCHER (POLA `storytold/craft-launcher`)
        </div>
        <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
          <Rocket className="h-5 w-5" style={{ color: 'var(--of-warning)' }} />
          Portable App Hub
        </h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--of-muted)' }}>
          Manifest: <code>manifests/launcher-catalog.json</code> • Direktori terisolasi:{' '}
          <code className="break-all">{data?.appsRoot || '%LOCALAPPDATA%\\OmniForge\\apps'}</code>
        </p>

        {data?.desktopOnly && (
          <div className="of-elevated mt-4 flex items-center gap-2 rounded-lg p-3 text-xs">
            <Smartphone className="h-4 w-4 shrink-0" style={{ color: 'var(--of-accent)' }} />
            {t.desktopOnlyNotice}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {pillars.map((p) => (
            <button
              key={p}
              onClick={() => setFilter(p)}
              className={`${filter === p ? 'of-btn-primary' : 'of-btn-secondary'} rounded-full px-3 py-1 text-xs font-semibold capitalize`}
            >
              {p === 'all' ? 'Semua' : p}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {apps.map((app) => {
          const isReady = app.status.state === 'installed' || app.status.state === 'externalRegistered';
          return (
            <div key={app.id} className="of-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold">{app.name}</h3>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{ background: 'var(--of-surface-elevated)', color: 'var(--of-muted)' }}
                  >
                    {app.license}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--of-muted)' }}>
                  {app.description}
                </p>
                {app.fileAssociations.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {app.fileAssociations.slice(0, 5).map((ext) => (
                      <span
                        key={ext}
                        className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                        style={{ background: 'var(--of-surface-elevated)', color: 'var(--of-fg)' }}
                      >
                        {ext}
                      </span>
                    ))}
                  </div>
                )}
                {isReady && app.status.executablePath && (
                  <div className="mt-2 truncate font-mono text-[10px]" style={{ color: 'var(--of-success)' }}>
                    {app.status.executablePath}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: 'var(--of-border)' }}>
                <div className="flex flex-wrap gap-1.5">
                  {isReady ? (
                    <>
                      <button
                        onClick={() => handleLaunch(app.id, app.name)}
                        className="of-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
                      >
                        <Play className="h-3 w-3" /> Luncurkan
                      </button>
                      <button
                        onClick={() => handleUnregister(app.id, app.name)}
                        className="of-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs"
                        title="Hapus registrasi"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => handleImportZip(app.id, app.name)}
                        className="of-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
                      >
                        <Archive className="h-3 w-3" /> Impor ZIP
                      </button>
                      <button
                        onClick={() => handleRegister(app.id, app.name)}
                        className="of-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
                      >
                        <FolderPlus className="h-3 w-3" /> Path
                      </button>
                    </>
                  )}
                </div>
                <a
                  href={app.homepage}
                  target="_blank"
                  rel="noreferrer"
                  className="of-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
                >
                  Upstream <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
