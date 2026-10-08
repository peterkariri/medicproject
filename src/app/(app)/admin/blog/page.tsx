import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/session';
import { PostEditor } from '@/components/admin/PostEditor';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { listPosts } from '@/lib/posts';

export const metadata: Metadata = { title: 'Blog' };

export const dynamic = 'force-dynamic';

export default async function AdminBlogPage() {
  await requireRole(['admin']);
  // Drafts included — this is the authoring view, not the public index.
  const posts = await listPosts();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Blog"
        description="Write, preview and publish posts for the public site. Markdown, rendered the same way readers see it."
      />
      <Card>
        <CardHeader size="sm" icon="edit" title="Posts" />
        <div className="mt-4">
          <PostEditor posts={posts} />
        </div>
      </Card>
    </div>
  );
}
