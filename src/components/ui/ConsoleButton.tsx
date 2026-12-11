import React from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { Loader2 } from 'lucide-react';

export interface ConsoleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'blue';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
}

type MotionButtonProps = Omit<HTMLMotionProps<'button'>, 'children' | 'className' | 'disabled'>;

export const ConsoleButton: React.FC<ConsoleButtonProps> = ({
  variant = 'secondary',
  size = 'sm',
  loading = false,
  icon,
  iconRight,
  children,
  className = '',
  disabled,
  ...props
}) => {
  const baseClasses =
    'vidya-console-button inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] font-semibold font-apple-text select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fb-primary-border)] disabled:opacity-45 disabled:cursor-not-allowed transition-[color,background-color,border-color,box-shadow,transform] duration-150';

  const variantClasses = {
    primary:
      'bg-[var(--fb-primary)] text-white hover:bg-[var(--fb-primary-hover)] border border-transparent',
    secondary:
      'bg-[var(--fb-bg-surface)] text-[var(--fb-text-primary)] hover:bg-[var(--fb-bg-surface-hover)] border border-[var(--fb-border)]',
    blue:
      'bg-[var(--fb-primary)] text-white hover:bg-[var(--fb-primary-hover)] border border-transparent',
    ghost:
      'bg-transparent text-[var(--fb-text-secondary)] hover:bg-[var(--fb-bg-surface-hover)] hover:text-[var(--fb-text-primary)] border border-transparent',
    danger:
      'bg-transparent text-[var(--fb-status-error)] hover:bg-[var(--fb-status-error-bg)] border border-transparent'
  } as const;

  const sizeClasses = {
    xs: 'h-8 px-2.5 text-[11px]',
    sm: 'h-9 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-10 px-5 text-sm font-semibold'
  } as const;

  const motionProps = {
    whileTap: disabled || loading ? undefined : { scale: 0.98 },
    transition: { type: 'spring' as const, stiffness: 520, damping: 34, mass: 0.5 }
  } satisfies MotionButtonProps;

  return (
    <motion.button
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      disabled={disabled || loading}
      {...motionProps}
      {...(props as MotionButtonProps)}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : icon ? (
        <span className="flex flex-shrink-0 items-center">{icon}</span>
      ) : null}
      {children}
      {!loading && iconRight && <span className="flex flex-shrink-0 items-center">{iconRight}</span>}
    </motion.button>
  );
};
