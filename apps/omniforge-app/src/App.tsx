import { useCallback, useEffect, useState } from 'react';
import {
  Home,
  Download,
  ScanLine,
  ImageDown,
  FileText,
  Blocks,
  StickyNote,
  Wifi,
  SlidersHorizontal,
  ShieldCheck,
  Rocket,
  Settings,
  Search,
  Sun,
  Moon,
  X,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { applyThemeToDocument, type ThemeMode } from '@omniforge/design-tokens';
import { type ViewId } from './data/pillars';
import { TRANSLATIONS, type Lang } from './i18n/translations';
import { CommandPalette } from './components/CommandPalette';
import { OmniForgeLogo } from './components/AppIcons';
import { HomeDropzoneView } from './views/HomeDropzoneView';
import { DownloaderView } from './views/DownloaderView';
import { ScannerView } from './views/ScannerView';
import { ImageLabView } from './views/ImageLabView';
import { PdfSuiteView } from './views/PdfSuiteView';
import { MicroAppsView } from './views/MicroAppsView';
import { NotesView } from './views/NotesView';
import { LocalSendView } from './views/LocalSendView';
import { SystemToolsView } from './views/SystemToolsView';
import { VaultView } from './views/VaultView';
import { LauncherHubView } from './views/LauncherHubView';
import { SettingsView } from './views/SettingsView';

interface ToastMsg {
  id: number;
  level: string;
  message: string;
}

const VIEW_META: Record<ViewId, { labelKey: keyof typeof TRANSLATIONS.id; icon: typeof Home }> = {
  home: { labelKey: 'home', icon: Home },
  downloader: { labelKey: 'downloader', icon: Download },
  scanner: { labelKey: 'scanner', icon: ScanLine },
  'image-lab': { labelKey: 'imageLab', icon: ImageDown },
  'pdf-suite': { labelKey: 'pdfSuite', icon: FileText },
  'micro-apps': { labelKey: 'microApps', icon: Blocks },
  notes: { labelKey: 'notes', icon: StickyNote },
  localsend: { labelKey: 'localsend', icon: Wifi },
  'system-tools': { labelKey: 'systemTools', icon: SlidersHorizontal },
  vault: { labelKey: 'vault', icon: ShieldCheck },
  'launcher-hub': { labelKey: 'launcherHub', icon: Rocket },
  settings: { labelKey: 'settings', icon: Settings },
};

const SIDEBAR_GROUPS: { labelId: string; labelEn: string; items: ViewId[] }[] = [
  { labelId: 'Utama', labelEn: 'Overview', items: ['home'] },
  {
    labelId: 'Dokumen & Media',
    labelEn: 'Docs & Media',
    items: ['scanner', 'pdf-suite', 'image-lab', 'downloader', 'notes'],
  },
  {
    labelId: 'Ruang Kerja & 3D',
    labelEn: 'Workspace & 3D',
    items: ['micro-apps', 'launcher-hub'],
  },
  {
    labelId: 'Sistem & Keamanan',
    labelEn: 'System & Security',
    items: ['localsend', 'system-tools', 'vault', 'settings'],
  },
];

const ALL_SIDEBAR_VIEWS: ViewId[] = SIDEBAR_GROUPS.flatMap((g) => g.items);

export function App() {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [lang, setLang] = useState<Lang>('id');
  const [tabs, setTabs] = useState<ViewId[]>(['home']);
  const [activeView, setActiveView] = useState<ViewId>('home');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pushToast = useCallback((level: string, message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, level, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3500);
  }, []);

  const openView = useCallback((view: ViewId) => {
    setTabs((prev) => (prev.includes(view) ? prev : [...prev, view]));
    setActiveView(view);
    setMobileDrawer(false);
  }, []);

  const closeTab = (view: ViewId) => {
    if (tabs.length <= 1) return;
    const next = tabs.filter((v) => v !== view);
    setTabs(next);
    if (activeView === view) setActiveView(next[next.length - 1]);
  };

  const renderContent = () => {
    switch (activeView) {
      case 'home':
        return <HomeDropzoneView lang={lang} onNavigate={openView} onToast={pushToast} />;
      case 'downloader':
        return <DownloaderView onToast={pushToast} />;
      case 'scanner':
        return <ScannerView onToast={pushToast} onOpenNotes={() => openView('notes')} />;
      case 'image-lab':
        return <ImageLabView onToast={pushToast} />;
      case 'pdf-suite':
        return <PdfSuiteView onToast={pushToast} />;
      case 'micro-apps':
        return <MicroAppsView theme={theme} onToast={pushToast} />;
      case 'notes':
        return <NotesView onToast={pushToast} />;
      case 'localsend':
        return <LocalSendView onToast={pushToast} />;
      case 'system-tools':
        return <SystemToolsView onToast={pushToast} />;
      case 'vault':
        return <VaultView onToast={pushToast} />;
      case 'launcher-hub':
        return <LauncherHubView lang={lang} onToast={pushToast} />;
      case 'settings':
        return (
          <SettingsView
            theme={theme}
            onThemeChange={setTheme}
            lang={lang}
            onLangChange={setLang}
            onToast={pushToast}
          />
        );
    }
  };

  const quickNavItems: ViewId[] = ['home', 'scanner', 'downloader', 'localsend', 'micro-apps'];

  return (
    <div className="flex h-screen flex-col overflow-hidden md:flex-row">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r transition-all duration-150 md:flex ${sidebarOpen ? 'w-60' : 'w-[60px]'}`}
        style={{ background: 'var(--of-surface)', borderColor: 'var(--of-border)' }}
      >
        <div
          className="flex h-13 shrink-0 items-center justify-between border-b px-3"
          style={{ borderColor: 'var(--of-border)' }}
        >
          {sidebarOpen ? (
            <button
              onClick={() => openView('home')}
              className="flex min-w-0 items-center gap-2.5 text-left"
            >
              <OmniForgeLogo size={28} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[13.5px] font-semibold tracking-tight leading-none">
                    {t.appName}
                  </span>
                  <span className="of-chip font-mono text-[9.5px] px-1.5 py-0.5">v0.4.0</span>
                </div>
                <div className="mt-1 truncate text-[10px]" style={{ color: 'var(--of-subtle)' }}>
                  Local Workspace Suite
                </div>
              </div>
            </button>
          ) : (
            <button onClick={() => openView('home')} className="mx-auto" title={t.appName}>
              <OmniForgeLogo size={28} />
            </button>
          )}
          {sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(false)}
              className="rounded-md p-1.5 transition-colors hover:bg-white/5"
              style={{ color: 'var(--of-muted)' }}
              title="Ciutkan Sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-2.5">
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="mb-2 flex w-full items-center justify-center rounded-md p-2 transition-colors hover:bg-white/5"
              style={{ color: 'var(--of-muted)' }}
              title="Perluas Sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          {SIDEBAR_GROUPS.map((group, gIdx) => (
            <div key={group.labelEn} className={gIdx > 0 ? 'mt-4' : ''}>
              {sidebarOpen && (
                <div
                  className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--of-subtle)' }}
                >
                  {lang === 'id' ? group.labelId : group.labelEn}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((viewId) => {
                  const Icon = VIEW_META[viewId].icon;
                  const active = activeView === viewId;
                  return (
                    <button
                      key={viewId}
                      onClick={() => openView(viewId)}
                      className={`group relative flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                        sidebarOpen ? 'gap-2.5' : 'justify-center'
                      }`}
                      style={{
                        background: active ? 'var(--of-surface-elevated)' : 'transparent',
                        color: active ? 'var(--of-fg)' : 'var(--of-muted)',
                        fontWeight: active ? 600 : 500,
                      }}
                      title={t[VIEW_META[viewId].labelKey]}
                    >
                      {active && (
                        <span
                          className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full"
                          style={{ background: 'var(--of-accent)' }}
                        />
                      )}
                      <Icon
                        className="h-4 w-4 shrink-0"
                        style={{ color: active ? 'var(--of-accent)' : 'var(--of-muted)' }}
                      />
                      {sidebarOpen && (
                        <span className="truncate">{t[VIEW_META[viewId].labelKey]}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {sidebarOpen && (
          <div
            className="shrink-0 border-t px-3 py-2.5 text-[10.5px]"
            style={{ borderColor: 'var(--of-border)', color: 'var(--of-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--of-success)' }} />
                0 Telemetri
              </span>
              <span className="font-mono">MIT / Apache</span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className="flex h-13 shrink-0 items-center justify-between gap-3 border-b px-3.5"
          style={{ background: 'var(--of-surface)', borderColor: 'var(--of-border)' }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              onClick={() => setMobileDrawer(true)}
              className="rounded-md p-2 hover:bg-white/5 md:hidden"
              style={{ color: 'var(--of-muted)' }}
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              onClick={() => setPaletteOpen(true)}
              className="of-elevated flex w-full max-w-sm items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-xs transition-colors hover:border-[var(--of-border-strong)]"
              style={{ color: 'var(--of-muted)' }}
            >
              <span className="flex min-w-0 items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t.searchPlaceholder}</span>
              </span>
              <span className="hidden shrink-0 items-center gap-1 sm:inline-flex">
                <kbd className="of-kbd">Ctrl</kbd>
                <kbd className="of-kbd">K</kbd>
              </span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className="of-chip hidden items-center gap-1.5 py-1 px-2.5 text-[11px] font-medium lg:inline-flex"
              style={{ color: 'var(--of-fg)' }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--of-success)' }} />
              {lang === 'id' ? '100% Lokal' : '100% Local'}
            </span>
            <button
              onClick={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
              className="of-btn-secondary rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase"
              title="Ganti Bahasa"
            >
              {lang}
            </button>
            <button
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="of-btn-secondary rounded-md p-1.5"
              title="Ganti Tema"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </header>

        {/* Desktop Multi-Tab Bar */}
        <div
          className="hidden shrink-0 items-center gap-1 overflow-x-auto border-b px-3 py-1 md:flex"
          style={{ background: 'var(--of-bg)', borderColor: 'var(--of-border)' }}
        >
          {tabs.map((viewId) => {
            const active = viewId === activeView;
            const Icon = VIEW_META[viewId].icon;
            return (
              <div
                key={viewId}
                onClick={() => setActiveView(viewId)}
                className="flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors"
                style={{
                  background: active ? 'var(--of-surface)' : 'transparent',
                  border: active ? '1px solid var(--of-border)' : '1px solid transparent',
                  color: active ? 'var(--of-fg)' : 'var(--of-muted)',
                  boxShadow: active ? 'var(--of-shadow-sm)' : 'none',
                }}
              >
                <Icon className="h-3 w-3 shrink-0" style={{ color: active ? 'var(--of-accent)' : 'var(--of-muted)' }} />
                <span className="whitespace-nowrap">{t[VIEW_META[viewId].labelKey]}</span>
                {tabs.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(viewId);
                    }}
                    className="ml-0.5 rounded p-0.5 opacity-60 hover:bg-white/10 hover:opacity-100"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <main className="flex-1 overflow-y-auto px-4 py-5 pb-20 md:px-6 md:py-5 md:pb-6">
          <div className="mx-auto max-w-6xl">{renderContent()}</div>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          className="flex h-15 shrink-0 items-center justify-around border-t md:hidden"
          style={{ background: 'var(--of-surface)', borderColor: 'var(--of-border)' }}
        >
          {quickNavItems.map((viewId) => {
            const Icon = VIEW_META[viewId].icon;
            const active = activeView === viewId;
            return (
              <button
                key={viewId}
                onClick={() => openView(viewId)}
                className="flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium"
                style={{ color: active ? 'var(--of-accent)' : 'var(--of-muted)' }}
              >
                <Icon className="h-4.5 w-4.5" />
                <span>{t[VIEW_META[viewId].labelKey].split(' ')[0]}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Drawer */}
      {mobileDrawer && (
        <div className="fixed inset-0 z-50 flex bg-black/65 md:hidden" onClick={() => setMobileDrawer(false)}>
          <div
            className="flex h-full w-72 flex-col border-r p-4"
            style={{ background: 'var(--of-surface)', borderColor: 'var(--of-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <OmniForgeLogo size={26} />
                <span className="text-sm font-semibold">{t.appName}</span>
              </div>
              <button onClick={() => setMobileDrawer(false)} style={{ color: 'var(--of-muted)' }}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-0.5 overflow-y-auto">
              {ALL_SIDEBAR_VIEWS.map((viewId) => {
                const Icon = VIEW_META[viewId].icon;
                const active = activeView === viewId;
                return (
                  <button
                    key={viewId}
                    onClick={() => openView(viewId)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium"
                    style={{
                      background: active ? 'var(--of-surface-elevated)' : 'transparent',
                      color: active ? 'var(--of-fg)' : 'var(--of-muted)',
                    }}
                  >
                    <Icon className="h-4 w-4" />
                    {t[VIEW_META[viewId].labelKey]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={openView}
        placeholder={t.searchPlaceholder}
        noResultsLabel={t.noResults}
      />

      <div className="pointer-events-none fixed bottom-20 right-4 z-50 space-y-2 md:bottom-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="of-card pointer-events-auto flex items-center gap-2 px-3.5 py-2 text-xs font-medium"
            style={{
              boxShadow: 'var(--of-shadow-md)',
              borderColor:
                toast.level === 'error'
                  ? 'var(--of-danger)'
                  : toast.level === 'success'
                    ? 'var(--of-success)'
                    : 'var(--of-border-strong)',
            }}
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{
                background:
                  toast.level === 'error'
                    ? 'var(--of-danger)'
                    : toast.level === 'success'
                      ? 'var(--of-success)'
                      : 'var(--of-accent)',
              }}
            />
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
