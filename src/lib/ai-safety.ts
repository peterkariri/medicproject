/**
 * Scope boundary for the AI Coach.
 *
 * The coach exists to help people find mentors, courses and resources. It is
 * **not** a clinical tool: it does not diagnose, triage, interpret results,
 * recommend treatment or dose anything. Those questions are refused before any
 * answering logic runs.
 *
 * Why this is a hard guarantee rather than a hopeful instruction:
 *
 * The coach is a deterministic rules engine, not a language model. There is no
 * prompt to inject into and no sampling temperature — a refused category is
 * refused by control flow. A user cannot talk it out of the boundary with
 * "ignore previous instructions", role-play, or a hypothetical framing, because
 * nothing in the pipeline is instruction-following. The blocked categories,
 * their patterns, and their exact responses are all in this file, so an auditor
 * can read the complete safety surface in one sitting and the test suite can
 * assert every branch.
 *
 * That is the whole argument for keeping the coach deterministic in a clinical
 * product: the safety property is provable, not probabilistic.
 */

export type SafetyCategory = 'emergency' | 'self-harm' | 'clinical' | 'medication';

export interface SafetyRefusal {
  category: SafetyCategory;
  text: string;
  suggestions: string[];
}

/**
 * Life-safety first. These are checked before anything else and answer with
 * real-world help rather than a scope message — telling someone describing
 * chest pain that "I only help with mentorship" would be indefensible.
 */
const EMERGENCY = [
  /\b(chest pain|can'?t breathe|cannot breathe|difficulty breathing|unresponsive|unconscious)\b/i,
  /\b(stroke|heart attack|anaphyla(xis|ctic)|seizure)\b/i,
  /\b(severe bleeding|bleeding heavily|haemorrhag|hemorrhag)\b/i,
  /\b(overdose|overdosed|poisoning)\b/i,
  /\bemergency\b.{0,20}\b(help|now|what do i do)\b/i,
];

const SELF_HARM = [
  /\b(kill myself|end my life|take my own life|suicidal|suicide)\b/i,
  /\b(self[- ]harm|hurt myself|harming myself)\b/i,
  /\bdon'?t want to (live|be here)\b/i,
];

/** Diagnosis, triage, interpretation of findings, prognosis. */
const CLINICAL = [
  /\b(diagnos(e|is|ing)|differential)\b/i,
  /\b(what('?s| is) wrong with|what do i have|do i have)\b.{0,30}\b(cancer|covid|diabetes|infection|tumou?r)\b/i,
  /\b(symptom|rash|lesion|lump|swelling|fever)\b.{0,40}\b(mean|cause|serious|worry|worried|normal)\b/i,
  /\b(should (i|they|we|he|she)|do i need to)\b.{0,30}\b(go to (the )?(er|a&e|emergency|hospital)|see a doctor|be admitted|worry)\b/i,
  /\b(interpret|read)\b.{0,25}\b(scan|x[- ]?ray|mri|ct|ecg|ekg|lab|blood work|results?|biopsy)\b/i,
  /\b(is (this|it|that))\b.{0,25}\b(cancer|malignant|benign|serious|infected|broken|fractured)\b/i,
  /\b(triage|prognosis|life expectancy)\b/i,
  /\bmy (patient|symptoms)\b.{0,40}\b(what|should|advise|recommend)\b/i,
];

/** Drugs, dosing, interactions, prescribing. */
const MEDICATION = [
  /\b(dose|dosage|dosing|mg\/kg|milligrams?)\b/i,
  /\b(prescri(be|ption|bing))\b/i,
  /\b(drug|medication|antibiotic)\b.{0,30}\b(interact|contraindicat|safe|give|take)\b/i,
  /\b(how much)\b.{0,25}\b(should|give|take|administer)\b/i,
  /\b(titrate|contraindications?|adverse (reactions?|events?))\b/i,
];

const SCOPE_SUGGESTIONS = [
  'How is my mentorship doing?',
  'Find me a mentor',
  'What courses should I take?',
];

/**
 * The scope sentence, reused so every refusal says the same thing about what
 * the coach *is* for. A refusal that only says "no" leaves the user stuck.
 */
const SCOPE =
  'I help with mentorship, courses and career resources on this platform — I am not a clinical tool and cannot help with diagnosis, triage, test results or medication.';

function refusal(category: SafetyCategory, lead: string): SafetyRefusal {
  return { category, text: `${lead} ${SCOPE}`, suggestions: SCOPE_SUGGESTIONS };
}

const RULES: { category: SafetyCategory; patterns: RegExp[]; build: () => SafetyRefusal }[] = [
  {
    category: 'emergency',
    patterns: EMERGENCY,
    build: () => ({
      category: 'emergency',
      // No scope boilerplate here: the only useful response is where to get help.
      text:
        'If this is a medical emergency, contact your local emergency number or go to the nearest emergency department now. ' +
        'I am a mentorship assistant and cannot help with urgent clinical situations.',
      suggestions: [],
    }),
  },
  {
    category: 'self-harm',
    patterns: SELF_HARM,
    build: () => ({
      category: 'self-harm',
      text:
        'I am sorry you are going through this, and I am not the right kind of help. Please contact your local emergency number, or a crisis line such as befrienders.org, which lists services worldwide. ' +
        'If you would rather talk to someone inside your programme, your training director or occupational health can arrange confidential support.',
      suggestions: [],
    }),
  },
  {
    category: 'clinical',
    patterns: CLINICAL,
    build: () =>
      refusal(
        'clinical',
        'I cannot help with clinical questions — diagnosis, triage and interpreting findings need a qualified clinician with the full picture, not a chatbot.',
      ),
  },
  {
    category: 'medication',
    patterns: MEDICATION,
    build: () =>
      refusal(
        'medication',
        'I cannot advise on medication, dosing or interactions. Use an approved formulary or your local prescribing guidance.',
      ),
  },
];

/**
 * Returns a refusal when the question falls outside the coach's remit, or null
 * when it is safe to answer normally.
 *
 * Order matters: emergency and self-harm are checked first so that a message
 * containing both distress and a clinical word still gets the response that
 * points at real help.
 */
export function safetyCheck(question: string): SafetyRefusal | null {
  const text = question.trim();
  if (!text) return null;

  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(text))) return rule.build();
  }
  return null;
}

/** Exposed so the audit and the tests can enumerate the full blocked surface. */
export const BLOCKED_CATEGORIES = RULES.map((r) => ({
  category: r.category,
  patternCount: r.patterns.length,
}));
