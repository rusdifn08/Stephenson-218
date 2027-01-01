import { useEffect, useMemo, useState } from 'react';
import { Search, CornerDownLeft } from 'lucide-react';
import { COMMAND_ITEMS, type ViewId } from '../data/pillars';
import { AppIcon } from './AppIcons';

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
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
    }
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

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const commitSelection = (idx: number) => {
    const item = filtered[idx];
    if (!item) return;
    onNavigate(item.view);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 p-4 pt-[12vh] backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="of-card w-full max-w-xl overflow-hidden"
        style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.58)', borderColor: 'var(--of-border-strong)' }}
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
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                commitSelection(activeIndex);
              }
            }}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--of-fg)' }}
          />
          <kbd className="of-kbd">ESC</kbd>
        </div>

        <div className="max-h-88 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs" style={{ color: 'var(--of-muted)' }}>
              {noResultsLabel}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => commitSelection(idx)}
                  className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors"
                  style={{
                    background: active ? 'var(--of-surface-elevated)' : 'transparent',
                    border: active ? '1px solid var(--of-border-strong)' : '1px solid transparent',
                  }}
                >
                  <AppIcon id={item.iconId} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold">{item.title}</div>
                    <div className="truncate text-[11px]" style={{ color: 'var(--of-muted)' }}>
                      {item.subtitle}
                    </div>
                  </div>
                  {active && (
                    <CornerDownLeft className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--of-muted)' }} />
                  )}
                </button>
              );
            })
          )}
        </div>

        <div
          className="flex items-center justify-between border-t px-3.5 py-2 text-[10.5px]"
          style={{ borderColor: 'var(--of-border)', color: 'var(--of-subtle)', background: 'var(--of-surface-elevated)' }}
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1"><kbd className="of-kbd">↑↓</kbd> Navigasi</span>
            <span className="inline-flex items-center gap-1"><kbd className="of-kbd">↵</kbd> Buka</span>
          </div>
          <span>{filtered.length} hasil</span>
        </div>
      </div>
    </div>
  );
}
