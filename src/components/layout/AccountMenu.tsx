'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { ROLE_HOME, ROLE_LABELS } from '@/lib/roles';
import { ROLES, type Person, type Role } from '@/lib/types';

/**
 * Account menu in the sidebar footer.
 *
 * Signing out revokes the server-side session. Console switching is *not* a
 * general capability any more: only an admin sees it, it is an explicit
 * "view as" preview, and the underlying account never changes.
 */
export function AccountMenu({
  role,
  user,
  accountRole,
  accountEmail,
  impersonating,
  availableRoles,
}: {
  role: Role;
  user: Person;
  accountRole: Role;
  accountEmail: string;
  impersonating: boolean;
  /** Roles with at least one real person — previewing an empty role has no identity to show. */
  availableRoles: Role[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { push } = useToast();

  const isAdmin = accountRole === 'admin';

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  async function viewAs(next: Role | null) {
    setOpen(false);
    try {
      await api.put('/api/session', { role: next });
      push(
        next === null
          ? 'Back in your own console'
          : `Previewing the ${ROLE_LABELS[next]} console`,
      );
      startTransition(() => {
        router.push(ROLE_HOME[next ?? accountRole]);
        router.refresh();
      });
    } catch {
      push('Could not switch console', 'error');
    }
  }

  async function signOut() {
    setOpen(false);
    try {
      await api.post('/api/auth/logout');
      startTransition(() => {
        router.push('/login');
        router.refresh();
      });
    } catch {
      push('Could not sign you out', 'error');
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={pending}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-container-high/60"
      >
        <Avatar id={user.id} name={user.name} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-label-md font-bold text-primary">{user.name}</span>
          <span className="block truncate text-label-sm text-on-surface-variant">
            {impersonating ? `Viewing as ${ROLE_LABELS[role]}` : ROLE_LABELS[role]}
          </span>
        </span>
        <Icon
          name="expand_more"
          size={18}
          className={cn('text-on-surface-variant transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="glass-panel absolute bottom-full left-0 z-50 mb-2 w-full animate-slide-up overflow-hidden rounded-xl p-1 shadow-ambient"
        >
          <p className="truncate px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
            {accountEmail}
          </p>

          <Link
            href="/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-high/60 hover:text-primary"
          >
            <Icon name="settings" size={18} />
            Account settings
          </Link>

          {isAdmin && (
            <>
              <p className="mt-1 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                View as
              </p>
              {ROLES.filter((r) => availableRoles.includes(r)).map((r) => (
                <button
                  key={r}
                  type="button"
                  role="menuitemradio"
                  aria-checked={r === role}
                  onClick={() => viewAs(r === accountRole ? null : r)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-label-md transition-colors',
                    r === role
                      ? 'bg-primary-container/10 font-semibold text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-high/60',
                  )}
                >
                  {ROLE_LABELS[r]}
                  {r === role && <Icon name="check" size={16} />}
                </button>
              ))}
            </>
          )}

          {impersonating && (
            <button
              type="button"
              onClick={() => viewAs(null)}
              className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-label-md text-primary transition-colors hover:bg-surface-container-high/60"
            >
              <Icon name="arrow_back" size={18} />
              Return to my console
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={signOut}
            className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-outline-variant/30 px-3 py-2 text-label-md text-error transition-colors hover:bg-error-container/40"
          >
            <Icon name="logout" size={18} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
