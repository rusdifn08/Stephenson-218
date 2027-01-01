import { Channel, invoke } from '@tauri-apps/api/core';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export interface ShellCapabilities {
  os: string;
  arch: string;
  isMobile: boolean;
  version: string;
  license: string;
  packsDir: string;
  desktopLauncherSupported: boolean;
}

export interface JobEvent {
  event: 'started' | 'progress' | 'completed' | 'failed' | 'cancelled';
  data: {
    jobId?: string;
    total?: number;
    completed?: number;
    currentItem?: string;
    percent?: number;
    message?: string;
  };
}

export interface PngCompressResult {
  inputPath: string;
  outputPath: string;
  originalBytes: number;
  optimizedBytes: number;
  savedBytes: number;
  savedPercent: number;
}

export interface PdfInfo {
  path: string;
  fileSizeBytes: number;
  pageCount: number;
  pdfVersion: string;
}

export interface ProbeInfo {
  url: string;
  fileName: string;
  contentLength: number | null;
  acceptRanges: boolean;
  contentType: string | null;
}

export interface DownloadProgress {
  jobId: string;
  downloadedBytes: number;
  totalBytes: number | null;
  speedBps: number;
  percent: number;
  activeConnections: number;
  stage: string;
}

export interface DownloadResult {
  url: string;
  outputPath: string;
  totalBytes: number;
  sha256: string;
  elapsedMs: number;
  usedMultistream: boolean;
}

export interface DuplicateGroup {
  sha256: string;
  sizeBytes: number;
  files: string[];
}

export interface DuplicateScanReport {
  scannedFiles: number;
  totalGroups: number;
  duplicateFiles: number;
  reclaimableBytes: number;
  groups: DuplicateGroup[];
}

export interface RenameRule {
  find: string;
  replace: string;
  prefix: string;
  suffix: string;
  addNumbering: boolean;
  startNumber: number;
}

export interface RenamePlanItem {
  originalPath: string;
  newPath: string;
  originalName: string;
  newName: string;
  changed: boolean;
  conflict: string | null;
}

export interface SidecarView {
  id: string;
  name: string;
  kind: string;
  license: string;
  platforms: string[];
  version: string;
  description: string;
  notes: string;
  installed: boolean;
  installDir: string | null;
}

export interface LauncherAppItem {
  id: string;
  name: string;
  pillar: string;
  license: string;
  description: string;
  version: string;
  portableStrategy: string;
  fileAssociations: string[];
  homepage: string;
  status: { state: 'notInstalled' | 'installed' | 'externalRegistered'; version?: string; executablePath?: string };
}

export interface LauncherCatalogResponse {
  desktopOnly: boolean;
  appsRoot: string;
  apps: LauncherAppItem[];
}

export interface ModulePackStatus {
  packId: string;
  installed: boolean;
  packPath: string | null;
  submodulePresent: boolean;
  protocolUrl: string;
}

export async function getShellCapabilities(): Promise<ShellCapabilities> {
  if (!isTauriRuntime()) {
    return {
      os: 'browser-preview',
      arch: 'web',
      isMobile: window.innerWidth < 768,
      version: '0.1.0',
      license: 'MIT OR Apache-2.0',
      packsDir: 'packs/',
      desktopLauncherSupported: window.innerWidth >= 768,
    };
  }
  return invoke<ShellCapabilities>('shell_get_capabilities');
}

export async function compressPngBatch(
  inputs: string[],
  level: number,
  outputDir: string | null,
  onEvent: (evt: JobEvent) => void,
): Promise<PngCompressResult[]> {
  const channel = new Channel<JobEvent>();
  channel.onmessage = onEvent;
  return invoke<PngCompressResult[]>('image_compress_png', {
    inputs,
    level,
    outputDir,
    onEvent: channel,
  });
}

export async function inspectPdf(path: string): Promise<PdfInfo> {
  return invoke<PdfInfo>('pdf_info', { path });
}

export async function mergePdfs(inputs: string[], output: string): Promise<PdfInfo> {
  return invoke<PdfInfo>('pdf_merge', { inputs, output });
}

export async function splitPdf(
  input: string,
  startPage: number,
  endPage: number,
  output: string,
): Promise<PdfInfo> {
  return invoke<PdfInfo>('pdf_split', { input, startPage, endPage, output });
}

export async function probeDownloadUrl(url: string): Promise<ProbeInfo> {
  return invoke<ProbeInfo>('download_probe', { url });
}

export async function startDownload(
  jobId: string,
  url: string,
  outputPath: string,
  connections: number,
  onEvent: (p: DownloadProgress) => void,
): Promise<DownloadResult> {
  const channel = new Channel<DownloadProgress>();
  channel.onmessage = onEvent;
  return invoke<DownloadResult>('download_start', {
    jobId,
    url,
    outputPath,
    connections,
    onEvent: channel,
  });
}

export async function cancelDownload(jobId: string): Promise<boolean> {
  return invoke<boolean>('download_cancel', { jobId });
}

export async function findDuplicateFiles(
  rootDir: string,
  minSizeBytes: number,
): Promise<DuplicateScanReport> {
  return invoke<DuplicateScanReport>('sys_find_duplicates', { rootDir, minSizeBytes });
}

export async function previewBulkRename(
  paths: string[],
  rule: RenameRule,
): Promise<RenamePlanItem[]> {
  return invoke<RenamePlanItem[]>('sys_preview_bulk_rename', { paths, rule });
}

export async function applyBulkRename(items: RenamePlanItem[]): Promise<number> {
  return invoke<number>('sys_apply_bulk_rename', { items });
}

export async function listSidecars(): Promise<SidecarView[]> {
  if (!isTauriRuntime()) return [];
  return invoke<SidecarView[]>('sidecar_list');
}

export async function installSidecarOffline(id: string, sourcePath: string): Promise<string> {
  return invoke<string>('sidecar_install_offline', { id, sourcePath });
}

export async function listLauncherCatalog(): Promise<LauncherCatalogResponse> {
  if (!isTauriRuntime()) {
    return {
      desktopOnly: false,
      appsRoot: '%LOCALAPPDATA%\\OmniForge\\apps',
      apps: [],
    };
  }
  return invoke<LauncherCatalogResponse>('launcher_list_catalog');
}

export async function registerExistingLauncherApp(
  appId: string,
  executablePath: string,
): Promise<unknown> {
  return invoke('launcher_register_existing', { appId, executablePath });
}

export async function unregisterLauncherApp(appId: string): Promise<void> {
  return invoke<void>('launcher_unregister', { appId });
}

export async function launchLauncherApp(appId: string, fileArgs: string[] = []): Promise<number> {
  return invoke<number>('launcher_launch', { appId, fileArgs });
}

export async function getModulePackStatus(packId: string): Promise<ModulePackStatus> {
  if (!isTauriRuntime()) {
    return {
      packId,
      installed: false,
      packPath: null,
      submodulePresent: true,
      protocolUrl: `omniforge-pack://localhost/${packId}/index.html`,
    };
  }
  return invoke<ModulePackStatus>('module_pack_status', { packId });
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(Math.abs(bytes)) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}
