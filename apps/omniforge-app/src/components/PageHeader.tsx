import type { ReactNode } from 'react';
import { AppIcon, type AppIconId } from './AppIcons';

interface PageHeaderProps {
  icon: AppIconId;
  title: string;
  subtitle: string;
  badge?: string;
  right?: ReactNode;
}

export function PageHeader({ icon, title, subtitle, badge, right }: PageHeaderProps) {
  return (
    <div className="of-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
      <div className="flex min-w-0 items-center gap-3.5">
        <AppIcon id={icon} size="lg" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-lg font-semibold tracking-tight">{title}</h2>
            {badge && <span className="of-chip font-mono">{badge}</span>}
          </div>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--of-muted)' }}>
            {subtitle}
          </p>
        </div>
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}
