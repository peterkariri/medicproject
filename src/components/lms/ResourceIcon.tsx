import { Icon, type IconName } from '@/components/ui/Icon';
import type { ResourceView } from '@/lib/lms';

const ICONS: Record<ResourceView['provider'], IconName> = {
  pdf: 'picture_as_pdf',
  youtube: 'play_circle',
  vimeo: 'play_circle',
  drive: 'folder_shared',
  web: 'link',
};

const LABELS: Record<ResourceView['provider'], string> = {
  pdf: 'PDF',
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  drive: 'Google Drive',
  web: 'Link',
};

export function ResourceIcon({ resource }: { resource: Pick<ResourceView, 'provider'> }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-container text-primary">
      <Icon name={ICONS[resource.provider]} size={20} />
    </span>
  );
}

export function resourceMeta(resource: ResourceView): string {
  if (resource.kind === 'pdf') {
    const bytes = resource.fileSize ?? 0;
    const size = !bytes
      ? ''
      : bytes < 1024 * 1024
        ? ` · ${Math.max(1, Math.round(bytes / 1024))} KB`
        : ` · ${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `PDF${size}`;
  }
  return LABELS[resource.provider];
}
