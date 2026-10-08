'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Input, Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import { Markdown } from '@/components/marketing/Markdown';
import type { Post } from '@/lib/types';

const BLANK = {
  id: '',
  title: '',
  slug: '',
  excerpt: '',
  body: '',
  coverImage: '',
  tags: '',
};

type Draft = typeof BLANK;

const toDraft = (post: Post): Draft => ({
  id: post.id,
  title: post.title,
  slug: post.slug,
  excerpt: post.excerpt,
  body: post.body,
  coverImage: post.coverImage ?? '',
  tags: post.tags.join(', '),
});

/**
 * Write, preview and publish posts.
 *
 * The preview renders through the same `Markdown` component the public page
 * uses, so what an author checks here is what a reader gets — including a
 * refused `javascript:` link rendering as plain text rather than silently
 * disappearing.
 */
export function PostEditor({ posts }: { posts: Post[] }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { push } = useToast();

  const set = (key: keyof Draft) => (e: { target: { value: string } }) =>
    setDraft((d) => (d ? { ...d, [key]: e.target.value } : d));

  async function save(status: 'draft' | 'published') {
    if (!draft) return;
    if (!draft.title.trim()) return push('Give the post a title first.', 'error');
    if (!draft.body.trim()) return push('The post has no content yet.', 'error');

    setBusy(true);
    const payload = {
      title: draft.title,
      slug: draft.slug || undefined,
      excerpt: draft.excerpt,
      body: draft.body,
      coverImage: draft.coverImage,
      tags: draft.tags.split(',').map((t) => t.trim()).filter(Boolean),
      status,
    };
    try {
      if (draft.id) {
        await api.patch('/api/admin/posts', { id: draft.id, ...payload });
      } else {
        await api.post('/api/admin/posts', payload);
      }
      push(status === 'published' ? 'Post is live.' : 'Draft saved.', 'success');
      setDraft(null);
      setPreview(false);
      router.refresh();
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not save that.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(post: Post) {
    setBusy(true);
    try {
      await api.delete(`/api/admin/posts?id=${encodeURIComponent(post.id)}`);
      push(`"${post.title}" deleted.`, 'success');
      router.refresh();
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not delete that.', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (draft) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-[20px] font-bold text-on-surface">
            {draft.id ? 'Edit post' : 'New post'}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => setPreview((p) => !p)}>
              <Icon name={preview ? 'edit' : 'visibility'} size={16} />
              {preview ? 'Keep writing' : 'Preview'}
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => save('draft')}>
              Save draft
            </Button>
            <Button size="sm" disabled={busy} onClick={() => save('published')}>
              {busy ? 'Working…' : 'Publish'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setDraft(null); setPreview(false); }}>
              Cancel
            </Button>
          </div>
        </div>

        {preview ? (
          <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-6">
            <h3 className="font-display text-[26px] font-bold leading-tight text-primary">
              {draft.title || 'Untitled'}
            </h3>
            <Markdown source={draft.body} />
          </div>
        ) : (
          <>
            <Input label="Title" showLabel value={draft.title} onChange={set('title')} placeholder="What the 2027 cohort taught us" />
            <Input
              label="URL slug"
              showLabel
              value={draft.slug}
              onChange={set('slug')}
              hint="Leave blank to generate one from the title. Changing it on a live post breaks existing links."
              placeholder="what-the-2027-cohort-taught-us"
            />
            <Textarea label="Excerpt" showLabel rows={2} value={draft.excerpt} onChange={set('excerpt')} placeholder="One or two sentences for the index card and search results." />
            <Textarea
              label="Body (Markdown)"
              showLabel
              rows={16}
              value={draft.body}
              onChange={set('body')}
              placeholder={'## A heading\n\nA paragraph with **bold**, *italic* and a [link](https://example.org).\n\n- A list item\n- Another'}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Cover image path" showLabel value={draft.coverImage} onChange={set('coverImage')} placeholder="/images/photos/community-care.jpg" />
              <Input label="Tags" showLabel value={draft.tags} onChange={set('tags')} placeholder="mentorship, equity" />
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-label-md text-on-surface-variant">
          {posts.length === 0
            ? 'No posts yet.'
            : `${posts.length} post${posts.length === 1 ? '' : 's'}, drafts included.`}
        </p>
        <Button size="sm" onClick={() => setDraft({ ...BLANK })}>
          <Icon name="add" size={16} />
          New post
        </Button>
      </div>

      <ul className="flex flex-col gap-2">
        {posts.map((post) => (
          <li
            key={post.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4"
          >
            <div className="min-w-0">
              <p className="text-label-lg font-bold text-on-surface">{post.title}</p>
              <p className="mt-0.5 text-label-sm text-outline">
                /blog/{post.slug} · {post.authorName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone={post.status === 'published' ? 'success' : 'neutral'}>
                {post.status === 'published' ? 'Live' : 'Draft'}
              </Chip>
              <Button size="sm" variant="outline" onClick={() => setDraft(toDraft(post))}>
                Edit
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => remove(post)}>
                Delete
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
