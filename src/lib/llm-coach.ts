// Gemini LLM temporarily disabled for platform copilot pivot.
import {
  getMentorshipsForMentee,
  getMentorshipsForMentor,
  getPerson,
  getMilestones,
  getUpcomingMeetings,
  getWorkspace,
  ALL_PROGRAMMES,
  getAtRiskMentorships,
} from './db';
import { computeHealth } from './health';
import type { Person, Role } from './types';
import { briefingFor } from './ai-coach';

// LLM client intentionally unused while copilot uses rule-based logic.

export interface CoachReply {
  text: string;
  suggestions: string[];
}

function getContext(user: Person, role: Role) {
  const context: any = {
    role,
    name: user.name,
    specialty: user.specialty,
  };

  if (role === 'mentee') {
    const pair = getMentorshipsForMentee(user.id)[0];
    if (pair) {
      context.health = computeHealth(pair);
      context.mentor = getPerson(pair.mentorId)?.name;
      context.milestones = getMilestones(user.id);
      context.nextMeeting = getUpcomingMeetings([pair.id], 1)[0];
      const ws = getWorkspace(pair.id);
      context.openActions = ws?.actionItems.filter(a => !a.done);
      context.agenda = ws?.agenda;
    }
  } else if (role === 'mentor') {
    const pairs = getMentorshipsForMentor(user.id);
    context.mentees = pairs.map(p => ({
      name: getPerson(p.menteeId)?.name,
      health: computeHealth(p),
      nextMeeting: getUpcomingMeetings([p.id], 1)[0],
    }));
  } else {
    context.atRisk = getAtRiskMentorships(ALL_PROGRAMMES).slice(0, 3).map(r => ({
      mentor: getPerson(r.mentorship.mentorId)?.name,
      mentee: getPerson(r.mentorship.menteeId)?.name,
      score: r.health.score,
    }));
  }

  return JSON.stringify(context);
}

/* 
export async function answerLLM(question: string, user: Person, role: Role): Promise<CoachReply> {
  // ... original implementation commented out for safety/pivot
}
*/

export async function answerCopilot(question: string, user: Person, role: Role, currentPath: string = ''): Promise<CoachReply> {
  if (!question.trim()) {
    return {
      text: "I'm your platform copilot. I learn from how you interact with the platform and I'm here to help you navigate every inch of it, from onboarding to daily use. What can I help you find today?",
      suggestions: ["Where is my roadmap?", "How do I schedule a meeting?", "How do I edit my profile?"]
    };
  }

  const q = question.toLowerCase();
  let text = "I'm your platform copilot. I can help you navigate the system, find your mentorship goals, or schedule meetings. What do you need help with?";
  let suggestions = ["How do I schedule a meeting?", "Where is my roadmap?"];

  if (q.includes("schedule") || q.includes("meeting") || q.includes("google meet")) {
    text = "To schedule a meeting, head over to your Workspace. You can add a new session to the Agenda there. For video calls, I recommend using Google Meet (meet.google.com).";
    suggestions = ["Take me to Workspace", "How do I add an action item?"];
  } else if (q.includes("roadmap") || q.includes("goal") || q.includes("milestone")) {
    text = "Your career roadmap and milestones are tracked in the 'Roadmap' tab of your dashboard. You can add new goals and mark them as complete as you progress.";
    suggestions = ["How do I edit a milestone?"];
  } else if (q.includes("onboarding") || q.includes("start") || q.includes("profile")) {
    text = "Welcome to the platform! Your first step should be to fill out your profile and check your assigned mentorship pairings on the Dashboard.";
    suggestions = ["Go to Dashboard"];
  } else if (currentPath.includes('/workspace')) {
     text = "I see you're in the Workspace! This is where you and your mentor/mentee collaborate. You can take notes, add agenda items, and track action items.";
     suggestions = ["How to add an action item?", "How to schedule a meeting?"];
  } else if (q.includes("hi") || q.includes("hello")) {
    text = "Hello! I'm your intelligent platform guide. Based on your current progress, I suggest you check your Workspace for any pending action items.";
    suggestions = ["Show me the Workspace"];
  }

  return { text, suggestions };
}
