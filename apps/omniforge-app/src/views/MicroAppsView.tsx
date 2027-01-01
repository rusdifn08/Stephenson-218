import { useEffect, useState } from 'react';
import { Blocks, Box, CheckCircle2, Palette, Terminal } from 'lucide-react';
import type { ThemeMode } from '@omniforge/design-tokens';
import { IframeSandboxHost } from '../components/IframeSandboxHost';
import { getModulePackStatus, type ModulePackStatus } from '../lib/tauri';

interface MicroAppsViewProps {
  theme: ThemeMode;
  onToast: (level: string, message: string) => void;
}

export function MicroAppsView({ theme, onToast }: MicroAppsViewProps) {
  const [activeTab, setActiveTab] = useState<
    'quick-tools' | 'creative-studio' | 'viewer-3d' | 'omni-tools'
  >('quick-tools');
  const [packStatus, setPackStatus] = useState<ModulePackStatus | null>(null);

  useEffect(() => {
    getModulePackStatus('omni-tools').then(setPackStatus).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold" style={{ color: 'var(--of-accent)' }}>
            TIER 2 • CLONED WEB & SANDBOXED MICRO-APPS (`@omniforge/bridge`)
          </div>
          <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
            <Blocks className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
            Micro-Apps Workspace
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('quick-tools')}
            className={`${activeTab === 'quick-tools' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            Quick Tools Sandbox
          </button>
          <button
            onClick={() => setActiveTab('creative-studio')}
            className={`${activeTab === 'creative-studio' ? 'of-btn-primary' : 'of-btn-secondary'} inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            <Palette className="h-3.5 w-3.5" />
            Creative Studio
          </button>
          <button
            onClick={() => setActiveTab('viewer-3d')}
            className={`${activeTab === 'viewer-3d' ? 'of-btn-primary' : 'of-btn-secondary'} inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            <Box className="h-3.5 w-3.5" />
            3D Viewer (STL/OBJ)
          </button>
          <button
            onClick={() => setActiveTab('omni-tools')}
            className={`${activeTab === 'omni-tools' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            Omni-Tools Submodule (MIT)
          </button>
        </div>
      </div>

      {activeTab === 'quick-tools' ? (
        <IframeSandboxHost
          moduleId="quick-tools"
          src="/modules/quick-tools/index.html"
          title="OmniForge Quick Tools Sandbox"
          theme={theme}
          onToast={onToast}
        />
      ) : activeTab === 'creative-studio' ? (
        <IframeSandboxHost
          moduleId="creative-studio"
          src="/modules/creative-studio/index.html"
          title="OmniForge Creative Studio"
          theme={theme}
          onToast={onToast}
        />
      ) : activeTab === 'viewer-3d' ? (
        <IframeSandboxHost
          moduleId="viewer-3d"
          src="/modules/viewer-3d/index.html"
          title="OmniForge 3D STL/OBJ Viewer"
          theme={theme}
          onToast={onToast}
        />
      ) : packStatus?.installed ? (
        <IframeSandboxHost
          moduleId="omni-tools"
          src={packStatus.protocolUrl}
          title="iib0011/omni-tools"
          theme={theme}
          onToast={onToast}
        />
      ) : (
        <div className="of-card space-y-4 p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--of-success)' }} />
            <div>
              <h3 className="font-bold">Git Submodule `iib0011/omni-tools` (MIT) Terpasang</h3>
              <p className="mt-1 text-sm" style={{ color: 'var(--of-muted)' }}>
                Untuk menjaga instalasi inti tetap cepat dan bebas konflik dependensi (React 18 vs React 19),
                <code>modules/omni-tools</code> sengaja dipisahkan dari <code>pnpm-workspace.yaml</code> dan
                dibangun sebagai <b>On-Demand Static Asset Pack</b> yang disajikan via <code>omniforge-pack://</code>.
              </p>
            </div>
          </div>

          <div className="of-elevated space-y-2 rounded-lg p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Terminal className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
              Bangun & Aktifkan Pack `omni-tools`:
            </div>
            <pre className="overflow-x-auto rounded bg-black/30 p-3 font-mono">
              pnpm run build:module:omni-tools
            </pre>
            <div style={{ color: 'var(--of-muted)' }}>
              Protokol target: <code>{packStatus?.protocolUrl ?? 'omniforge-pack://localhost/omni-tools/index.html'}</code>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
