import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

export interface ActionMenuItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Draws a hairline above the item — useful before destructive actions. */
  separatorBefore?: boolean;
}

export interface ActionDropdownProps {
  items: ActionMenuItem[];
  label?: string;
  align?: 'left' | 'right';
  className?: string;
}

const MENU_WIDTH = 216;
const ITEM_HEIGHT = 36;

/** Compact contextual action menu rendered in a portal so it is never clipped by table overflow. */
export const ActionDropdown: React.FC<ActionDropdownProps> = ({
  items,
  label = 'Row actions',
  align = 'right',
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
    setPosition(null);
  }, []);

  const openMenu = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuHeight = items.length * ITEM_HEIGHT + 12;
    const rawLeft = align === 'right' ? rect.right - MENU_WIDTH : rect.left;
    const left = Math.max(8, Math.min(rawLeft, window.innerWidth - MENU_WIDTH - 8));
    const top = rect.bottom + menuHeight + 8 > window.innerHeight ? Math.max(8, rect.top - menuHeight - 6) : rect.bottom + 6;
    setPosition({ top, left });
    setIsOpen(true);
  }, [align, items.length]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      closeMenu();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', closeMenu);
    window.addEventListener('scroll', closeMenu, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
    };
  }, [closeMenu, isOpen]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={(event) => {
          event.stopPropagation();
          isOpen ? closeMenu() : openMenu();
        }}
        className={`flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--fb-border)] text-[var(--fb-text-secondary)] transition hover:bg-[var(--fb-bg-app)] hover:text-[var(--fb-text-primary)] ${className}`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {isOpen &&
        position &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            style={{ top: position.top, left: position.left, width: MENU_WIDTH }}
            onClick={(event) => event.stopPropagation()}
            className="fixed z-[70] overflow-hidden rounded-lg border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] py-1 shadow-[var(--fb-shadow-lg)]"
          >
            {items.map((item, index) => (
              <React.Fragment key={`${item.label}-${index}`}>
                {item.separatorBefore && <div className="my-1 border-t border-[var(--fb-border-subtle)]" />}
                <button
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    item.onClick();
                    closeMenu();
                  }}
                  className={`flex h-9 w-full items-center gap-2.5 px-3 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-45 ${
                    item.danger
                      ? 'text-[var(--fb-status-error)] hover:bg-[var(--fb-status-error-bg)]'
                      : 'text-[var(--fb-text-primary)] hover:bg-[var(--fb-bg-app)]'
                  }`}
                >
                  {item.icon && <span className="flex flex-shrink-0 items-center">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </button>
              </React.Fragment>
            ))}
          </div>,
          document.body
        )}
    </>
  );
};
