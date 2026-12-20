/** Shared formatting helpers. All dates render in en-GB for consistency. */

const DATE_LOCALE = 'en-GB';

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(DATE_LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(DATE_LOCALE, { day: 'numeric', month: 'short' });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(DATE_LOCALE, { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(iso: string): string {
  return `${formatShortDate(iso)}, ${formatTime(iso)}`;
}

/** "OCT" / "24" pair used by the session list cards. */
export function calendarParts(iso: string): { month: string; day: string } {
  const d = new Date(iso);
  return {
    month: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: String(d.getDate()),
  };
}

export function relativeTime(iso: string, now = Date.now()): string {
  const diff = now - new Date(iso).getTime();
  const mins = Math.round(diff / 60_000);
  if (Math.abs(mins) < 1) return 'just now';
  if (Math.abs(mins) < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return `${days}d ago`;
  return formatShortDate(iso);
}

/** Days + hours remaining, used by the next-session countdown. */
export function countdown(iso: string, now = Date.now()) {
  const ms = Math.max(0, new Date(iso).getTime() - now);
  return {
    days: Math.floor(ms / 86_400_000),
    hours: Math.floor((ms % 86_400_000) / 3_600_000),
    minutes: Math.floor((ms % 3_600_000) / 60_000),
    elapsed: ms === 0,
  };
}

export function dueLabel(iso: string | null, now = Date.now()): { text: string; overdue: boolean } {
  if (!iso) return { text: 'No due date', overdue: false };
  const target = new Date(iso).getTime();
  const days = Math.ceil((target - now) / 86_400_000);
  if (days < 0) return { text: `Overdue by ${Math.abs(days)}d`, overdue: true };
  if (days === 0) return { text: 'Due Today', overdue: true };
  if (days === 1) return { text: 'Due Tomorrow', overdue: false };
  if (days <= 7) return { text: `Due in ${days} days`, overdue: false };
  return { text: `Due ${formatShortDate(iso)}`, overdue: false };
}

export function compactNumber(n: number): string {
  if (Math.abs(n) >= 1000) {
    return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  }
  return String(n);
}

export function initials(name: string): string {
  return name
    .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s*/i, '')
    .replace(/,.*$/, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

export function surname(name: string): string {
  return name.replace(/,.*$/, '').split(/\s+/).filter(Boolean).slice(-1)[0] ?? name;
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** "Amina" from "Amina W. Otieno" or "Dr. Amina Otieno". */
export function firstName(name: string): string {
  const parts = name.replace(/,.*$/, '').split(/\s+/).filter(Boolean);
  const titled = /^(dr|prof|mr|mrs|ms|miss)\.?$/i;
  return parts.find((p) => !titled.test(p)) ?? name;
}
