import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { CHART_COLORS, useChartAxisTheme } from './chartTheme';
import { ChartLegend } from './ChartLegend';
import { ChartTooltip } from './ChartTooltip';

export interface TimeSeriesLine {
  key: string;
  label: string;
  color: string;
}

export interface TimeSeriesChartProps {
  data: Record<string, any>[];
  lines: TimeSeriesLine[];
  height?: number;
  valueFormatter?: (value: number, name: string) => string;
  onSelect?: (point: any) => void;
}

/** Time-series chart. `null` values are gaps, never fabricated zero points. */
export const TimeSeriesChart: React.FC<TimeSeriesChartProps> = ({
  data,
  lines,
  height = 240,
  valueFormatter = (value) => value.toLocaleString('en-IN'),
  onSelect
}) => {
  const { axis, grid } = useChartAxisTheme();

  return (
    <div>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 10, bottom: 2, left: 0 }}>
            <CartesianGrid strokeDasharray="3 4" stroke={grid} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: axis }}
              tickLine={false}
              axisLine={{ stroke: grid }}
              interval="preserveStartEnd"
              minTickGap={14}
            />
            <YAxis
              tick={{ fontSize: 10, fill: axis }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              width={44}
              tickFormatter={(value: number) => valueFormatter(value, 'value')}
            />
            <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} cursor={{ stroke: grid }} />
            {lines.map(line => (
              <Line
                key={line.key}
                type="monotone"
                dataKey={line.key}
                name={line.label}
                stroke={line.color}
                strokeWidth={2}
                dot={{ r: 2.5, fill: line.color, strokeWidth: 0 }}
                activeDot={{ r: 4, stroke: CHART_COLORS.primary, strokeWidth: 1 }}
                connectNulls={false}
                isAnimationActive={false}
                onClick={(entry: any) => {
                  const point = entry?.payload || entry;
                  if (point && onSelect) onSelect(point);
                }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {lines.length > 1 && (
        <ChartLegend
          className="mt-3"
          items={lines.map(line => ({ key: line.key, label: line.label, color: line.color }))}
        />
      )}
    </div>
  );
};
