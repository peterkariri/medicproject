'use client';

import Link from 'next/link';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Buttons per the design system: Navy primary, slate ghost secondary,
 * outlined tertiary, all on `rounded-lg` for a precise, tool-like feel.
 */

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'inverse';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  /**
   * Indigo on light, pale teal on dark. This used to be white text on the
   * logo's teal, which measures 2.5:1 — below the 4.5:1 normal text needs —
   * on every primary button in the light theme. The teal only carries text
   * on the dark surface, so the button follows the theme's primary instead.
   */
  primary: 'bg-primary text-on-primary hover:bg-primary-container shadow-sm',
  /**
   * The coral of the logo's "Me": the one action that matters most on a page —
   * usually applying. Deepened to #C9372F on light so white text reaches 5.2:1;
   * on dark it is #F0645C carrying the indigo night (5.4:1).
   */
  accent: 'bg-tertiary text-on-tertiary hover:bg-tertiary/90 shadow-sm',
  /**
   * For buttons sitting on a filled `bg-primary` surface — the closing CTA and
   * the footer. This has to be a variant rather than a `className` override:
   * `bg-on-primary` and the default `bg-primary` have equal specificity, so
   * which one wins comes down to their order in the compiled stylesheet, and
   * the override lost — leaving a navy button on a navy band.
   */
  inverse: 'bg-on-primary text-primary hover:bg-on-primary/90 shadow-sm',
  secondary:
    'bg-surface-container text-primary hover:bg-surface-container-high border border-outline-variant/20',
  outline:
    'border border-outline-variant text-on-surface hover:bg-surface-container-high bg-transparent',
  ghost: 'text-on-surface-variant hover:bg-surface-container-high hover:text-primary',
  danger: 'bg-error text-on-error hover:bg-error/90 shadow-sm',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-label-sm gap-1.5',
  md: 'px-4 py-2 text-label-md gap-2',
  lg: 'px-6 py-3 text-label-md gap-2',
};

const BASE =
  'inline-flex items-center justify-center rounded-lg font-medium transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:active:scale-100';

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children?: ReactNode;
}

export interface ButtonProps
  extends CommonProps,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> {
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', fullWidth, className, children, loading, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && 'w-full', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && (
        <span
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden
        />
      )}
      {children}
    </button>
  );
});

export interface LinkButtonProps extends CommonProps {
  href: string;
  'aria-label'?: string;
}

export function LinkButton({
  href,
  variant = 'primary',
  size = 'md',
  fullWidth,
  className,
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      className={cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && 'w-full', className)}
      {...rest}
    >
      {children}
    </Link>
  );
}

/** Square icon-only control — always needs an accessible label. */
export function IconButton({
  label,
  variant = 'ghost',
  className,
  children,
  ...rest
}: Omit<ButtonProps, 'size' | 'fullWidth'> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors',
        VARIANTS[variant],
        variant === 'ghost' && 'border-0',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
