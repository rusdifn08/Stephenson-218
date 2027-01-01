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
  executablePath: string | null;
  fromSystemPath: boolean;
  detectedVersion: string | null;
}

export type TargetImageFormat = 'png' | 'jpeg' | 'webp' | 'bmp' | 'ico';

export interface ImageConvertOptions {
  format: TargetImageFormat;
  maxWidth: number | null;
  maxHeight: number | null;
  jpegQuality: number;
}

export interface ImageConvertResult {
  inputPath: string;
  outputPath: string;
  width: number;
  height: number;
  originalBytes: number;
  outputBytes: number;
  format: TargetImageFormat;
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

export type ScanFilter = 'original' | 'grayscale' | 'blackAndWhite' | 'magicColor' | 'highContrast';

export interface CornerPoints {
  topLeft: [number, number];
  topRight: [number, number];
  bottomRight: [number, number];
  bottomLeft: [number, number];
}

export interface ScanPageResult {
  inputPath: string;
  outputPath: string;
  width: number;
  height: number;
  outputBytes: number;
  filter: ScanFilter;
  cropped: boolean;
}

export interface PeerInfo {
  fingerprint: string;
  alias: string;
  deviceModel: string;
  deviceType: string;
  ip: string;
  port: number;
}

export interface ReceivedFileRecord {
  fileName: string;
  savedPath: string;
  sizeBytes: number;
  sha256: string;
  receivedAtMs: number;
}

export interface ReceiverStatus {
  running: boolean;
  alias: string;
  port: number;
  localIp: string;
  saveDir: string;
  receivedFiles: ReceivedFileRecord[];
}

export interface TransferResult {
  peer: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  verified: boolean;
}

export interface FileSearchHit {
  path: string;
  name: string;
  sizeBytes: number;
}

export interface TextSearchHit {
  path: string;
  lineNumber: number;
  lineText: string;
}

export interface NoteSummary {
  slug: string;
  title: string;
  updatedAtMs: number;
  sizeBytes: number;
}

export interface MarkdownRenderResult {
  html: string;
  wordCount: number;
  headingCount: number;
  taskTotal: number;
  taskDone: number;
}

export interface VaultResult {
  inputPath: string;
  outputPath: string;
  inputBytes: number;
  outputBytes: number;
}

export interface HashVerifyResult {
  path: string;
  sizeBytes: number;
  sha256: string;
  matches: boolean | null;
}

export interface PasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  digits: boolean;
  symbols: boolean;
}

export async function getShellCapabilities(): Promise<ShellCapabilities> {
  if (!isTauriRuntime()) {
    return {
      os: 'browser-preview',
      arch: 'web',
      isMobile: window.innerWidth < 768,
      version: '0.3.0',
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

export async function detectScanBounds(inputPath: string): Promise<CornerPoints> {
  return invoke<CornerPoints>('scanner_detect_bounds', { inputPath });
}

export async function processScanPage(
  inputPath: string,
  outputPath: string,
  corners: CornerPoints | null,
  filter: ScanFilter,
): Promise<ScanPageResult> {
  return invoke<ScanPageResult>('scanner_process_page', {
    inputPath,
    outputPath,
    corners,
    filter,
  });
}

export async function exportScansToPdf(imagePaths: string[], outputPdf: string): Promise<PdfInfo> {
  return invoke<PdfInfo>('scanner_export_pdf', { imagePaths, outputPdf });
}

export async function getLocalSendStatus(): Promise<ReceiverStatus> {
  if (!isTauriRuntime()) {
    return {
      running: false,
      alias: 'OmniForge-Browser',
      port: 53317,
      localIp: '127.0.0.1',
      saveDir: '',
      receivedFiles: [],
    };
  }
  return invoke<ReceiverStatus>('localsend_get_status');
}

export async function startLocalSendReceiver(
  alias: string,
  saveDir: string,
  port: number,
): Promise<ReceiverStatus> {
  return invoke<ReceiverStatus>('localsend_start_receiver', { alias, saveDir, port });
}

export async function stopLocalSendReceiver(): Promise<void> {
  return invoke<void>('localsend_stop_receiver');
}

export async function discoverLocalSendPeers(timeoutMs = 1500): Promise<PeerInfo[]> {
  return invoke<PeerInfo[]>('localsend_discover', { timeoutMs });
}

export async function sendLocalSendFile(
  ip: string,
  port: number,
  filePath: string,
): Promise<TransferResult> {
  return invoke<TransferResult>('localsend_send_file', { ip, port, filePath });
}

export async function searchFilesFast(
  rootDir: string,
  query: string,
  maxResults = 100,
): Promise<FileSearchHit[]> {
  return invoke<FileSearchHit[]>('sys_search_files', { rootDir, query, maxResults });
}

export async function searchTextRipgrep(
  rootDir: string,
  pattern: string,
  caseInsensitive: boolean,
  maxMatches = 100,
): Promise<TextSearchHit[]> {
  return invoke<TextSearchHit[]>('sys_search_text', {
    rootDir,
    pattern,
    caseInsensitive,
    maxMatches,
  });
}

export async function listMarkdownNotes(): Promise<NoteSummary[]> {
  if (!isTauriRuntime()) return [];
  return invoke<NoteSummary[]>('notes_list');
}

export async function readMarkdownNote(slug: string): Promise<string> {
  return invoke<string>('notes_read', { slug });
}

export async function saveMarkdownNote(slug: string, content: string): Promise<NoteSummary> {
  return invoke<NoteSummary>('notes_save', { slug, content });
}

export async function deleteMarkdownNote(slug: string): Promise<void> {
  return invoke<void>('notes_delete', { slug });
}

export async function renderMarkdownPreview(markdown: string): Promise<MarkdownRenderResult> {
  if (!isTauriRuntime()) {
    return {
      html: `<pre>${markdown.replace(/</g, '&lt;')}</pre>`,
      wordCount: markdown.split(/\s+/).filter(Boolean).length,
      headingCount: 0,
      taskTotal: 0,
      taskDone: 0,
    };
  }
  return invoke<MarkdownRenderResult>('notes_render', { markdown });
}

export async function exportMarkdownHtml(
  title: string,
  markdown: string,
  outputPath: string,
): Promise<number> {
  return invoke<number>('notes_export_html', { title, markdown, outputPath });
}

export async function installLauncherOfflineZip(
  appId: string,
  zipPath: string,
): Promise<unknown> {
  return invoke('launcher_install_offline_zip', { appId, zipPath });
}

export async function convertImageBatch(
  inputs: string[],
  options: ImageConvertOptions,
  outputDir: string | null = null,
): Promise<ImageConvertResult[]> {
  return invoke<ImageConvertResult[]>('image_convert_batch', {
    inputs,
    options,
    outputDir,
  });
}

export async function rotatePdfPages(
  input: string,
  output: string,
  degrees: 90 | 180 | 270,
): Promise<PdfInfo> {
  return invoke<PdfInfo>('pdf_rotate', { input, output, degrees });
}

export async function watermarkPdf(
  input: string,
  output: string,
  text: string,
): Promise<PdfInfo> {
  return invoke<PdfInfo>('pdf_watermark', { input, output, text });
}

export async function runYtDlpSidecar(
  url: string,
  outputDir: string,
  audioOnly: boolean,
  onLog: (line: string) => void,
): Promise<string> {
  const channel = new Channel<string>();
  channel.onmessage = onLog;
  return invoke<string>('sidecar_run_yt_dlp', {
    url,
    outputDir,
    audioOnly,
    onLog: channel,
  });
}

export async function runFfmpegSidecar(
  inputPath: string,
  outputPath: string,
  onLog: (line: string) => void,
): Promise<string> {
  const channel = new Channel<string>();
  channel.onmessage = onLog;
  return invoke<string>('sidecar_run_ffmpeg', {
    inputPath,
    outputPath,
    onLog: channel,
  });
}

export async function encryptVaultFile(
  inputPath: string,
  outputPath: string,
  passphrase: string,
): Promise<VaultResult> {
  return invoke<VaultResult>('crypto_encrypt_file', { inputPath, outputPath, passphrase });
}

export async function decryptVaultFile(
  inputPath: string,
  outputPath: string,
  passphrase: string,
): Promise<VaultResult> {
  return invoke<VaultResult>('crypto_decrypt_file', { inputPath, outputPath, passphrase });
}

export async function hashAndVerifyFile(
  path: string,
  expectedSha256: string | null,
): Promise<HashVerifyResult> {
  return invoke<HashVerifyResult>('crypto_hash_file', { path, expectedSha256 });
}

export async function generateSecurePassword(options: PasswordOptions): Promise<string> {
  return invoke<string>('crypto_generate_password', { options });
}

export async function generateQrSvg(content: string): Promise<string> {
  return invoke<string>('crypto_generate_qr_svg', { content });
}

export async function saveQrSvg(content: string, outputPath: string): Promise<number> {
  return invoke<number>('crypto_save_qr_svg', { content, outputPath });
}

export interface OcrModelsStatus {
  ready: boolean;
  modelsDir: string;
  detectionInstalled: boolean;
  detectionBytes: number;
  recognitionInstalled: boolean;
  recognitionBytes: number;
  totalExpectedMb: number;
}

export interface OcrDownloadEvent {
  modelName: string;
  step: number;
  totalSteps: number;
  percent: number;
  downloadedBytes: number;
  totalBytes: number | null;
}

export interface OcrResult {
  inputPath: string;
  text: string;
  lineCount: number;
  wordCount: number;
  elapsedMs: number;
}

export async function getOcrModelsStatus(): Promise<OcrModelsStatus> {
  if (!isTauriRuntime()) {
    return {
      ready: false,
      modelsDir: '%LOCALAPPDATA%\\OmniForge\\models\\ocrs',
      detectionInstalled: false,
      detectionBytes: 0,
      recognitionInstalled: false,
      recognitionBytes: 0,
      totalExpectedMb: 11.6,
    };
  }
  return invoke<OcrModelsStatus>('scanner_ocr_status');
}

export async function downloadOcrModels(
  onProgress: (p: OcrDownloadEvent) => void,
): Promise<OcrModelsStatus> {
  const channel = new Channel<OcrDownloadEvent>();
  channel.onmessage = onProgress;
  return invoke<OcrModelsStatus>('scanner_ocr_download_models', { onProgress: channel });
}

export interface DiskBucket {
  label: string;
  bytes: number;
  fileCount: number;
  percent: number;
}

export interface LargeFileEntry {
  path: string;
  name: string;
  bytes: number;
}

export interface DiskUsageReport {
  rootDir: string;
  totalBytes: number;
  totalFiles: number;
  totalDirs: number;
  emptyFiles: number;
  topFolders: DiskBucket[];
  topExtensions: DiskBucket[];
  largestFiles: LargeFileEntry[];
}

export interface ArchiveEntryInfo {
  name: string;
  isDir: boolean;
  uncompressedBytes: number;
  compressedBytes: number;
}

export interface ArchiveSummary {
  outputPath: string;
  entryCount: number;
  originalBytes: number;
  archiveBytes: number;
  savedPercent: number;
}

export async function analyzeDiskUsage(rootDir: string, topN = 15): Promise<DiskUsageReport> {
  return invoke<DiskUsageReport>('sys_analyze_disk_usage', { rootDir, topN });
}

export async function inspectZipArchive(zipPath: string): Promise<ArchiveEntryInfo[]> {
  return invoke<ArchiveEntryInfo[]>('sys_zip_inspect', { zipPath });
}

export async function createZipArchive(
  inputs: string[],
  outputZip: string,
): Promise<ArchiveSummary> {
  return invoke<ArchiveSummary>('sys_zip_create', { inputs, outputZip });
}

export async function extractZipArchive(zipPath: string, destDir: string): Promise<number> {
  return invoke<number>('sys_zip_extract', { zipPath, destDir });
}

export async function extractOcrText(imagePath: string): Promise<OcrResult> {
  return invoke<OcrResult>('scanner_ocr_extract', { imagePath });
}
