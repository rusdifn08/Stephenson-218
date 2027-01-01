import { useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { CopyCheck, FolderSearch, FileEdit, Check } from 'lucide-react';
import {
  applyBulkRename,
  findDuplicateFiles,
  formatBytes,
  isTauriRuntime,
  previewBulkRename,
  type DuplicateScanReport,
  type RenamePlanItem,
  type RenameRule,
} from '../lib/tauri';

interface SystemToolsViewProps {
  onToast: (level: string, message: string) => void;
}

export function SystemToolsView({ onToast }: SystemToolsViewProps) {
  const [tab, setTab] = useState<'dups' | 'rename'>('dups');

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
      onToast('info', 'Jalankan via Tauri Desktop untuk memindai/mengubah nama file lokal.');
      return false;
    }
    return true;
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
            TIER 1 • NATIVE RUST (`crates/omni-sys` + Rayon)
          </div>
          <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
            <CopyCheck className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
            Utilitas Sistem & File
          </h2>
        </div>

        <div className="flex gap-2">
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

      {tab === 'dups' ? (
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
      ) : (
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
