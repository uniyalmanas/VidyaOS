import React from 'react';
import { BarChart3 } from 'lucide-react';
import { ConsoleCard } from '../ui';

export interface ChartFrameProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  /** Text equivalent for screen readers — every chart must provide one. */
  summary: string;
  empty?: boolean;
  emptyText?: string;
  children: React.ReactNode;
  legend?: React.ReactNode;
  className?: string;
}

/** Consistent card shell, empty state and accessible textual equivalent for charts. */
export const ChartFrame: React.FC<ChartFrameProps> = ({
  title,
  subtitle,
  action,
  summary,
  empty = false,
  emptyText = 'No records available for this view yet.',
  children,
  legend,
  className = ''
}) => (
  <ConsoleCard
    title={title}
    subtitle={subtitle}
    action={action}
    animated={false}
    className={className}
  >
    <p className="sr-only">{summary}</p>
    {empty ? (
      <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 py-6 text-center">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--fb-bg-app)] text-[var(--fb-text-muted)]">
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
        </span>
        <p className="max-w-[240px] text-xs text-[var(--fb-text-secondary)]">{emptyText}</p>
      </div>
    ) : (
      <>
        <div role="img" aria-label={summary} className="w-full">
          {children}
        </div>
        {legend && <div className="mt-3">{legend}</div>}
      </>
    )}
  </ConsoleCard>
);
