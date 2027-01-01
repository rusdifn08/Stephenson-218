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
  CopyCheck,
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
import { PILLARS, type ViewId } from './data/pillars';
import { TRANSLATIONS, type Lang } from './i18n/translations';
import { CommandPalette } from './components/CommandPalette';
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
  'system-tools': { labelKey: 'systemTools', icon: CopyCheck },
  vault: { labelKey: 'vault', icon: ShieldCheck },
  'launcher-hub': { labelKey: 'launcherHub', icon: Rocket },
  settings: { labelKey: 'settings', icon: Settings },
};

const SIDEBAR_VIEWS: ViewId[] = [
  'home',
  'downloader',
  'scanner',
  'image-lab',
  'pdf-suite',
  'micro-apps',
  'notes',
  'localsend',
  'system-tools',
  'vault',
  'launcher-hub',
  'settings',
];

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
      {/* Desktop Sidebar (7 Pillars) */}
      <aside
        className={`hidden shrink-0 flex-col border-r transition-all md:flex ${sidebarOpen ? 'w-64' : 'w-16'}`}
        style={{ background: 'var(--of-surface)', borderColor: 'var(--of-border)' }}
      >
        <div
          className="flex h-14 items-center justify-between border-b px-3"
          style={{ borderColor: 'var(--of-border)' }}
        >
          {sidebarOpen && (
            <div className="flex items-center gap-2 overflow-hidden">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-black text-white"
                style={{ background: 'var(--of-accent)' }}
              >
                OF
              </div>
              <div className="truncate">
                <div className="text-sm font-bold leading-none">{t.appName}</div>
                <div className="mt-0.5 text-[10px]" style={{ color: 'var(--of-muted)' }}>
                  v0.2.0 • Wave 6
                </div>
              </div>
            </div>
          )}
          <button
            onClick={() => setSidebarOpen((s) => !s)}
            className="rounded-lg p-1.5 hover:bg-blue-500/10"
            title="Toggle Sidebar"
          >
            {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2">
          {sidebarOpen && (
            <div className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--of-muted)' }}>
              Workspace
            </div>
          )}
          {SIDEBAR_VIEWS.map((viewId) => {
            const Icon = VIEW_META[viewId].icon;
            const active = activeView === viewId;
            return (
              <button
                key={viewId}
                onClick={() => openView(viewId)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors"
                style={{
                  background: active ? 'rgba(59,130,246,0.16)' : 'transparent',
                  color: active ? 'var(--of-accent)' : 'var(--of-fg)',
                }}
                title={t[VIEW_META[viewId].labelKey]}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {sidebarOpen && <span className="truncate">{t[VIEW_META[viewId].labelKey]}</span>}
              </button>
            );
          })}

          {sidebarOpen && (
            <>
              <div className="px-2 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--of-muted)' }}>
                7 Pilar OmniForge
              </div>
              {PILLARS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => openView(p.targetView)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-blue-500/10"
                >
                  <span className="truncate" style={{ color: 'var(--of-muted)' }}>
                    {lang === 'id' ? p.labelId : p.labelEn}
                  </span>
                  <span className="rounded px-1.5 py-0.5 text-[9px] font-bold" style={{ background: 'var(--of-surface-elevated)', color: p.status === 'ready' ? 'var(--of-success)' : 'var(--of-muted)' }}>
                    {p.tierBadge}
                  </span>
                </button>
              ))}
            </>
          )}
        </nav>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3"
          style={{ background: 'var(--of-surface)', borderColor: 'var(--of-border)' }}
        >
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMobileDrawer(true)}
              className="rounded-lg p-2 hover:bg-blue-500/10 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setPaletteOpen(true)}
              className="of-elevated flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs"
              style={{ color: 'var(--of-muted)' }}
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.searchPlaceholder}</span>
              <span className="sm:hidden">Ctrl+K</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="hidden rounded-full px-2.5 py-1 text-[10px] font-semibold lg:inline-block"
              style={{ background: 'rgba(16,185,129,0.14)', color: 'var(--of-success)' }}
            >
              {t.licenseBadge}
            </span>
            <button
              onClick={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
              className="of-btn-secondary rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase"
            >
              {lang}
            </button>
            <button
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="of-btn-secondary rounded-lg p-1.5"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Desktop Multi-Tab Bar */}
        <div
          className="hidden shrink-0 items-center gap-1 overflow-x-auto border-b px-3 py-1.5 md:flex"
          style={{ background: 'var(--of-bg)', borderColor: 'var(--of-border)' }}
        >
          {tabs.map((viewId) => {
            const active = viewId === activeView;
            const Icon = VIEW_META[viewId].icon;
            return (
              <div
                key={viewId}
                onClick={() => setActiveView(viewId)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors"
                style={{
                  background: active ? 'var(--of-surface)' : 'transparent',
                  border: active ? '1px solid var(--of-border)' : '1px solid transparent',
                  color: active ? 'var(--of-fg)' : 'var(--of-muted)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t[VIEW_META[viewId].labelKey]}</span>
                {tabs.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(viewId);
                    }}
                    className="ml-1 rounded p-0.5 hover:bg-red-500/20"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <main className="flex-1 overflow-y-auto p-4 pb-20 md:p-6 md:pb-6">{renderContent()}</main>

        {/* Android / Mobile Bottom Navigation Bar */}
        <nav
          className="flex h-16 shrink-0 items-center justify-around border-t md:hidden"
          style={{ background: 'var(--of-surface)', borderColor: 'var(--of-border)' }}
        >
          {quickNavItems.map((viewId) => {
            const Icon = VIEW_META[viewId].icon;
            const active = activeView === viewId;
            return (
              <button
                key={viewId}
                onClick={() => openView(viewId)}
                className="flex flex-col items-center gap-1 px-2 py-1 text-[10px] font-semibold"
                style={{ color: active ? 'var(--of-accent)' : 'var(--of-muted)' }}
              >
                <Icon className="h-5 w-5" />
                <span>{t[VIEW_META[viewId].labelKey].split(' ')[0]}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Drawer */}
      {mobileDrawer && (
        <div className="fixed inset-0 z-50 flex bg-black/60 md:hidden" onClick={() => setMobileDrawer(false)}>
          <div
            className="flex h-full w-72 flex-col p-4"
            style={{ background: 'var(--of-surface)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="font-bold">{t.appName} — 7 Pilar</div>
              <button onClick={() => setMobileDrawer(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-1">
              {SIDEBAR_VIEWS.map((viewId) => {
                const Icon = VIEW_META[viewId].icon;
                return (
                  <button
                    key={viewId}
                    onClick={() => openView(viewId)}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-blue-500/10"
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
            className="of-card pointer-events-auto px-4 py-2.5 text-xs font-semibold shadow-lg"
            style={{
              borderColor:
                toast.level === 'error'
                  ? 'var(--of-danger)'
                  : toast.level === 'success'
                    ? 'var(--of-success)'
                    : 'var(--of-accent)',
            }}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
