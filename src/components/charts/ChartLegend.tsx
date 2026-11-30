import React from 'react';
import { Check } from 'lucide-react';

export interface ChartLegendItem {
  key: string;
  label: string;
  color: string;
  value?: string;
  hidden?: boolean;
  onToggle?: () => void;
}

function LegendContent({ item }: { item: ChartLegendItem }) {
  return (
    <>
      <span
        className="flex h-2.5 w-2.5 flex-shrink-0 items-center justify-center rounded-sm"
        style={{
          backgroundColor: item.hidden ? 'transparent' : item.color,
          border: item.hidden ? `1px solid ${item.color}` : 'none'
        }}
        aria-hidden="true"
      >
        {item.hidden && <Check className="h-2 w-2" style={{ color: item.color }} />}
      </span>
      <span className={item.hidden ? 'text-[var(--fb-text-muted)] line-through' : 'text-[var(--fb-text-secondary)]'}>
        {item.label}
      </span>
      {item.value && <span className="font-medium tabular-nums text-[var(--fb-text-primary)]">{item.value}</span>}
    </>
  );
}

/** Compact legend; entries become toggle buttons when filtering is supported. */
export const ChartLegend: React.FC<{ items: ChartLegendItem[]; className?: string }> = ({ items, className = '' }) => (
  <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 ${className}`}>
    {items.map(item =>
      item.onToggle ? (
        <button
          key={item.key}
          type="button"
          onClick={item.onToggle}
          aria-pressed={!item.hidden}
          className="inline-flex items-center gap-1.5 rounded px-1 py-0.5 text-[11px] transition hover:bg-[var(--fb-bg-app)]"
        >
          <LegendContent item={item} />
        </button>
      ) : (
        <span key={item.key} className="inline-flex items-center gap-1.5 text-[11px]">
          <LegendContent item={item} />
        </span>
      )
    )}
  </div>
);
