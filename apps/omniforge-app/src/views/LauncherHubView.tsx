import { useCallback, useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { ExternalLink, Smartphone, Play, FolderPlus, Trash2, Archive, Search } from 'lucide-react';
import { AppIcon } from '../components/AppIcons';
import { PageHeader } from '../components/PageHeader';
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

const PILLAR_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'design-media', label: 'Desain & Media' },
  { id: '3d-cad', label: '3D & CAD' },
  { id: 'office', label: 'Office' },
  { id: 'converter-pdf', label: 'PDF' },
];

export function LauncherHubView({ lang, onToast }: LauncherHubViewProps) {
  const t = TRANSLATIONS[lang];
  const [data, setData] = useState<LauncherCatalogResponse | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [query, setQuery] = useState<string>('');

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

  const q = query.trim().toLowerCase();
  const apps = (data?.apps ?? []).filter((a) => {
    const matchPillar = filter === 'all' || a.pillar === filter;
    const matchQuery =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.description.toLowerCase().includes(q) ||
      a.fileAssociations.some((ext) => ext.toLowerCase().includes(q));
    return matchPillar && matchQuery;
  });

  const installedCount = (data?.apps ?? []).filter(
    (a) => a.status.state === 'installed' || a.status.state === 'externalRegistered',
  ).length;

  return (
    <div className="space-y-4">
      <PageHeader
        icon="launcher-hub"
        title="Portable App Hub"
        badge={`${installedCount}/${data?.apps.length ?? 0} Siap`}
        subtitle={`Folder isolasi: ${data?.appsRoot || '%LOCALAPPDATA%\\OmniForge\\apps'}`}
      />

      {data?.desktopOnly && (
        <div className="of-elevated flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs">
          <Smartphone className="h-4 w-4 shrink-0" style={{ color: 'var(--of-accent)' }} />
          {t.desktopOnlyNotice}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="of-segmented">
          {PILLAR_FILTERS.map((p) => (
            <button
              key={p.id}
              onClick={() => setFilter(p.id)}
              className={`of-seg-btn ${filter === p.id ? 'of-seg-btn-active' : ''}`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="of-elevated flex w-full items-center gap-2 rounded-lg px-3 py-1.5 sm:w-64">
          <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--of-muted)' }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari aplikasi atau ekstensi (.blend)..."
            className="w-full bg-transparent text-xs outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        {apps.map((app) => {
          const isReady = app.status.state === 'installed' || app.status.state === 'externalRegistered';
          return (
            <div key={app.id} className="of-card flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start gap-3.5">
                  <AppIcon id={app.id} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-[14px] font-semibold tracking-tight">{app.name}</h3>
                      <span
                        className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-medium"
                        style={{ color: isReady ? 'var(--of-success)' : 'var(--of-subtle)' }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: isReady ? 'var(--of-success)' : 'var(--of-border-strong)' }}
                        />
                        {isReady ? 'Siap' : 'Belum'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="of-chip font-mono text-[10px]">{app.license}</span>
                      {app.version && app.version !== 'latest' && (
                        <span className="of-chip font-mono text-[10px]">v{app.version}</span>
                      )}
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-[12px] leading-relaxed" style={{ color: 'var(--of-muted)' }}>
                  {app.description}
                </p>

                {app.fileAssociations.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {app.fileAssociations.slice(0, 6).map((ext) => (
                      <span key={ext} className="of-chip font-mono text-[10px]">
                        {ext}
                      </span>
                    ))}
                  </div>
                )}

                {isReady && app.status.executablePath && (
                  <div className="mt-2.5 truncate font-mono text-[10px]" style={{ color: 'var(--of-success)' }}>
                    {app.status.executablePath}
                  </div>
                )}
              </div>

              <div
                className="mt-4 flex items-center justify-between gap-2 border-t pt-3"
                style={{ borderColor: 'var(--of-border)' }}
              >
                <div className="flex flex-wrap gap-1.5">
                  {isReady ? (
                    <>
                      <button
                        onClick={() => handleLaunch(app.id, app.name)}
                        className="of-btn-primary inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold"
                      >
                        <Play className="h-3 w-3" /> Luncurkan
                      </button>
                      <button
                        onClick={() => handleUnregister(app.id, app.name)}
                        className="of-btn-secondary inline-flex items-center rounded-md p-1.5"
                        title="Hapus registrasi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => handleImportZip(app.id, app.name)}
                        className="of-btn-primary inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold"
                      >
                        <Archive className="h-3 w-3" /> Impor ZIP
                      </button>
                      <button
                        onClick={() => handleRegister(app.id, app.name)}
                        className="of-btn-secondary inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium"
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
                  className="of-btn-secondary inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium"
                  title="Situs Resmi"
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
