import { useEffect, useMemo, useState } from 'react';
import { Search, ArrowRight } from 'lucide-react';
import { COMMAND_ITEMS, type ViewId } from '../data/pillars';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: ViewId) => void;
  placeholder: string;
  noResultsLabel: string;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  placeholder,
  noResultsLabel,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_ITEMS;
    return COMMAND_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q)),
    );
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-20 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="of-card w-full max-w-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 border-b px-4 py-3"
          style={{ borderColor: 'var(--of-border)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--of-muted)' }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0]) {
                onNavigate(filtered[0].view);
                onClose();
              }
            }}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--of-fg)' }}
          />
          <kbd
            className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
            style={{ background: 'var(--of-surface-elevated)', color: 'var(--of-muted)' }}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm" style={{ color: 'var(--of-muted)' }}>
              {noResultsLabel}
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.view);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-blue-500/10"
              >
                <div>
                  <div className="text-sm font-semibold">{item.title}</div>
                  <div className="text-xs" style={{ color: 'var(--of-muted)' }}>
                    {item.subtitle}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--of-muted)' }} />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
