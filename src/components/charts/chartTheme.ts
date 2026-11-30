import { useTheme } from '../../context/ThemeContext';

/** Deterministic semantic palette — the same status always gets the same colour. */
export const CHART_COLORS = {
  primary: '#4F46E5',
  primarySoft: '#A5B4FC',
  success: '#16A34A',
  successSoft: '#86EFAC',
  warning: '#F59E0B',
  warningSoft: '#FCD34D',
  danger: '#EF4444',
  info: '#0EA5E9',
  neutral: '#94A3B8',
  violet: '#7C3AED',
  teal: '#0D9488',
  rose: '#E11D48'
} as const;

/** Ordered palette for non-status categorical series. */
export const CATEGORICAL_COLORS = [
  CHART_COLORS.primary,
  CHART_COLORS.teal,
  CHART_COLORS.violet,
  CHART_COLORS.info,
  CHART_COLORS.success,
  CHART_COLORS.warning,
  CHART_COLORS.rose,
  CHART_COLORS.neutral
] as const;

export function colorForIndex(index: number): string {
  return CATEGORICAL_COLORS[index % CATEGORICAL_COLORS.length];
}

/** Recharts needs concrete colours; resolve the app's theme tokens for axes and grids. */
export function useChartAxisTheme() {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  return {
    dark,
    axis: dark ? '#A8ACB4' : '#6B7280',
    grid: dark ? 'rgba(255,255,255,0.08)' : 'rgba(17,24,39,0.08)',
    surface: dark ? '#1B1B22' : '#FFFFFF'
  };
}

export const CHART_TOOLTIP_CLASS =
  'min-w-[150px] rounded-[var(--ui-radius-control)] border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] px-3 py-2 text-xs text-[var(--fb-text-primary)] shadow-[var(--fb-shadow-lg)]';
