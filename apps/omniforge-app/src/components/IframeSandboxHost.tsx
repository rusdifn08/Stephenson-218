import { Component, useEffect, useRef, type ReactNode } from 'react';
import { createHostBridgeRouter, type ModuleCapability } from '@omniforge/bridge';
import { getThemeTokens, type ThemeMode } from '@omniforge/design-tokens';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class SandboxErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="of-card p-6 text-sm" style={{ color: 'var(--of-danger)' }}>
          Micro-app tab crashed safely (isolated): {this.state.message}
        </div>
      );
    }
    return this.props.children;
  }
}

interface IframeSandboxHostProps {
  moduleId: string;
  src: string;
  title: string;
  theme: ThemeMode;
  allowedCapabilities?: ModuleCapability[];
  onToast: (level: string, message: string) => void;
}

export function IframeSandboxHost({
  moduleId,
  src,
  title,
  theme,
  allowedCapabilities = ['theme', 'notify', 'clipboard'],
  onToast,
}: IframeSandboxHostProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const routerRef = useRef<ReturnType<typeof createHostBridgeRouter> | null>(null);

  useEffect(() => {
    const router = createHostBridgeRouter({
      moduleId,
      allowedCapabilities,
      getIframeWindow: () => iframeRef.current?.contentWindow ?? null,
      onAction: async (req) => {
        if (req.namespace === 'theme' && req.action === 'getTokens') {
          return { theme, tokens: getThemeTokens(theme) };
        }
        if (req.namespace === 'notify' && req.action === 'toast') {
          const payload = (req.payload ?? {}) as { level?: string; message?: string };
          onToast(payload.level ?? 'info', payload.message ?? '');
          return { ok: true };
        }
        if (req.namespace === 'clipboard' && req.action === 'writeText') {
          const payload = (req.payload ?? {}) as { text?: string };
          if (payload.text && navigator.clipboard) {
            await navigator.clipboard.writeText(payload.text);
          }
          return { ok: true };
        }
        return { ok: false };
      },
    });
    routerRef.current = router;
    return () => {
      router.dispose();
      routerRef.current = null;
    };
  }, [moduleId, theme, onToast]);

  useEffect(() => {
    routerRef.current?.emitEvent({
      topic: 'theme:changed',
      payload: { theme, tokens: getThemeTokens(theme) },
    });
  }, [theme]);

  return (
    <SandboxErrorBoundary>
      <div className="of-card overflow-hidden" style={{ height: '560px' }}>
        <iframe
          ref={iframeRef}
          src={src}
          title={title}
          sandbox="allow-scripts allow-forms allow-downloads"
          className="h-full w-full border-0"
        />
      </div>
    </SandboxErrorBoundary>
  );
}
