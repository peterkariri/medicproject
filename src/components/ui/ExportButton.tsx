import { Icon } from './Icon';
import { cn } from '@/lib/cn';

/**
 * Downloads a CSV built from live state. A plain anchor keeps the browser's own
 * download handling — no client JavaScript involved.
 */
export function ExportButton({
  type,
  label = 'Export Report',
  className,
}: {
  type: 'programme' | 'roster' | 'cv';
  label?: string;
  className?: string;
}) {
  return (
    <a
      href={`/api/export?type=${type}`}
      download
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg border border-outline-variant/60 px-4 py-2 text-label-md text-primary transition-colors hover:bg-surface-container-high',
        className,
      )}
    >
      <Icon name="download" size={18} />
      {label}
    </a>
  );
}
