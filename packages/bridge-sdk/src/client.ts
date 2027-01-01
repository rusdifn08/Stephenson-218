import type { BridgeEvent, BridgeNamespace, BridgeRequest, BridgeResponse } from './types';

type PendingResolver = {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
};

export function createBridgeClient(targetOrigin = '*') {
  const pending = new Map<string, PendingResolver>();
  const listeners = new Map<BridgeEvent['topic'], Set<(payload: unknown) => void>>();

  const onMessage = (event: MessageEvent) => {
    const msg = event.data as BridgeResponse | BridgeEvent | undefined;
    if (!msg || typeof msg !== 'object' || msg.v !== 1) return;

    if ('topic' in msg) {
      const set = listeners.get(msg.topic);
      if (set) {
        for (const cb of set) cb(msg.payload);
      }
      return;
    }

    if ('id' in msg && pending.has(msg.id)) {
      const entry = pending.get(msg.id)!;
      pending.delete(msg.id);
      if (msg.ok) {
        entry.resolve(msg.data);
      } else {
        entry.reject(new Error(msg.error?.message ?? 'Bridge request failed'));
      }
    }
  };

  window.addEventListener('message', onMessage);

  function call<T = unknown, P = unknown>(
    namespace: BridgeNamespace,
    action: string,
    payload?: P,
  ): Promise<T> {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const req: BridgeRequest<P> = { v: 1, id, namespace, action, payload };
    return new Promise<T>((resolve, reject) => {
      pending.set(id, {
        resolve: (v) => resolve(v as T),
        reject,
      });
      window.parent.postMessage(req, targetOrigin);
    });
  }

  return {
    theme: {
      getTokens: () => call('theme', 'getTokens'),
      onChange: (cb: (payload: unknown) => void) => {
        const topic = 'theme:changed' as const;
        if (!listeners.has(topic)) listeners.set(topic, new Set());
        listeners.get(topic)!.add(cb);
        return () => listeners.get(topic)?.delete(cb);
      },
    },
    notify: {
      toast: (level: 'info' | 'success' | 'warning' | 'error', message: string) =>
        call('notify', 'toast', { level, message }),
    },
    clipboard: {
      writeText: (text: string) => call('clipboard', 'writeText', { text }),
    },
    handoff: {
      sendToTool: (targetToolId: string) => call('handoff', 'sendToTool', { targetToolId }),
    },
    destroy: () => {
      window.removeEventListener('message', onMessage);
      pending.clear();
      listeners.clear();
    },
  };
}
