import React from 'react';
import { CHART_TOOLTIP_CLASS } from './chartTheme';

export interface ChartTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string | number;
  valueFormatter?: (value: number, name: string) => string;
  /** Extra context for a single-series chart, e.g. record count. */
  contextFormatter?: (entry: any) => string | undefined;
}

/** Shared, readable tooltip used by every Recharts surface in VidyaOS. */
export const ChartTooltip: React.FC<ChartTooltipProps> = ({
  active,
  payload,
  label,
  valueFormatter = (value) => value.toLocaleString('en-IN'),
  contextFormatter
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const headline = label !== undefined && label !== '' ? String(label) : (payload[0]?.name ?? 'Details');

  return (
    <div className={CHART_TOOLTIP_CLASS} role="tooltip">
      <p className="mb-1.5 font-semibold text-[var(--fb-text-primary)]">{headline}</p>
      <div className="space-y-1">
        {payload.map((entry, index) => {
          const raw = typeof entry?.value === 'number' ? entry.value : Number(entry?.value ?? 0);
          return (
            <div key={`${entry?.dataKey ?? 'value'}-${index}`} className="flex items-center justify-between gap-4">
              <span className="flex min-w-0 items-center gap-1.5 text-[var(--fb-text-secondary)]">
                <span
                  className="h-2 w-2 flex-shrink-0 rounded-full"
                  style={{ backgroundColor: entry?.color || entry?.payload?.fill || '#94A3B8' }}
                  aria-hidden="true"
                />
                <span className="truncate">{entry?.name || 'Value'}</span>
              </span>
              <span className="flex-shrink-0 font-semibold tabular-nums">
                {valueFormatter(raw, String(entry?.name || 'Value'))}
              </span>
            </div>
          );
        })}
      </div>
      {payload[0]?.payload?.meta && (
        <p className="mt-1.5 border-t border-[var(--fb-border-subtle)] pt-1.5 text-[11px] text-[var(--fb-text-secondary)]">
          {payload[0].payload.meta}
        </p>
      )}
      {contextFormatter && payload[0] && (
        <p className="mt-1 text-[11px] text-[var(--fb-text-muted)]">{contextFormatter(payload[0])}</p>
      )}
    </div>
  );
};
