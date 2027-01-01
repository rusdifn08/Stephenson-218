import { useState } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { FileText, Merge, Scissors, Info } from 'lucide-react';
import {
  formatBytes,
  inspectPdf,
  isTauriRuntime,
  mergePdfs,
  splitPdf,
  type PdfInfo,
} from '../lib/tauri';

interface PdfSuiteViewProps {
  onToast: (level: string, message: string) => void;
}

export function PdfSuiteView({ onToast }: PdfSuiteViewProps) {
  const [infoResult, setInfoResult] = useState<PdfInfo | null>(null);
  const [mergeInputs, setMergeInputs] = useState<string[]>([]);
  const [splitInput, setSplitInput] = useState('');
  const [startPage, setStartPage] = useState(1);
  const [endPage, setEndPage] = useState(1);
  const [lastOutput, setLastOutput] = useState<PdfInfo | null>(null);

  const ensureTauri = () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk memproses file PDF secara lokal.');
      return false;
    }
    return true;
  };

  const handleInspect = async () => {
    if (!ensureTauri()) return;
    const file = await open({ filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (!file || Array.isArray(file)) return;
    try {
      const info = await inspectPdf(file);
      setInfoResult(info);
      setSplitInput(file);
      setStartPage(1);
      setEndPage(info.pageCount);
      onToast('success', `PDF memiliki ${info.pageCount} halaman (v${info.pdfVersion}).`);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handlePickMerge = async () => {
    if (!ensureTauri()) return;
    const selected = await open({ multiple: true, filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (!selected) return;
    setMergeInputs(Array.isArray(selected) ? selected : [selected]);
  };

  const handleMerge = async () => {
    if (!ensureTauri() || mergeInputs.length < 2) return;
    const out = await save({ defaultPath: 'merged.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (!out) return;
    try {
      const res = await mergePdfs(mergeInputs, out);
      setLastOutput(res);
      onToast('success', `Berhasil menggabungkan ${res.pageCount} halaman!`);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleSplit = async () => {
    if (!ensureTauri() || !splitInput) return;
    const out = await save({ defaultPath: 'split.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (!out) return;
    try {
      const res = await splitPdf(splitInput, startPage, endPage, out);
      setLastOutput(res);
      onToast('success', `Berhasil memisahkan rentang ${startPage}-${endPage} (${res.pageCount} halaman).`);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="of-card p-6">
        <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
          TIER 1 • NATIVE RUST (`crates/omni-pdf` + `lopdf`)
        </div>
        <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
          <FileText className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
          PDF Suite Offline
        </h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--of-muted)' }}>
          Inspeksi struktur, gabungkan beberapa file PDF, atau pisahkan rentang halaman tanpa upload cloud.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Inspect */}
        <div className="of-card flex flex-col gap-3 p-5">
          <h3 className="flex items-center gap-2 font-bold">
            <Info className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
            Inspeksi PDF
          </h3>
          <button onClick={handleInspect} className="of-btn-secondary rounded-lg px-3 py-2 text-sm font-semibold">
            Pilih PDF untuk Dicek
          </button>
          {infoResult && (
            <div className="of-elevated space-y-1 rounded-lg p-3 text-xs">
              <div className="truncate font-mono font-semibold">{infoResult.path.split(/[/\\]/).pop()}</div>
              <div>Halaman: <b>{infoResult.pageCount}</b></div>
              <div>Versi: <b>{infoResult.pdfVersion}</b></div>
              <div>Ukuran: <b>{formatBytes(infoResult.fileSizeBytes)}</b></div>
            </div>
          )}
        </div>

        {/* Merge */}
        <div className="of-card flex flex-col gap-3 p-5">
          <h3 className="flex items-center gap-2 font-bold">
            <Merge className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
            Gabung PDF (Merge)
          </h3>
          <button onClick={handlePickMerge} className="of-btn-secondary rounded-lg px-3 py-2 text-sm font-semibold">
            Pilih ≥ 2 File PDF ({mergeInputs.length})
          </button>
          <button
            disabled={mergeInputs.length < 2}
            onClick={handleMerge}
            className="of-btn-primary rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Gabung & Simpan
          </button>
        </div>

        {/* Split */}
        <div className="of-card flex flex-col gap-3 p-5">
          <h3 className="flex items-center gap-2 font-bold">
            <Scissors className="h-4 w-4" style={{ color: 'var(--of-accent)' }} />
            Pisah PDF (Split)
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <label className="flex-1">
              Mulai
              <input
                type="number"
                min={1}
                value={startPage}
                onChange={(e) => setStartPage(Number(e.target.value))}
                className="of-elevated mt-1 w-full rounded px-2 py-1.5"
              />
            </label>
            <label className="flex-1">
              Sampai
              <input
                type="number"
                min={1}
                value={endPage}
                onChange={(e) => setEndPage(Number(e.target.value))}
                className="of-elevated mt-1 w-full rounded px-2 py-1.5"
              />
            </label>
          </div>
          <button
            disabled={!splitInput}
            onClick={handleSplit}
            className="of-btn-primary rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Pisah & Simpan
          </button>
        </div>
      </div>

      {lastOutput && (
        <div className="of-card p-4 text-xs" style={{ borderColor: 'var(--of-success)' }}>
          <b style={{ color: 'var(--of-success)' }}>Output Tersimpan:</b>{' '}
          <span className="font-mono">{lastOutput.path}</span> ({lastOutput.pageCount} halaman,{' '}
          {formatBytes(lastOutput.fileSizeBytes)})
        </div>
      )}
    </div>
  );
}
