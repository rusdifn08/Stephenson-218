import { useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { CopyCheck, FolderSearch, FileEdit, Check, Search } from 'lucide-react';
import {
  applyBulkRename,
  findDuplicateFiles,
  formatBytes,
  isTauriRuntime,
  previewBulkRename,
  searchFilesFast,
  searchTextRipgrep,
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
  const [tab, setTab] = useState<'search' | 'dups' | 'rename'>('search');

  // Fast Search (ripgrep / fd)
  const [searchMode, setSearchMode] = useState<'files' | 'text'>('text');
  const [searchDir, setSearchDir] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [caseInsensitive, setCaseInsensitive] = useState(true);
  const [searching, setSearching] = useState(false);
  const [fileHits, setFileHits] = useState<FileSearchHit[]>([]);
  const [textHits, setTextHits] = useState<TextSearchHit[]>([]);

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
            TIER 1 • NATIVE RUST (`crates/omni-sys` + `ripgrep` / `fd` / Rayon)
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
