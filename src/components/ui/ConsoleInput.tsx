import React from 'react';

export interface ConsoleInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export const ConsoleInput = React.forwardRef<HTMLInputElement, ConsoleInputProps>(
  ({ label, helperText, error, icon, iconRight, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-[var(--fb-text-secondary)]"
          >
            {label}
            {props.required && <span className="ml-0.5 text-[var(--fb-status-error)]">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          {icon && (
            <div className="pointer-events-none absolute left-3 flex flex-shrink-0 items-center text-[var(--fb-text-muted)]">
              {icon}
            </div>
          )}

          <input
            id={inputId}
            ref={ref}
            className={`h-10 w-full rounded-lg border bg-[var(--fb-bg-surface)] px-3 text-sm text-[var(--fb-text-primary)] transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--fb-text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fb-primary-border)] disabled:cursor-not-allowed disabled:opacity-60 ${
              icon ? 'pl-9' : ''
            } ${iconRight ? 'pr-9' : ''} ${
              error
                ? 'border-[var(--fb-status-error)]'
                : 'border-[var(--fb-border-strong)] hover:border-[var(--fb-text-muted)]'
            } ${className}`}
            {...props}
          />

          {iconRight && (
            <div className="absolute right-3 flex flex-shrink-0 items-center text-[var(--fb-text-muted)]">
              {iconRight}
            </div>
          )}
        </div>

        {error ? (
          <p className="text-[11px] font-medium text-[var(--fb-status-error)]">{error}</p>
        ) : helperText ? (
          <p className="text-[11px] text-[var(--fb-text-secondary)]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

ConsoleInput.displayName = 'ConsoleInput';

export interface ConsoleSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const ConsoleSelect = React.forwardRef<HTMLSelectElement, ConsoleSelectProps>(
  ({ label, helperText, error, children, className = '', id, ...props }, ref) => {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-medium text-[var(--fb-text-secondary)]"
          >
            {label}
            {props.required && <span className="ml-0.5 text-[var(--fb-status-error)]">*</span>}
          </label>
        )}

        <select
          id={selectId}
          ref={ref}
          className={`h-10 w-full rounded-lg border bg-[var(--fb-bg-surface)] px-3 text-sm text-[var(--fb-text-primary)] transition-[border-color,box-shadow] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fb-primary-border)] disabled:cursor-not-allowed disabled:opacity-60 ${
            error
              ? 'border-[var(--fb-status-error)]'
              : 'border-[var(--fb-border-strong)] hover:border-[var(--fb-text-muted)]'
          } ${className}`}
          {...props}
        >
          {children}
        </select>

        {error ? (
          <p className="text-[11px] font-medium text-[var(--fb-status-error)]">{error}</p>
        ) : helperText ? (
          <p className="text-[11px] text-[var(--fb-text-secondary)]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

ConsoleSelect.displayName = 'ConsoleSelect';
