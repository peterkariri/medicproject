import { cn } from '@/lib/cn';

/**
 * Material Symbols wrapper.
 *
 * The font is loaded as an explicit subset (see `ICON_NAMES` and the stylesheet
 * link in `app/layout.tsx`), so only the glyphs the product actually uses are
 * downloaded. Icons are decorative by default and hidden from assistive tech;
 * pass a `label` when the icon is the only content of a control.
 */

/** Every glyph referenced anywhere in the app. Keep alphabetical. */
export const ICON_NAMES = [
  'add',
  'arrow_back',
  'arrow_forward',
  'assignment_late',
  'assignment_turned_in',
  'attach_file',
  'auto_awesome',
  'calendar_month',
  'calendar_today',
  'call_end',
  'check',
  'check_box',
  'check_circle',
  'chevron_right',
  'close',
  'dark_mode',
  'dashboard',
  'diversity_3',
  'donut_large',
  'download',
  'edit',
  'edit_document',
  'edit_note',
  'event',
  'event_busy',
  'expand_more',
  'explore',
  'favorite',
  'filter_list',
  'folder_shared',
  'format_bold',
  'format_list_bulleted',
  'format_quote',
  'forum',
  'group',
  'handshake',
  'help_outline',
  'image',
  'inbox',
  'info',
  'insights',
  'inventory_2',
  'light_mode',
  'local_fire_department',
  'local_hospital',
  'lock',
  'logout',
  'mail',
  'map',
  'menu',
  'menu_book',
  'mic',
  'monitor_heart',
  'more_horiz',
  'more_vert',
  'notifications',
  'open_in_new',
  'person',
  'picture_as_pdf',
  'pie_chart',
  'priority_high',
  'psychology',
  'public',
  'refresh',
  'request_quote',
  'rocket_launch',
  'route',
  'schedule',
  'science',
  'search',
  'send',
  'settings',
  'smart_toy',
  'sort',
  'star',
  'switch_account',
  'table_chart',
  'target',
  'timer',
  'tips_and_updates',
  'trending_up',
  'trophy',
  'tune',
  'video_call',
  'video_camera_front',
  'video_chat',
  'videocam',
  'view_agenda',
  'visibility',
  'visibility_off',
  'warning',
  'work',
  'workspace_premium',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

interface IconProps {
  name: IconName;
  className?: string;
  /** Use the filled optical variant. */
  filled?: boolean;
  /** Accessible name — supply when the icon carries meaning on its own. */
  label?: string;
  size?: number;
}

export function Icon({ name, className, filled, label, size }: IconProps) {
  return (
    <span
      className={cn('material-symbols-outlined shrink-0 leading-none', className)}
      data-fill={filled ? '1' : '0'}
      style={size ? { fontSize: `${size}px` } : undefined}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      translate="no"
    >
      {name}
    </span>
  );
}
