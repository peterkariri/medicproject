import type { Metadata } from 'next';
import { LearningPath } from '@/components/lms/LearningPath';
import { MentorTrack, TrackBuilder } from '@/components/lms/ModuleBuilder';
import { PageHeader } from '@/components/ui/PageHeader';
import { requireRole } from '@/lib/auth/session';
import { adminView, menteeView, mentorView } from '@/lib/lms';

export const metadata: Metadata = { title: 'Learning tracks' };

/**
 * Learning tracks, under Career Roadmap: two of them, General and WMW. Admins
 * build them, PFs read them, mentors follow their own SYPs through theirs, and an SYP works
 * through the track of the form they came through. Everything shown is the
 * caller's own; there is no id in the URL to change.
 */
export default async function LearningPage() {
  const auth = await requireRole(['mentor', 'mentee', 'coordinator', 'admin']);
  const readOnly = auth.impersonating;

  if (auth.role === 'admin') {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Learning tracks"
          description="Two tracks, General mentorship and WMW. Build each one in modules of PDFs and links to videos or pages. SYPs work through their own track in order."
        />
        <TrackBuilder view={adminView()} readOnly={readOnly} />
      </div>
    );
  }

  if (auth.role === 'coordinator') {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Learning tracks"
          description="The modules every SYP works through, General mentorship and WMW, with each resource and its note. Mentor stats shows how far each group has got."
        />
        <TrackBuilder view={adminView()} readOnly readOnlyNote="Read only: the programme admins build the tracks." />
      </div>
    );
  }

  if (auth.role === 'mentor') {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Learning track"
          description="Where each of your SYPs is on their track. Each module opens once the one before it is done; you can open one early or sign it off."
        />
        <MentorTrack view={mentorView(auth.user.id)} readOnly={readOnly} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Learning path"
        description="The modules of your track. Open each resource and tick it off; finishing a module opens the next."
      />
      <LearningPath path={menteeView(auth.user.id)} readOnly={readOnly} />
    </div>
  );
}
