'use client';

import { useEffect, useState } from 'react';
import { IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from './ThemeProvider';

/** Icon toggle for the colour scheme. Renders inert until mounted to avoid SSR mismatch. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && theme === 'dark';

  return (
    <IconButton
      label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={toggle}
      className={className}
      aria-pressed={isDark}
    >
      <Icon name={isDark ? 'light_mode' : 'dark_mode'} />
    </IconButton>
  );
}
