import React from 'react';
import { ArrowRight } from 'lucide-react';
import { CountUp } from './CountUp';

export interface MetricCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
  };
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  onClick?: () => void;
  accentColor?: string;
  actionText?: string;
  className?: string;
}

/**
 * Splits a display value like "₹4.8 Cr", "1,240" or "99.8%" into
 * prefix / numeric / suffix so the number can animate on mount.
 */
function parseCountable(value: string | number): {
  prefix: string;
  amount: number;
  suffix: string;
  decimals: number;
} | null {
  if (typeof value === 'number') {
    return { prefix: '', amount: value, suffix: '', decimals: Number.isInteger(value) ? 0 : 1 };
  }
  const match = value.match(/^([^0-9-]*)(-?[\d][\d,]*(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  const [, prefix, rawNumber, suffix] = match;
  const numeric = parseFloat(rawNumber.replace(/,/g, ''));
  if (!isFinite(numeric)) return null;
  const decimals = rawNumber.includes('.') ? rawNumber.split('.')[1].length : 0;
  return { prefix, amount: numeric, suffix, decimals };
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  subtext,
  trend,
  icon,
  badge,
  onClick,
  accentColor = '#4F46E5',
  actionText,
  className = ''
}) => {
  const Component: React.ElementType = onClick ? 'button' : 'div';
  const countable = parseCountable(value);

  return (
    <Component
      onClick={onClick}
      type={onClick ? 'button' : undefined}
      className={`vidya-metric group relative flex h-full flex-col overflow-hidden rounded-[12px] border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] p-3.5 text-left transition-all duration-200 shadow-xs ${
        onClick
          ? 'cursor-pointer hover:border-[var(--fb-primary-border)] hover:shadow-md hover:-translate-y-0.5'
          : ''
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="truncate text-[13px] font-semibold text-[var(--fb-text-secondary)]">{label}</span>
        {icon ? (
          <span
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105"
            style={{
              backgroundColor: `${accentColor}18`,
              color: accentColor,
              boxShadow: `0 2px 8px -2px ${accentColor}40`
            }}
          >
            {icon}
          </span>
        ) : badge ? (
          badge
        ) : null}
      </div>

      <div className="mt-3 text-[clamp(1.35rem,1.1rem+0.7vw,1.5rem)] font-bold font-display tracking-tight text-[var(--fb-text-primary)] tabular-nums">
        {countable ? (
          <CountUp
            value={countable.amount}
            decimals={countable.decimals}
            prefix={countable.prefix}
            suffix={countable.suffix}
            duration={1.1}
          />
        ) : (
          value
        )}
      </div>

      {(subtext || trend) && (
        <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-[var(--fb-text-secondary)]">
          {trend && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                trend.isPositive
                  ? 'bg-[var(--fb-status-success-bg)] text-[var(--fb-status-success)]'
                  : 'bg-[var(--fb-status-error-bg)] text-[var(--fb-status-error)]'
              }`}
            >
              {trend.value}
            </span>
          )}
          {subtext && <span className="truncate">{subtext}</span>}
        </div>
      )}

      {actionText && (
        <div className="mt-3 flex items-center justify-between border-t border-[var(--fb-border-subtle)] pt-2.5 text-xs font-medium text-[var(--fb-primary)]">
          <span>{actionText}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </div>
      )}
    </Component>
  );
};
