import type { BridgeEvent, BridgeRequest, BridgeResponse, ModuleCapability } from './types';

export interface HostBridgeRouterOptions {
  moduleId: string;
  allowedCapabilities: ModuleCapability[];
  getIframeWindow: () => Window | null;
  onAction: (req: BridgeRequest) => Promise<unknown> | unknown;
}

/**
 * Host-side double-hop router that validates message source and module capabilities
 * before forwarding requests to the shell or Rust backend.
 */
export function createHostBridgeRouter(options: HostBridgeRouterOptions) {
  const allowed = new Set(options.allowedCapabilities);

  const sendResponse = (win: Window, res: BridgeResponse) => {
    win.postMessage(res, '*');
  };

  const emitEvent = (event: Omit<BridgeEvent, 'v'>) => {
    const win = options.getIframeWindow();
    if (!win) return;
    const msg: BridgeEvent = { v: 1, ...event };
    win.postMessage(msg, '*');
  };

  const handleMessage = async (event: MessageEvent) => {
    const iframeWin = options.getIframeWindow();
    if (!iframeWin || event.source !== iframeWin) return;

    const req = event.data as BridgeRequest | undefined;
    if (!req || typeof req !== 'object' || req.v !== 1 || !req.id || !req.namespace) return;

    if (!allowed.has(req.namespace)) {
      sendResponse(iframeWin, {
        v: 1,
        id: req.id,
        ok: false,
        error: {
          code: 'PERMISSION_DENIED',
          message: `Module '${options.moduleId}' is not allowed to access namespace '${req.namespace}'`,
          recoverable: false,
        },
      });
      return;
    }

    try {
      const data = await options.onAction(req);
      sendResponse(iframeWin, { v: 1, id: req.id, ok: true, data });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      sendResponse(iframeWin, {
        v: 1,
        id: req.id,
        ok: false,
        error: {
          code: 'BRIDGE_ERROR',
          message,
          recoverable: true,
        },
      });
    }
  };

  window.addEventListener('message', handleMessage);

  return {
    emitEvent,
    dispose: () => {
      window.removeEventListener('message', handleMessage);
    },
  };
}
