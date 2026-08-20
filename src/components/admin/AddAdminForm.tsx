'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api-client';

/**
 * The only way another platform admin gets created. Deliberately not on the
 * public signup form — `role: 'admin'` there would let anyone self-grant
 * platform-wide access. This lives behind the admin console instead, so
 * creating one always means an existing admin vouched for it.
 */
export function AddAdminForm() {
  const [open, setOpen] = useState(false);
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
      await api.post('/api/admin/create-admin', { name: name.trim(), email: email.trim(), password });
      push(`${name.trim()} can now sign in as an admin`);
      setName('');
      setEmail('');
      setPassword('');
      setOpen(false);
      startTransition(() => router.refresh());
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not create that admin account', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Icon name="add" size={16} />
        Add administrator
      </Button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Add administrator"
        description="They can sign in immediately with the password you set here."
      >
        <form onSubmit={submit} className="flex flex-col gap-5">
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
              Create admin account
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
