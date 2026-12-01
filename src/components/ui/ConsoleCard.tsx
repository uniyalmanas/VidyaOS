import React from 'react';
import { motion } from 'motion/react';

export interface ConsoleCardProps {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
  noPadding?: boolean;
  /** Set false to skip the scroll-in entrance animation (e.g. for cards that toggle rapidly). */
  animated?: boolean;
}

export const ConsoleCard: React.FC<ConsoleCardProps> = ({
  title,
  subtitle,
  icon,
  action,
  footer,
  className = '',
  bodyClassName = '',
  children,
  noPadding = false,
  animated = true
}) => {
  return (
    <motion.section
      initial={animated ? { opacity: 0, y: 8 } : false}
      whileInView={animated ? { opacity: 1, y: 0 } : undefined}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.24, ease: [0.25, 1, 0.5, 1] }}
      className={`vidya-console-card min-w-0 h-full flex flex-col overflow-hidden rounded-[12px] border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] shadow-[var(--fb-shadow-xs)] ${className}`}
    >
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-[var(--fb-border-subtle)] px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && (
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--fb-bg-app)] text-[var(--fb-text-secondary)]">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {typeof title === 'string' ? (
                <h3 className="truncate text-[15px] font-semibold font-display tracking-tight text-[var(--fb-text-primary)]">{title}</h3>
              ) : (
                title
              )}
              {subtitle && (
                <p className="mt-0.5 truncate text-[13px] text-[var(--fb-text-secondary)]">{subtitle}</p>
              )}
            </div>
          </div>
          {action && <div className="flex flex-shrink-0 items-center">{action}</div>}
        </header>
      )}

      <div className={noPadding ? `flex-1 ${bodyClassName}` : `flex-1 p-3.5 ${bodyClassName}`}>{children}</div>

      {footer && (
        <footer className="border-t border-[var(--fb-border-subtle)] bg-[var(--fb-bg-app)] px-4 py-2.5 text-[13px] text-[var(--fb-text-secondary)]">
          {footer}
        </footer>
      )}
    </motion.section>
  );
};
