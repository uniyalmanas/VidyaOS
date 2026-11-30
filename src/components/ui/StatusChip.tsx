import React from 'react';

export type StatusChipVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface StatusChipProps {
  label: string;
  variant?: StatusChipVariant;
  size?: 'xs' | 'sm';
  dot?: boolean;
  className?: string;
}

export const StatusChip: React.FC<StatusChipProps> = ({
  label,
  variant = 'neutral',
  size = 'xs',
  dot = true,
  className = ''
}) => {
  const variantStyles = {
    success: {
      className: 'bg-[var(--fb-status-success-bg)] text-[var(--fb-status-success)] border-[var(--fb-status-success-border)]',
      dotColor: 'bg-[var(--fb-status-success)]'
    },
    warning: {
      className: 'bg-[var(--fb-status-warning-bg)] text-[var(--fb-status-warning)] border-[var(--fb-status-warning-border)]',
      dotColor: 'bg-[var(--fb-status-warning)]'
    },
    error: {
      className: 'bg-[var(--fb-status-error-bg)] text-[var(--fb-status-error)] border-[var(--fb-status-error-border)]',
      dotColor: 'bg-[var(--fb-status-error)]'
    },
    info: {
      className: 'bg-[var(--fb-primary-subtle)] text-[var(--fb-primary)] border-[var(--fb-primary-border)]',
      dotColor: 'bg-[var(--fb-primary)]'
    },
    neutral: {
      className: 'bg-[var(--fb-bg-app)] text-[var(--fb-text-secondary)] border-[var(--fb-border)]',
      dotColor: 'bg-[var(--fb-text-muted)]'
    }
  } as const;

  const currentVariant = variantStyles[variant];
  const sizeClasses = {
    xs: 'px-2 py-0.5 text-[10px] gap-1',
    sm: 'px-2.5 py-1 text-[11px] gap-1.5'
  } as const;

  return (
    <span
      className={`inline-flex max-w-full items-center rounded-md border font-medium leading-4 ${currentVariant.className} ${sizeClasses[size]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${currentVariant.dotColor}`} />}
      <span className="truncate">{label}</span>
    </span>
  );
};
