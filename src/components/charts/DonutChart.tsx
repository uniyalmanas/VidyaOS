import React, { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { NamedValue } from '../../lib/analytics';
import { colorForIndex, useChartAxisTheme } from './chartTheme';
import { ChartLegend } from './ChartLegend';
import { ChartTooltip } from './ChartTooltip';

export interface DonutChartProps {
  data: NamedValue[];
  centerLabel?: string;
  centerValue?: string;
  height?: number;
  valueFormatter?: (value: number, name: string) => string;
  onSelect?: (datum: NamedValue) => void;
}

/** Proportion chart with a useful centre total, toggleable legend and tooltips. */
export const DonutChart: React.FC<DonutChartProps> = ({
  data,
  centerLabel = 'Total',
  centerValue,
  height = 216,
  valueFormatter = (value) => value.toLocaleString('en-IN'),
  onSelect
}) => {
  const [hidden, setHidden] = useState<string[]>([]);
  const { axis } = useChartAxisTheme();
  const total = useMemo(() => data.reduce((sum, item) => sum + item.value, 0), [data]);
  const visible = useMemo(() => data.filter(item => !hidden.includes(item.key)), [data, hidden]);
  const visibleTotal = useMemo(() => visible.reduce((sum, item) => sum + item.value, 0), [visible]);

  const toggle = (key: string) => setHidden(prev => (prev.includes(key) ? prev.filter(item => item !== key) : [...prev, key]));

  if (visible.length === 0 || visibleTotal === 0) {
    return <p className="py-12 text-center text-xs text-[var(--fb-text-secondary)]">No values to display.</p>;
  }

  return (
    <div>
      <div className="relative" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={visible}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
              onClick={(entry: any) => {
                const datum = (entry?.payload || entry) as NamedValue | undefined;
                if (datum?.key && onSelect) onSelect(datum);
              }}
            >
              {visible.map((item, index) => (
                <Cell
                  key={item.key}
                  fill={item.color || colorForIndex(index)}
                  className={onSelect ? 'cursor-pointer' : undefined}
                />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] text-[var(--fb-text-secondary)]">{centerLabel}</span>
          <span className="mt-0.5 text-lg font-semibold tracking-tight tabular-nums text-[var(--fb-text-primary)]">
            {centerValue ?? valueFormatter(visibleTotal, 'Total')}
          </span>
          {visibleTotal > 0 && (
            <span className="text-[10px] tabular-nums" style={{ color: axis }}>
              {visible.length} {visible.length === 1 ? 'category' : 'categories'}
            </span>
          )}
        </div>
      </div>
      <ChartLegend
        items={data.map((item, index) => ({
          key: item.key,
          label: item.label,
          color: item.color || colorForIndex(index),
          value: `${Math.round((item.value / Math.max(total, 1)) * 100)}% · ${valueFormatter(item.value, item.label)}`,
          hidden: hidden.includes(item.key),
          onToggle: () => toggle(item.key)
        }))}
      />
    </div>
  );
};
