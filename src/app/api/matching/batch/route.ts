import { ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import {
  approveMatch,
  getMentorships,
  getPeopleByRole,
  getCurrentMentorshipForMentee,
  getPerson,
  homeProgramme,
} from '@/lib/db';
import { rankMentors, sortByApplicationOrder } from '@/lib/matching';

export const POST = withStore(async (request: Request) => {
  const auth = await guard('matching.approve');
  if (!auth.ok) return auth.response;

  const limited = rateLimit(request, LIMITS.matchingRun, 'matching-batch', auth.auth.account.id);
  if (limited) return limited;

  // An admin with no programme matches in the one the mentors and SYPs are in;
  // their own (none) would hold nobody.
  const scope = homeProgramme(auth.auth.user);
  // Blocked people are neither matched nor given a mentee.
  const mentors = getPeopleByRole(scope, 'mentor').filter((p) => !p.blockedAt);
  const allMentees = getPeopleByRole(scope, 'mentee').filter((p) => !p.blockedAt);

  // Unpaired mentees, in strict application-queue order — see
  // `sortByApplicationOrder()` for why this can't just be array/query order.
  const unpairedMentees = sortByApplicationOrder(allMentees.filter((m) => !getCurrentMentorshipForMentee(m.id)));

  // An empty queue is a normal outcome, not a client error — surfacing it as
  // a 400 forced the UI to render "nothing to match" as a red error toast.
  if (unpairedMentees.length === 0) {
    return ok({ matchedCount: 0, remainingUnpaired: 0, matches: [] });
  }

  const batchResults: {
    menteeName: string;
    mentorName: string;
    score: number;
    mentorshipId: string;
  }[] = [];

  // Track mentor workloads dynamically as we approve matches in FIFO queue order
  let currentMentorships = getMentorships(scope);

  for (const mentee of unpairedMentees) {
    // Re-rank available mentors considering updated workloads
    const recommendations = rankMentors(mentee, mentors, currentMentorships, 1);
    const topMatch = recommendations[0];

    if (topMatch && topMatch.mentorId) {
      const mentor = getPerson(topMatch.mentorId);
      if (mentor) {
        // Approve match
        const res = await approveMatch(mentee.id, mentor.id, topMatch.score, {
          decidedBy: auth.auth.user.id,
        });

        if (res.ok) {
          batchResults.push({
            menteeName: mentee.name,
            mentorName: mentor.name,
            score: topMatch.score,
            mentorshipId: res.mentorship.id,
          });

          // Update live mentorships list for next iteration in queue
          currentMentorships = getMentorships(scope);
        }
      }
    }
  }

  return ok({
    matchedCount: batchResults.length,
    remainingUnpaired: unpairedMentees.length - batchResults.length,
    matches: batchResults,
  });
});
