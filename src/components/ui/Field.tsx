'use client';

import { forwardRef, useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';

/**
 * Inputs follow the "minimal" spec: no heavy borders, a bottom rule that
 * darkens and thickens on focus.
 */

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string;
  /** Renders the label visually; otherwise it is available to screen readers only. */
  showLabel?: boolean;
  className?: string;
  wrapperClassName?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, showLabel, className, wrapperClassName, error, hint, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', wrapperClassName)}>
      <label
        htmlFor={inputId}
        className={cn('text-label-sm text-on-surface-variant', !showLabel && 'sr-only')}
      >
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn('input-minimal', error && 'border-error', className)}
        {...rest}
      />
      {hint && !error && (
        <p id={`${inputId}-hint`} className="text-label-sm text-on-surface-variant">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="text-label-sm text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
});

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'type'> {
  label: string;
  className?: string;
  wrapperClassName?: string;
}

export function SearchInput({ label, className, wrapperClassName, id, ...rest }: SearchInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div className={cn('group relative', wrapperClassName)}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <Icon
        name="search"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary"
        size={20}
      />
      <input
        id={inputId}
        type="search"
        className={cn('input-minimal pl-10', className)}
        {...rest}
      />
    </div>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> {
  label: string;
  className?: string;
  labelClassName?: string;
  /** Strikes through the label when checked, per the shared-agenda design. */
  strikeOnCheck?: boolean;
}

export function Checkbox({
  label,
  className,
  labelClassName,
  strikeOnCheck,
  checked,
  ...rest
}: CheckboxProps) {
  return (
    <label className={cn('group flex cursor-pointer items-start gap-3', className)}>
      <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={checked}
          className="peer h-5 w-5 cursor-pointer appearance-none rounded border-2 border-outline-variant bg-transparent transition-colors checked:border-primary checked:bg-primary"
          {...rest}
        />
        <Icon
          name="check"
          size={14}
          className="pointer-events-none absolute font-bold text-on-primary opacity-0 transition-opacity peer-checked:opacity-100"
        />
      </span>
      <span
        className={cn(
          'text-body-md text-on-surface transition-colors group-hover:text-primary',
          strikeOnCheck && checked && 'text-on-surface-variant line-through',
          labelClassName,
        )}
      >
        {label}
      </span>
    </label>
  );
}

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {
  label: string;
  showLabel?: boolean;
  className?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, showLabel, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const textareaId = id ?? autoId;

  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <label
        htmlFor={textareaId}
        className={cn('text-label-sm text-on-surface-variant', !showLabel && 'sr-only')}
      >
        {label}
      </label>
      <textarea
        ref={ref}
        id={textareaId}
        className={cn(
          'w-full flex-1 resize-none rounded-lg border border-outline-variant/40 bg-surface-container-lowest p-4 text-body-md leading-relaxed text-on-surface outline-none transition-colors placeholder:text-outline focus:border-primary',
          className,
        )}
        {...rest}
      />
    </div>
  );
});

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  label: string;
  showLabel?: boolean;
  className?: string;
  options: { value: string; label: string }[];
}

export function Select({ label, showLabel, className, options, id, ...rest }: SelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={selectId}
        className={cn('text-label-sm text-on-surface-variant', !showLabel && 'sr-only')}
      >
        {label}
      </label>
      <select
        id={selectId}
        className={cn(
          'rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 text-label-md text-on-surface outline-none transition-colors focus:border-primary',
          className,
        )}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
