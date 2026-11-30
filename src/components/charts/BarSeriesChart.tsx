import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type { NamedValue } from '../../lib/analytics';
import { CHART_COLORS, colorForIndex, useChartAxisTheme } from './chartTheme';
import { ChartLegend } from './ChartLegend';
import { ChartTooltip } from './ChartTooltip';

export interface BarSeriesChartProps {
  data: NamedValue[];
  /** `horizontal` uses Recharts' vertical layout — best for long category names. */
  layout?: 'horizontal' | 'vertical';
  color?: string;
  secondaryColor?: string;
  secondaryLabel?: string;
  height?: number;
  valueFormatter?: (value: number, name: string) => string;
  onSelect?: (datum: NamedValue) => void;
}

/** Comparison chart for categorical quantities. */
export const BarSeriesChart: React.FC<BarSeriesChartProps> = ({
  data,
  layout = 'horizontal',
  color = CHART_COLORS.primary,
  secondaryColor = CHART_COLORS.neutral,
  secondaryLabel,
  height = 240,
  valueFormatter = (value) => value.toLocaleString('en-IN'),
  onSelect
}) => {
  const { axis, grid } = useChartAxisTheme();
  const hasSecondary = data.some(item => item.secondary !== undefined);
  const horizontal = layout === 'horizontal';

  return (
    <div>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout={horizontal ? 'vertical' : 'horizontal'}
            margin={{ top: 4, right: 12, bottom: 4, left: 4 }}
            barCategoryGap={horizontal ? '28%' : '24%'}
          >
            <CartesianGrid strokeDasharray="3 4" stroke={grid} vertical={!horizontal} horizontal={horizontal} />
            {horizontal ? (
              <>
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: axis }}
                  tickLine={false}
                  axisLine={{ stroke: grid }}
                  allowDecimals={false}
                  tickFormatter={(value: number) => valueFormatter(value, 'value')}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  tick={{ fontSize: 10, fill: axis }}
                  tickLine={false}
                  axisLine={false}
                  width={Math.min(160, Math.max(84, ...data.map(item => item.label.length * 5.4)))}
                />
              </>
            ) : (
              <>
                <XAxis
                  type="category"
                  dataKey="label"
                  tick={{ fontSize: 10, fill: axis }}
                  tickLine={false}
                  axisLine={{ stroke: grid }}
                  interval={0}
                  angle={data.length > 6 ? -30 : 0}
                  textAnchor={data.length > 6 ? 'end' : 'middle'}
                  height={data.length > 6 ? 54 : 24}
                />
                <YAxis
                  type="number"
                  tick={{ fontSize: 10, fill: axis }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                  tickFormatter={(value: number) => valueFormatter(value, 'value')}
                />
              </>
            )}
            <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} cursor={{ fill: grid }} />
            <Bar
              dataKey="value"
              name="Value"
              radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]}
              isAnimationActive={false}
              onClick={(entry: any) => {
                const datum = (entry?.payload || entry) as NamedValue | undefined;
                if (datum?.key && onSelect) onSelect(datum);
              }}
            >
              {data.map((item, index) => (
                <Cell key={item.key} fill={item.color || (data.length > 3 ? colorForIndex(index) : color)} className={onSelect ? 'cursor-pointer' : undefined} />
              ))}
            </Bar>
            {hasSecondary && (
              <Bar
                dataKey="secondary"
                name={secondaryLabel || 'Capacity'}
                fill={secondaryColor}
                radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]}
                isAnimationActive={false}
                barSize={horizontal ? 10 : undefined}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {hasSecondary && (
        <ChartLegend
          className="mt-3"
          items={[
            { key: 'value', label: 'Actual', color },
            { key: 'secondary', label: secondaryLabel || 'Capacity', color: secondaryColor }
          ]}
        />
      )}
    </div>
  );
};
