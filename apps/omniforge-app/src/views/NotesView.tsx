import { useCallback, useEffect, useState } from 'react';
import { save } from '@tauri-apps/plugin-dialog';
import { StickyNote, Plus, Save, Trash2, FileDown } from 'lucide-react';
import {
  deleteMarkdownNote,
  exportMarkdownHtml,
  isTauriRuntime,
  listMarkdownNotes,
  readMarkdownNote,
  renderMarkdownPreview,
  saveMarkdownNote,
  type MarkdownRenderResult,
  type NoteSummary,
} from '../lib/tauri';

interface NotesViewProps {
  onToast: (level: string, message: string) => void;
}

const DEFAULT_MD = `# Catatan OmniForge

Tulis catatan, checklist tugas, atau tabel secara **100% offline**!

- [x] Monorepo Rust + Tauri v2 (Opsi B: MIT OR Apache-2.0)
- [x] Smart Document Scanner (0 watermark)
- [ ] Ekspor catatan ini ke HTML siap cetak

| Modul | Tier | Status |
| :--- | :---: | :---: |
| \`omni-notes\` | Tier 1 | Siap |
| \`omni-sys\` (\`ripgrep\`/\`fd\`) | Tier 1 | Siap |
`;

export function NotesView({ onToast }: NotesViewProps) {
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [slug, setSlug] = useState('welcome');
  const [markdown, setMarkdown] = useState(DEFAULT_MD);
  const [preview, setPreview] = useState<MarkdownRenderResult | null>(null);

  const refreshList = useCallback(() => {
    listMarkdownNotes().then(setNotes).catch(() => {});
  }, []);

  useEffect(() => {
    refreshList();
  }, [refreshList]);

  useEffect(() => {
    const timer = setTimeout(() => {
      renderMarkdownPreview(markdown).then(setPreview).catch(() => {});
    }, 80);
    return () => clearTimeout(timer);
  }, [markdown]);

  const handleSave = useCallback(async () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk menyimpan catatan ke disk lokal.');
      return;
    }
    try {
      const saved = await saveMarkdownNote(slug.trim(), markdown);
      onToast('success', `Catatan '${saved.title}' tersimpan.`);
      refreshList();
    } catch (err) {
      onToast('error', String(err));
    }
  }, [slug, markdown, onToast, refreshList]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSave]);

  const handleSelect = async (s: string) => {
    try {
      const body = await readMarkdownNote(s);
      setSlug(s);
      setMarkdown(body);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleNew = () => {
    const next = `note-${new Date().toISOString().slice(0, 10)}-${Math.floor(Math.random() * 90 + 10)}`;
    setSlug(next);
    setMarkdown('# Catatan Baru\n\n');
  };

  const handleDelete = async () => {
    if (!isTauriRuntime()) return;
    try {
      await deleteMarkdownNote(slug);
      onToast('info', `Catatan '${slug}' dihapus.`);
      refreshList();
      handleNew();
    } catch (err) {
      onToast('error', String(err));
    }
  };

  const handleExportHtml = async () => {
    if (!isTauriRuntime()) {
      onToast('info', 'Jalankan via Tauri Desktop untuk mengekspor HTML lokal.');
      return;
    }
    const out = await save({
      defaultPath: `${slug || 'note'}.html`,
      filters: [{ name: 'HTML Document', extensions: ['html'] }],
    });
    if (!out) return;
    try {
      const bytes = await exportMarkdownHtml(slug, markdown, out);
      onToast('success', `HTML siap cetak tersimpan (${bytes} bytes).`);
    } catch (err) {
      onToast('error', String(err));
    }
  };

  return (
    <div className="space-y-4">
      <div className="of-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <div className="text-xs font-semibold" style={{ color: 'var(--of-success)' }}>
            TIER 1 • NATIVE RUST (`crates/omni-notes` + `pulldown-cmark`)
          </div>
          <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
            <StickyNote className="h-5 w-5" style={{ color: 'var(--of-accent)' }} />
            Catatan Markdown Offline
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="nama-slug"
            className="of-elevated w-40 rounded-lg px-2.5 py-1.5 font-mono text-xs"
          />
          <button onClick={handleNew} className="of-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold">
            <Plus className="h-3.5 w-3.5" /> Baru
          </button>
          <button onClick={handleSave} className="of-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold">
            <Save className="h-3.5 w-3.5" /> Simpan
          </button>
          <button onClick={handleExportHtml} className="of-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold">
            <FileDown className="h-3.5 w-3.5" /> HTML
          </button>
          <button onClick={handleDelete} className="of-btn-secondary rounded-lg p-1.5" title="Hapus">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Saved Notes Sidebar */}
        <div className="of-card space-y-1.5 p-3 lg:col-span-3">
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--of-muted)' }}>
            Catatan Tersimpan ({notes.length})
          </div>
          {notes.length === 0 ? (
            <div className="px-2 py-4 text-xs" style={{ color: 'var(--of-muted)' }}>
              Belum ada file tersimpan. Klik <b>Simpan</b> (Ctrl+S).
            </div>
          ) : (
            notes.map((n) => (
              <button
                key={n.slug}
                onClick={() => handleSelect(n.slug)}
                className="w-full rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-blue-500/10"
                style={{
                  background: slug === n.slug ? 'rgba(59,130,246,0.16)' : 'transparent',
                }}
              >
                <div className="truncate font-semibold">{n.title}</div>
                <div className="truncate font-mono text-[10px]" style={{ color: 'var(--of-muted)' }}>
                  {n.slug}.md
                </div>
              </button>
            ))
          )}
        </div>

        {/* Editor */}
        <div className="of-card flex flex-col p-3 lg:col-span-4">
          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            className="min-h-[380px] w-full flex-1 resize-y rounded-lg bg-transparent p-2 font-mono text-xs outline-none"
            style={{ color: 'var(--of-fg)' }}
          />
          {preview && (
            <div className="mt-2 flex flex-wrap gap-3 border-t pt-2 text-[10px]" style={{ borderColor: 'var(--of-border)', color: 'var(--of-muted)' }}>
              <span>{preview.wordCount} kata</span>
              <span>{preview.headingCount} heading</span>
              <span>Tugas: {preview.taskDone}/{preview.taskTotal}</span>
            </div>
          )}
        </div>

        {/* Live HTML Preview (raw HTML escaped in Rust omni-notes) */}
        <div className="of-card min-h-[380px] overflow-auto p-5 lg:col-span-5">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--of-muted)' }}>
            Live Preview (HTML Safe Escaped)
          </div>
          <div
            className="space-y-2 text-sm leading-relaxed [&_code]:rounded [&_code]:bg-black/25 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-4 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-black/30 [&_pre]:p-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-600/40 [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-slate-600/40 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:list-disc"
            dangerouslySetInnerHTML={{ __html: preview?.html ?? '' }}
          />
        </div>
      </div>
    </div>
  );
}
