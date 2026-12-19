'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { IconButton } from './Button';
import { Icon } from './Icon';

/**
 * Right-hand floating drawer with a glassmorphic surface — used by the AI Coach
 * and the notification centre. Handles focus trapping, Escape, and scroll lock.
 */

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function Drawer({ open, onClose, title, description, children, footer, className }: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  // Callers pass inline arrows, so onClose changes on every render. Reading it
  // through a ref keeps the open/focus effect from re-running on each keystroke,
  // which used to yank focus out of whatever field was being typed in.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';

    const focusables = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => !el.hasAttribute('disabled'));

    focusables()[0]?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const items = focusables();
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      previouslyFocused.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex justify-end">
      <button
        type="button"
        className="absolute inset-0 animate-fade-in bg-inverse-surface/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-label="Close panel"
        tabIndex={-1}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'glass-panel relative flex h-full w-full max-w-md animate-slide-in-right flex-col shadow-ambient-lg md:rounded-l-3xl',
          className,
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-outline-variant/30 p-6">
          <div>
            <h2 className="text-headline-md text-primary">{title}</h2>
            {description && (
              <p className="mt-1 text-label-md text-on-surface-variant">{description}</p>
            )}
          </div>
          <IconButton label="Close panel" onClick={onClose}>
            <Icon name="close" />
          </IconButton>
        </header>
        <div className="custom-scrollbar flex-1 overflow-y-auto p-6">{children}</div>
        {footer && <div className="border-t border-outline-variant/30 p-4">{footer}</div>}
      </div>
    </div>
  );
}
