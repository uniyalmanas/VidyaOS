import React from 'react';
import type { NamedValue } from '../../lib/analytics';
import { CHART_COLORS } from './chartTheme';

export interface ProgressListProps {
  items: NamedValue[];
  /** Defaults to a percentage-safe maximum; use `secondary` for capacity rows. */
  mode?: 'percent' | 'ratio';
  emptyText?: string;
  onSelect?: (item: NamedValue) => void;
}

/** Compact, accessible progress indicators — preferred over decorative gauges. */
export const ProgressList: React.FC<ProgressListProps> = ({
  items,
  mode = 'percent',
  emptyText = 'Nothing to show yet.',
  onSelect
}) => {
  if (items.length === 0) return <p className="py-8 text-center text-xs text-[var(--fb-text-secondary)]">{emptyText}</p>;

  return (
    <div className="space-y-3">
      {items.map(item => {
        const total = mode === 'ratio' ? item.secondary || 0 : 100;
        const pct = total > 0 ? Math.min(100, Math.round((item.value / total) * 100)) : 0;
        const display = mode === 'ratio' ? `${item.value} / ${total}` : `${pct}%`;
        const content = (
          <>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="min-w-0 truncate font-medium text-[var(--fb-text-primary)]" title={item.label}>
                {item.label}
              </span>
              <span className="flex-shrink-0 tabular-nums text-[var(--fb-text-secondary)]">
                {display}
                {item.meta && <span className="ml-2 text-[10px] text-[var(--fb-text-muted)]">{item.meta}</span>}
              </span>
            </div>
            <div
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--fb-bg-app)]"
              role="progressbar"
              aria-label={item.label}
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${pct}%`,
                  backgroundColor: item.color || (pct >= 85 ? CHART_COLORS.success : pct >= 50 ? CHART_COLORS.primary : CHART_COLORS.warning)
                }}
              />
            </div>
          </>
        );

        return onSelect ? (
          <button key={item.key} type="button" onClick={() => onSelect(item)} className="block w-full text-left">
            {content}
          </button>
        ) : (
          <div key={item.key}>{content}</div>
        );
      })}
    </div>
  );
};
