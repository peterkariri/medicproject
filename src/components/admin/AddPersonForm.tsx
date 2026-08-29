'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Input, Select } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api-client';
import { ROLE_LABELS } from '@/lib/roles';
import { ROLES, type Role } from '@/lib/types';

/**
 * Bootstraps an account for any role, admin included.
 *
 * `admin` is deliberately never a choice on the public signup form — letting
 * anyone self-grant platform-wide access would be a real hole. This is the
 * sanctioned path instead: gated behind the admin console, so creating one
 * always means an existing admin vouched for it.
 *
 * It also covers the roles that *could* self-register but shouldn't have to
 * wait on it — the coordinator who runs the matching engine doesn't need to
 * exist only because someone happened to sign up as one. An admin can seed
 * the roles the platform needs directly.
 */
export function AddPersonForm() {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<Role>('coordinator');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !password) return;
    setSaving(true);
    try {
      await api.post('/api/admin/create-person', {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
      push(`${name.trim()} can now sign in as ${ROLE_LABELS[role]}`);
      setName('');
      setEmail('');
      setPassword('');
      setOpen(false);
      startTransition(() => router.refresh());
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not create that account', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Icon name="add" size={16} />
        Add person
      </Button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Add a person"
        description="They'll sign in with the password you set here, then verify their email with a code — same as any other new account."
      >
        <form onSubmit={submit} className="flex flex-col gap-5">
          <Select
            label="Role"
            showLabel
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            options={ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
          />
          <Input
            label="Full name"
            showLabel
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <Input
            label="Email"
            showLabel
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Temporary password"
            showLabel
            type="password"
            hint="At least 10 characters. Share it with them directly — tell them to change it after signing in."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex gap-2">
            <Button
              type="submit"
              loading={saving}
              disabled={!name.trim() || !email.trim() || password.length < 10}
            >
              Create account
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Drawer>
    </>
  );
}
