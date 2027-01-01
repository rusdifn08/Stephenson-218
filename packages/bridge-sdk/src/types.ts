export type BridgeNamespace =
  | 'theme'
  | 'files'
  | 'jobs'
  | 'handoff'
  | 'clipboard'
  | 'notify';

export type ModuleCapability = BridgeNamespace;

export interface BridgeRequest<T = unknown> {
  v: 1;
  id: string;
  namespace: BridgeNamespace;
  action: string;
  payload?: T;
}

export interface BridgeResponse<T = unknown> {
  v: 1;
  id: string;
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    recoverable: boolean;
  };
}

export interface BridgeEvent<T = unknown> {
  v: 1;
  topic: 'theme:changed' | 'job:progress' | 'job:done' | 'job:error' | 'handoff:incoming';
  payload: T;
}

export interface OpaqueFileHandle {
  handleId: string;
  name: string;
  mime: string;
  sizeBytes: number;
  readonly: boolean;
}
