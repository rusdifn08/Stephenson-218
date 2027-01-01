import { useEffect, useState } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import {
  CopyCheck,
  FolderSearch,
  FileEdit,
  Check,
  Search,
  HardDrive,
  FolderArchive,
  FileArchive,
  FolderOpen,
} from 'lucide-react';
import {
  analyzeDiskUsage,
  applyBulkRename,
  createZipArchive,
  extractZipArchive,
  findDuplicateFiles,
  formatBytes,
  inspectZipArchive,
  isTauriRuntime,
  previewBulkRename,
  searchFilesFast,
  searchTextRipgrep,
  type ArchiveEntryInfo,
  type ArchiveSummary,
  type DiskUsageReport,
  type DuplicateScanReport,
  type FileSearchHit,
  type RenamePlanItem,
  type RenameRule,
  type TextSearchHit,
} from '../lib/tauri';

interface SystemToolsViewProps {
  onToast: (level: string, message: string) => void;
}

export function SystemToolsView({ onToast }: SystemToolsViewProps) {
  const [tab, setTab] = useState<'search' | 'disk' | 'archive' | 'dups' | 'rename'>('search');

  // Fast Search (ripgrep / fd)
  const [searchMode, setSearchMode] = useState<'files' | 'text'>('text');
  const [searchDir, setSearchDir] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [caseInsensitive, setCaseInsensitive] = useState(true);
  const [searching, setSearching] = useState(false);
  const [fileHits, setFileHits] = useState<FileSearchHit[]>([]);
  const [textHits, setTextHits] = useState<TextSearchHit[]>([]);

  // Disk Usage Analyzer state
  const [analyzingDisk, setAnalyzingDisk] = useState(false);
  const [diskReport, setDiskReport] = useState<DiskUsageReport | null>(null);

  // Archive (ZIP) Manager state
  const [zipInputs, setZipInputs] = useState<string[]>([]);
  const [creatingZip, setCreatingZip] = useState(false);
  const [zipSummary, setZipSummary] = useState<ArchiveSummary | null>(null);
  const [inspectZipPath, setInspectZipPath] = useState('');
  const [zipEntries, setZipEntries] = useState<ArchiveEntryInfo[]>([]);
  const [extractingZip, setExtractingZip] = useState(false);

  // Duplicate Finder state
  const [minSize, setMinSize] = useState(1);
  const [scanning, setScanning] = useState(false);
  const [report, setReport] = useState<DuplicateScanReport | null>(null);

  // Bulk Renamer state
  const [paths, setPaths] = useState<string[]>([]);
  const [rule, setRule] = useState<RenameRule>({
    find: '',
    replace: '',
    prefix: '',
    suffix: '',
    addNumbering: false,
    startNumber: 1,
  });
  const [plan, setPlan] = useState<RenamePlanItem[]>([]);

  useEffect(() => {
    if (!isTauriRuntime() || paths.length === 0) {
      setPlan([]);
      return;
    }
    previewBulkRename(paths, rule)
      .then(setPlan)
      .catch((e) => onToast('error', String(e)));
  }, [paths, rule, onToast]);

  const ensureTauri = () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk memindai/mencari file lokal.');
      return false;
    }
    return true;
  };

  const handlePickSearchDir = async () => {
    if (!ensureTauri()) return;
    const dir = await open({ directory: true, title: 'Pilih folder pencarian' });
    if (!dir || Array.isArray(dir)) return;
    setSearchDir(dir);
  };

  const handleRunSearch = async () => {
    if (!ensureTauri() || !searchDir) {
      if (isTauriRuntime() && !searchDir) onToast('warning', 'Pilih folder pencarian terlebih dahulu.');
      return;
    }
    setSearching(true);
    setFileHits([]);
    setTextHits([]);
    try {
      if (searchMode === 'files') {
        const res = await searchFilesFast(searchDir, searchQuery, 100);
        setFileHits(res);
        onToast('success', `Ditemukan ${res.length} file.`);
      } else {
        const res = await searchTextRipgrep(searchDir, searchQuery, caseInsensitive, 100);
        setTextHits(res);
        onToast('success', `Ditemukan ${res.length} kecocokan teks.`);
      }
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setSearching(false);
    }
  };

  const handleAnalyzeDisk = async () => {
    if (!ensureTauri()) return;
    const dir = await open({ directory: true, title: 'Pilih folder untuk analisis ruang disk' });
    if (!dir || Array.isArray(dir)) return;
    setAnalyzingDisk(true);
    setDiskReport(null);
    try {
      const res = await analyzeDiskUsage(dir, 15);
      setDiskReport(res);
      onToast('success', `Analisis selesai: ${res.totalFiles} file (${formatBytes(res.totalBytes)}).`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setAnalyzingDisk(false);
    }
  };

  const handlePickZipFiles = async () => {
    if (!ensureTauri()) return;
    const selected = await open({ multiple: true, title: 'Pilih file untuk diarsipkan' });
    if (!selected) return;
    const arr = Array.isArray(selected) ? selected : [selected];
    setZipInputs((prev) => Array.from(new Set([...prev, ...arr])));
    setZipSummary(null);
  };

  const handlePickZipFolder = async () => {
    if (!ensureTauri()) return;
    const dir = await open({ directory: true, title: 'Pilih folder untuk diarsipkan' });
    if (!dir || Array.isArray(dir)) return;
    setZipInputs((prev) => Array.from(new Set([...prev, dir])));
    setZipSummary(null);
  };

  const handleCreateZip = async () => {
    if (!ensureTauri() || zipInputs.length === 0) return;
    const out = await save({
      defaultPath: 'omniforge-archive.zip',
      filters: [{ name: 'ZIP Archive', extensions: ['zip'] }],
    });
    if (!out) return;
    setCreatingZip(true);
    try {
      const summary = await createZipArchive(zipInputs, out);
      setZipSummary(summary);
      onToast('success', `ZIP berhasil dibuat (${summary.entryCount} entri, hemat ${summary.savedPercent.toFixed(1)}%).`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setCreatingZip(false);
    }
  };

  const handleInspectZip = async () => {
    if (!ensureTauri()) return;
    const file = await open({
      multiple: false,
      filters: [{ name: 'ZIP Archive', extensions: ['zip'] }],
    });
    if (!file || Array.isArray(file)) return;
    try {
      const entries = await inspectZipArchive(file);
      setInspectZipPath(file);
      setZipEntries(entries);
      onToast('success', `Arsip berisi ${entries.length} entri.`);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleExtractZip = async () => {
    if (!ensureTauri() || !inspectZipPath) return;
    const dest = await open({ directory: true, title: 'Pilih folder tujuan ekstrak aman' });
    if (!dest || Array.isArray(dest)) return;
    setExtractingZip(true);
    try {
      const count = await extractZipArchive(inspectZipPath, dest);
      onToast('success', `Berhasil mengekstrak ${count} file secara aman (anti Zip-Slip).`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setExtractingZip(false);
    }
  };

  const handleScanDuplicates = async () => {
    if (!ensureTauri()) return;
    const dir = await open({ directory: true });
    if (!dir || Array.isArray(dir)) return;
    setScanning(true);
    setReport(null);
    try {
      const res = await findDuplicateFiles(dir, Math.max(0, minSize));
      setReport(res);
      onToast('success', `Ditemukan ${res.totalGroups} grup duplikat dari ${res.scannedFiles} file.`);
    } catch (err) {
      onToast('error', String(err));
    } finally {
      setScanning(false);
    }
  };

  const handlePickRenameFiles = async () => {
    if (!ensureTauri()) return;
    const selected = await open({ multiple: true });
    if (!selected) return;
    setPaths(Array.isArray(selected) ? selected : [selected]);
  };

  const handleApplyRename = async () => {
    if (!ensureTauri() || plan.length === 0) return;
    try {
      const count = await applyBulkRename(plan);
      onToast('success', `Berhasil mengubah nama ${count} file.`);
      setPaths([]);
      setPlan([]);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const hasConflict = plan.some((p) => p.conflict !== null);

  return (
    <div className="space-y-5">
      <div className="of-card flex flex-wrap items-center justify-between gap-3 p-6">
        <div>
          <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
            TIER 1 • NATIVE RUST (`crates/omni-sys` + `ripgrep` / `fd` / `zip` / Rayon)
          </div>
          <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
            <CopyCheck className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
            Utilitas Sistem & File
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('search')}
            className={`${tab === 'search' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            Fast Search (rg/fd)
          </button>
          <button
            onClick={() => setTab('disk')}
            className={`${tab === 'disk' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            Disk Analyzer
          </button>
          <button
            onClick={() => setTab('archive')}
            className={`${tab === 'archive' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            Archive (ZIP)
          </button>
          <button
            onClick={() => setTab('dups')}
            className={`${tab === 'dups' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            Duplicate Finder
          </button>
          <button
            onClick={() => setTab('rename')}
            className={`${tab === 'rename' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-lg px-3 py-1.5 text-xs font-semibold`}
          >
            Bulk Renamer
          </button>
        </div>
      </div>

      {tab === 'search' && (
        <div className="space-y-4">
          <div className="of-card space-y-4 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setSearchMode('text')}
                className={`${searchMode === 'text' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-full px-3 py-1 text-xs font-semibold`}
              >
                Cari Isi Teks / Regex (`ripgrep`)
              </button>
              <button
                onClick={() => setSearchMode('files')}
                className={`${searchMode === 'files' ? 'of-btn-primary' : 'of-btn-secondary'} rounded-full px-3 py-1 text-xs font-semibold`}
              >
                Cari Nama File (`fd`)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button onClick={handlePickSearchDir} className="of-btn-secondary rounded-lg px-3 py-2 font-semibold">
                Pilih Folder
              </button>
              <span className="truncate font-mono" style={{ color: 'var(--of-muted)' }}>
                {searchDir || '(belum dipilih)'}
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRunSearch()}
                placeholder={searchMode === 'files' ? 'Contoh: .pdf atau laporan' : 'Contoh: OmniForge atau fn\\s+\\w+'}
                className="of-elevated flex-1 rounded-lg px-3 py-2 font-mono text-xs outline-none"
              />
              <button
                disabled={searching}
                onClick={handleRunSearch}
                className="of-btn-primary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Search className="h-4 w-4" /> {searching ? 'Mencari...' : 'Cari'}
              </button>
            </div>

            {searchMode === 'text' && (
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={caseInsensitive}
                  onChange={(e) => setCaseInsensitive(e.target.checked)}
                />
                Case-insensitive (otomatis melewati file biner & patuh <code>.gitignore</code>)
              </label>
            )}
          </div>

          {fileHits.length > 0 && (
            <div className="of-card space-y-1.5 p-4 text-xs">
              {fileHits.map((h) => (
                <div key={h.path} className="of-elevated flex items-center justify-between gap-2 rounded px-3 py-2">
                  <span className="truncate font-mono">{h.path}</span>
                  <span className="shrink-0" style={{ color: 'var(--of-muted)' }}>{formatBytes(h.sizeBytes)}</span>
                </div>
              ))}
            </div>
          )}

          {textHits.length > 0 && (
            <div className="of-card space-y-2 p-4 text-xs">
              {textHits.map((h, i) => (
                <div key={`${h.path}:${h.lineNumber}:${i}`} className="of-elevated space-y-0.5 rounded px-3 py-2">
                  <div className="truncate font-mono font-semibold" style={{ color: 'var(--of-accent)' }}>
                    {h.path}:{h.lineNumber}
                  </div>
                  <div className="truncate font-mono">{h.lineText}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'disk' && (
        <div className="space-y-4">
          <div className="of-card flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <h3 className="flex items-center gap-2 font-bold">
                <HardDrive className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
                Disk Usage Analyzer (Peta Ruang Penyimpanan Lokal)
              </h3>
              <p className="mt-1 text-xs" style={{ color: 'var(--of-muted)' }}>
                Analisis cepat subfolder terbesar, distribusi ekstensi file, file kosong, dan daftar file paling besar.
              </p>
            </div>
            <button
              disabled={analyzingDisk}
              onClick={handleAnalyzeDisk}
              className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              <FolderSearch className="h-4 w-4" />
              {analyzingDisk ? 'Menganalisis...' : 'Pilih Folder & Analisis'}
            </button>
          </div>

          {diskReport && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="of-card p-4 text-xs">
                  <div style={{ color: 'var(--of-muted)' }}>Total Ukuran</div>
                  <div className="mt-1 text-xl font-bold" style={{ color: 'var(--of-accent)' }}>
                    {formatBytes(diskReport.totalBytes)}
                  </div>
                </div>
                <div className="of-card p-4 text-xs">
                  <div style={{ color: 'var(--of-muted)' }}>Total File</div>
                  <div className="mt-1 text-xl font-bold">{diskReport.totalFiles.toLocaleString()}</div>
                </div>
                <div className="of-card p-4 text-xs">
                  <div style={{ color: 'var(--of-muted)' }}>Total Folder</div>
                  <div className="mt-1 text-xl font-bold">{diskReport.totalDirs.toLocaleString()}</div>
                </div>
                <div className="of-card p-4 text-xs">
                  <div style={{ color: 'var(--of-muted)' }}>File Kosong (0 B)</div>
                  <div className="mt-1 text-xl font-bold" style={{ color: diskReport.emptyFiles > 0 ? 'var(--of-warning)' : 'var(--of-success)' }}>
                    {diskReport.emptyFiles.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="of-card space-y-2.5 p-5 text-xs">
                  <h4 className="font-bold">Top Subfolder Terbesar</h4>
                  {diskReport.topFolders.map((b) => (
                    <div key={b.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono font-semibold">{b.label}</span>
                        <span className="shrink-0" style={{ color: 'var(--of-muted)' }}>
                          {formatBytes(b.bytes)} ({b.percent.toFixed(1)}% • {b.fileCount} file)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-black/25">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.max(1.5, Math.min(100, b.percent))}%`, background: 'var(--of-accent)' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="of-card space-y-2.5 p-5 text-xs">
                  <h4 className="font-bold">Distribusi Ekstensi File</h4>
                  {diskReport.topExtensions.map((b) => (
                    <div key={b.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono font-semibold">{b.label}</span>
                        <span className="shrink-0" style={{ color: 'var(--of-muted)' }}>
                          {formatBytes(b.bytes)} ({b.percent.toFixed(1)}% • {b.fileCount} file)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-black/25">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.max(1.5, Math.min(100, b.percent))}%`, background: 'var(--of-success)' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="of-card overflow-x-auto p-5 text-xs">
                <h4 className="mb-3 font-bold">File Terbesar</h4>
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--of-border)', color: 'var(--of-muted)' }}>
                      <th className="py-2 pr-3">Nama File</th>
                      <th className="py-2 pr-3">Lokasi</th>
                      <th className="py-2 text-right">Ukuran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diskReport.largestFiles.map((f) => (
                      <tr key={f.path} className="border-b" style={{ borderColor: 'var(--of-border)' }}>
                        <td className="py-2 pr-3 font-semibold">{f.name}</td>
                        <td className="max-w-xs truncate py-2 pr-3 font-mono" style={{ color: 'var(--of-muted)' }}>{f.path}</td>
                        <td className="py-2 text-right font-mono font-bold">{formatBytes(f.bytes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'archive' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Create ZIP */}
          <div className="of-card space-y-4 p-5 text-xs">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <FolderArchive className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
                Buat Arsip ZIP (DEFLATE)
              </h3>
              <p className="mt-1" style={{ color: 'var(--of-muted)' }}>
                Pilih beberapa file atau folder untuk dikompres menjadi satu arsip <code>.zip</code> lokal.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={handlePickZipFiles} className="of-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold">
                <FileArchive className="h-3.5 w-3.5" /> Tambah File
              </button>
              <button onClick={handlePickZipFolder} className="of-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold">
                <FolderOpen className="h-3.5 w-3.5" /> Tambah Folder
              </button>
              {zipInputs.length > 0 && (
                <button
                  onClick={() => {
                    setZipInputs([]);
                    setZipSummary(null);
                  }}
                  className="of-btn-secondary rounded-lg px-3 py-2 font-semibold"
                >
                  Bersihkan ({zipInputs.length})
                </button>
              )}
            </div>

            {zipInputs.length > 0 && (
              <div className="max-h-40 space-y-1 overflow-y-auto font-mono">
                {zipInputs.map((p) => (
                  <div key={p} className="of-elevated truncate rounded px-2.5 py-1.5">{p}</div>
                ))}
              </div>
            )}

            <button
              disabled={creatingZip || zipInputs.length === 0}
              onClick={handleCreateZip}
              className="of-btn-primary w-full rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {creatingZip ? 'Membuat Arsip...' : 'Kompres & Simpan .zip'}
            </button>

            {zipSummary && (
              <div className="of-elevated space-y-1 rounded-lg p-3" style={{ borderLeft: '3px solid var(--of-success)' }}>
                <div className="font-bold" style={{ color: 'var(--of-success)' }}>
                  Arsip Selesai ({zipSummary.entryCount} entri)
                </div>
                <div className="break-all font-mono">{zipSummary.outputPath}</div>
                <div>
                  {formatBytes(zipSummary.originalBytes)} → <b>{formatBytes(zipSummary.archiveBytes)}</b>{' '}
                  (hemat {zipSummary.savedPercent.toFixed(1)}%)
                </div>
              </div>
            )}
          </div>

          {/* Inspect & Safe Extract ZIP */}
          <div className="of-card space-y-4 p-5 text-xs">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <FileArchive className="h-4 w-4" style={{ color: 'var(--of-success)' }} />
                Inspeksi & Ekstrak Aman (Anti Zip-Slip)
              </h3>
              <p className="mt-1" style={{ color: 'var(--of-muted)' }}>
                Menggunakan <code>omni_core::extract_zip_safe</code> untuk menolak path traversal berbahaya (<code>../</code>).
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={handleInspectZip} className="of-btn-secondary rounded-lg px-3 py-2 font-semibold">
                Pilih File .zip
              </button>
              <button
                disabled={!inspectZipPath || extractingZip}
                onClick={handleExtractZip}
                className="of-btn-primary rounded-lg px-3 py-2 font-semibold disabled:opacity-50"
              >
                {extractingZip ? 'Mengekstrak...' : 'Ekstrak Aman ke Folder...'}
              </button>
            </div>

            {inspectZipPath && (
              <div className="truncate font-mono" style={{ color: 'var(--of-muted)' }}>
                {inspectZipPath}
              </div>
            )}

            {zipEntries.length > 0 && (
              <div className="max-h-64 overflow-y-auto rounded-lg border" style={{ borderColor: 'var(--of-border)' }}>
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--of-border)', color: 'var(--of-muted)' }}>
                      <th className="px-2.5 py-1.5">Entri</th>
                      <th className="px-2.5 py-1.5 text-right">Asli</th>
                      <th className="px-2.5 py-1.5 text-right">ZIP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {zipEntries.map((entry) => (
                      <tr key={entry.name} className="border-b" style={{ borderColor: 'var(--of-border)' }}>
                        <td className="max-w-[200px] truncate px-2.5 py-1.5 font-mono">{entry.name}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono">{formatBytes(entry.uncompressedBytes)}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono" style={{ color: 'var(--of-muted)' }}>
                          {formatBytes(entry.compressedBytes)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'dups' && (
        <div className="space-y-4">
          <div className="of-card flex flex-wrap items-center justify-between gap-3 p-5">
            <label className="flex items-center gap-2 text-xs">
              <span style={{ color: 'var(--of-muted)' }}>Ukuran minimum (bytes):</span>
              <input
                type="number"
                min={0}
                value={minSize}
                onChange={(e) => setMinSize(Number(e.target.value))}
                className="of-elevated w-28 rounded px-2 py-1.5"
              />
            </label>
            <button
              disabled={scanning}
              onClick={handleScanDuplicates}
              className="of-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              <FolderSearch className="h-4 w-4" />
              {scanning ? 'Memindai...' : 'Pilih Folder & Pindai'}
            </button>
          </div>

          {report && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="of-card p-4 text-xs"><div style={{ color: 'var(--of-muted)' }}>Dipindai</div><div className="mt-1 text-xl font-bold">{report.scannedFiles}</div></div>
                <div className="of-card p-4 text-xs"><div style={{ color: 'var(--of-muted)' }}>Grup Duplikat</div><div className="mt-1 text-xl font-bold">{report.totalGroups}</div></div>
                <div className="of-card p-4 text-xs"><div style={{ color: 'var(--of-muted)' }}>File Kembar</div><div className="mt-1 text-xl font-bold">{report.duplicateFiles}</div></div>
                <div className="of-card p-4 text-xs"><div style={{ color: 'var(--of-muted)' }}>Bisa Dihemat</div><div className="mt-1 text-xl font-bold" style={{ color: 'var(--of-success)' }}>{formatBytes(report.reclaimableBytes)}</div></div>
              </div>

              {report.groups.map((g) => (
                <div key={g.sha256} className="of-card space-y-2 p-4 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-mono" style={{ color: 'var(--of-muted)' }}>SHA-256: {g.sha256.slice(0, 20)}...</span>
                    <b>{formatBytes(g.sizeBytes)} × {g.files.length}</b>
                  </div>
                  <div className="space-y-1 font-mono">
                    {g.files.map((f) => (
                      <div key={f} className="of-elevated truncate rounded px-2.5 py-1">{f}</div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'rename' && (
        <div className="space-y-4">
          <div className="of-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-bold">
                <FileEdit className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
                Aturan Penamaan Massal ({paths.length} file)
              </h3>
              <button onClick={handlePickRenameFiles} className="of-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold">
                Pilih File
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <label>Find<input value={rule.find} onChange={(e) => setRule({ ...rule, find: e.target.value })} className="of-elevated mt-1 w-full rounded px-2 py-1.5" /></label>
              <label>Replace<input value={rule.replace} onChange={(e) => setRule({ ...rule, replace: e.target.value })} className="of-elevated mt-1 w-full rounded px-2 py-1.5" /></label>
              <label>Prefix<input value={rule.prefix} onChange={(e) => setRule({ ...rule, prefix: e.target.value })} className="of-elevated mt-1 w-full rounded px-2 py-1.5" /></label>
              <label>Suffix<input value={rule.suffix} onChange={(e) => setRule({ ...rule, suffix: e.target.value })} className="of-elevated mt-1 w-full rounded px-2 py-1.5" /></label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={rule.addNumbering}
                  onChange={(e) => setRule({ ...rule, addNumbering: e.target.checked })}
                />
                Tambah nomor urut (mulai dari
                <input
                  type="number"
                  min={0}
                  value={rule.startNumber}
                  onChange={(e) => setRule({ ...rule, startNumber: Number(e.target.value) })}
                  className="of-elevated w-16 rounded px-2 py-1"
                />
                )
              </label>

              <button
                disabled={plan.length === 0 || hasConflict}
                onClick={handleApplyRename}
                className="of-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" /> Terapkan Perubahan
              </button>
            </div>
          </div>

          {plan.length > 0 && (
            <div className="of-card overflow-x-auto p-4 text-xs">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--of-border)', color: 'var(--of-muted)' }}>
                    <th className="py-2 pr-3">Nama Lama</th>
                    <th className="py-2 pr-3">Nama Baru</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.map((item) => (
                    <tr key={item.originalPath} className="border-b" style={{ borderColor: 'var(--of-border)' }}>
                      <td className="py-2 pr-3 font-mono">{item.originalName}</td>
                      <td className="py-2 pr-3 font-mono font-semibold">{item.newName}</td>
                      <td className="py-2" style={{ color: item.conflict ? 'var(--of-danger)' : item.changed ? 'var(--of-success)' : 'var(--of-muted)' }}>
                        {item.conflict ?? (item.changed ? 'Siap diubah' : 'Tetap')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
