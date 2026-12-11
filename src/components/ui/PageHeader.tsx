import React from 'react';
import { ChevronRight, ArrowLeft } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
  href?: string;
}

export interface PageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  onBack?: () => void;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  breadcrumbs,
  title,
  subtitle,
  badge,
  actions,
  children,
  className = '',
  onBack
}) => {
  const effectiveBack =
    onBack || (breadcrumbs && breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2]?.onClick : undefined);

  return (
    <div className={`vidya-page-header space-y-2 border-b border-[var(--fb-border)] pb-3 ${className}`}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs text-[var(--fb-text-secondary)]"
        >
          {breadcrumbs.map((item, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={idx}>
                {idx > 0 && <ChevronRight className="h-3 w-3 flex-shrink-0 opacity-60" />}
                {item.onClick && !isLast ? (
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="inline-flex items-center font-medium text-[var(--fb-primary)] transition hover:underline"
                    title={`Back to ${item.label}`}
                  >
                    {item.label}
                  </button>
                ) : (
                  <span className={isLast ? 'font-semibold text-[var(--fb-text-primary)]' : ''}>
                    {item.label}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            {effectiveBack && (
              <button
                type="button"
                onClick={effectiveBack}
                className="-ml-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-[var(--fb-text-secondary)] transition hover:bg-[var(--fb-bg-surface-hover)] hover:text-[var(--fb-text-primary)]"
                title="Go back"
                aria-label="Go back"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h1 className="truncate text-xl font-semibold tracking-[-0.03em] text-[var(--fb-text-primary)] sm:text-2xl">
              {title}
            </h1>
            {badge && <div className="hidden flex-shrink-0 md:block">{badge}</div>}
          </div>
          {subtitle && <p className="mt-1 text-xs text-[var(--fb-text-secondary)]">{subtitle}</p>}
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {children && <div className="pt-1">{children}</div>}
    </div>
  );
};
