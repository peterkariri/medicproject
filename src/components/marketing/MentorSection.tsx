'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Reveal } from './Reveal';
import { cn } from '@/lib/cn';

interface PathwayStep {
  title: string;
  shortDesc: string;
  longDesc: string;
  icon: React.ReactNode;
}

const MENTOR_STEPS: PathwayStep[] = [
  {
    title: 'Apply',
    shortDesc: 'Submit form & motivation',
    longDesc: 'Complete our annual online application. We will ask you to share your global health background, take a quick 16-personality profile to assist with matching, and write a brief motivation statement. Returning mentors can simply select "Returning Mentor" to fast-track the process.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    title: 'Interview',
    shortDesc: 'Brief virtual conversation',
    longDesc: 'If shortlisted, you will be invited to a brief online interview. This helps the GHMe team align on your mentoring expectations, capacity, and desired focus areas to ensure a mutually beneficial pairing.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
      </svg>
    ),
  },
  {
    title: 'Match',
    shortDesc: 'Algorithmic matching process',
    longDesc: 'We utilize a unique, research-backed matching algorithm refined over 6 years. It weights professional specialties, mentoring goals, skills/qualifications, geographical timezone, working languages, and personality traits to find the most suitable mentees for you.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.907c.961 0 1.371 1.24.588 1.81l-3.97 2.883a1 1 0 00-.364 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.971-2.883a1 1 0 00-1.18 0l-3.97 2.883c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.364-1.118l-3.97-2.883c-.783-.57-.372-1.81.587-1.81h4.907a1 1 0 00.95-.69l1.519-4.674z" />
      </svg>
    ),
  },
  {
    title: 'Train',
    shortDesc: 'Mentor training sessions',
    longDesc: 'Participate in the GHMe virtual onboarding. This includes 2 interactive training sessions and selected readings on mentorship strategies, giving you the frameworks to establish a supportive environment and handle cross-cultural communication.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
  },
  {
    title: 'Mentor',
    shortDesc: '5-month guided cycle',
    longDesc: 'Advise a group of 2-4 Students and Young Professionals (SYPs) for at least 8 hours a month. Utilize GHMe monthly modules to guide career roadmaps, initiate collaborative research, and shape the next generation of global health leaders.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
      </svg>
    ),
  },
];

const SYP_STEPS: PathwayStep[] = [
  {
    title: 'Apply',
    shortDesc: 'Select WMW or General',
    longDesc: 'Apply annually for our 5-month mentoring cohorts: the General (Mixed-gender) Program or the Women Mentoring Women (WMW) Campaign. Share details about your global health background, career goals, and write a focused motivation statement.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 00-2 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
      </svg>
    ),
  },
  {
    title: 'Match',
    shortDesc: 'Profile-based matching',
    longDesc: 'Our algorithm processes your interests, timezone, language, and goals against our selected Mentor pool to find the most suitable match. Due to our cohort capacity limits, we accept a focused number of high-match pairings.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    title: 'Meet',
    shortDesc: 'Co-create the safe space',
    longDesc: 'Engage with your mentor and peer group in timely, scheduled online meetings. Build a positive, encouraging atmosphere, respect time constraints, and use the GHMe platform modules to keep discussions highly relevant.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    title: 'Grow',
    shortDesc: 'Network & career advice',
    longDesc: 'Receive practical advice from experienced global health experts who have been in your position. Discuss career pathways, learn how to handle hurdles, and network with senior practitioners across borders.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
      </svg>
    ),
  },
  {
    title: 'Impact',
    shortDesc: 'Collaborate & build projects',
    longDesc: 'Take ownership of your learning. GHMe provides the launchpad to initiate international research groups, launch collaborative projects, publish research, and set up solutions for global health challenges.',
    icon: (
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 9.172V5L8 4z" />
      </svg>
    ),
  },
];

const MENTOR_FAQ = [
  {
    q: 'What does it mean to be a Mentor?',
    a: (
      <div className="space-y-3">
        <blockquote className="border-l-4 border-secondary/40 pl-4 italic text-on-surface-variant my-2">
          “Tell me and I forget, teach me and I may remember, involve me and I learn.” — Benjamin Franklin
        </blockquote>
        <p>By becoming a GHMe certified Mentor, you will:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Advise a group of 2-4 Students and Young Professionals (SYPs) through a 5-month facilitated mentorship program.</li>
          <li>Engage in professional networking with global health practitioners across the globe.</li>
          <li>Participate in an exchange of new ideas and fresh viewpoints within your group and across the GHMe program.</li>
          <li>Gain an opportunity to recruit young, talented interns or employees, whom you can train for specific projects.</li>
          <li>Bring alternative, fresh viewpoints to global health challenges from energetic students.</li>
          <li>Initiate research groups, project teams, and innovative interventions with younger colleagues and peers.</li>
        </ul>
      </div>
    ),
  },
  {
    q: 'Why should I join as a Mentor / What are the requirements?',
    a: (
      <div className="space-y-3">
        <p>We invite established global health experts to join our platform. We look for individuals who:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Are global health professionals with at least 5 years of working experience.</li>
          <li>Are qualified and knowledgeable in their fields of expertise and academic specialties.</li>
          <li>Are active listeners and effective communicators.</li>
          <li>Are comfortable working with SYPs from different cultural contexts and disciplines.</li>
          <li>Can commit to mentoring a group of 2-3 SYPs for at least 8 hours a month over the 5-month cohort cycle.</li>
          <li>Can participate in GHMe&apos;s online training (2 virtual sessions and independent readings).</li>
          <li>Are ready to take ownership of the mentoring process by inputting their own personality and style.</li>
        </ul>
      </div>
    ),
  },
  {
    q: 'How will I be matched with mentees?',
    a: (
      <p>
        A successful mentoring relationship is a two-way street. To ensure the best matches, the GHMe matching engine utilizes a unique algorithm that weights factors including: professional interest areas, desired mentoring goals, current skills and qualifications, geographical location (timezone alignment), working language proficiencies, and personality profile indicators. This methodology is refined based on 6 years of operational cycles and academic research.
      </p>
    ),
  },
];

const SYP_FAQ = [
  {
    q: 'What does it mean to be an SYP (Mentee)?',
    a: (
      <div className="space-y-3">
        <p>Being accepted as a Student or Young Professional (SYP) provides a catalyst for your global health career:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>An opportunity to boost your global health career by networking with experienced senior colleagues and peers.</li>
          <li>Learn from leaders about current challenges, opportunities, and trends in the global health space.</li>
          <li>Get direct, tailored career advice from mentors who have successfully navigated paths before you.</li>
          <li>Develop partnerships to work on real-world global health projects, research, and interventions.</li>
          <li>Build skills that make you highly competitive in the international health job market.</li>
        </ul>
      </div>
    ),
  },
  {
    q: 'What is expected of me as an SYP?',
    a: (
      <div className="space-y-3">
        <p>To maintain a high-quality environment, SYPs are expected to:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Be genuinely interested in the global health field.</li>
          <li>Engage their SYP-Mentor group in regular and productive conversations.</li>
          <li>Attend meetings in a timely, professional manner and anticipate potential timezone constraints when scheduling.</li>
          <li>Provide milestone and feedback updates to the GHMe coordination team.</li>
          <li>Create a supportive, positive, and encouraging atmosphere inside the group.</li>
        </ul>
      </div>
    ),
  },
  {
    q: 'Why should I join and how is selection done?',
    a: (
      <p>
        GHMe accepts SYPs from extremely diverse backgrounds. Each year we receive hundreds of applications and match them using our specialized engine. While applying, please be focused, comprehensive, and realistic in your motivation answers — for instance, rather than just stating you did &quot;volunteer work,&quot; provide details about your specific role, context, and accomplishments.
      </p>
    ),
  },
];

export default function MentorSection() {
  const [role, setRole] = useState<'mentor' | 'syp'>('mentor');
  const [activeStep, setActiveStep] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const steps = role === 'mentor' ? MENTOR_STEPS : SYP_STEPS;
  const faqs = role === 'mentor' ? MENTOR_FAQ : SYP_FAQ;

  const handleRoleChange = (newRole: 'mentor' | 'syp') => {
    setRole(newRole);
    setActiveStep(0);
    setOpenFaq(null);
  };

  return (
    <section id="mentor" className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin bg-surface-container-low overflow-hidden">
      <div className="mx-auto max-w-4xl">
        <Reveal>
          <div className="text-center">
            <span className="text-label-sm uppercase tracking-[0.2em] text-secondary font-bold">
              Join the cohort
            </span>
            <h2 className="mt-4 font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
              Want to participate in GHMe?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-body-md text-on-surface-variant">
              Applications for the 2025 cycle are currently closed. Join our mailing list or follow us on social media for updates on the next campaign!
            </p>
          </div>
        </Reveal>

        {/* Role Toggle Switch (Neumorphic & Slide animation) */}
        <Reveal delay={80}>
          <div className="mt-10 flex justify-center">
            <div className="relative flex w-full max-w-[340px] rounded-full bg-surface p-1 shadow-neumorphic-inset border border-outline-variant/30">
              {/* Sliding Active Background */}
              <div
                className={cn(
                  'absolute top-1 bottom-1 left-1 rounded-full bg-primary shadow-md transition-all duration-500 cubic-bezier(0.175, 0.885, 0.32, 1.175)',
                  role === 'mentor' ? 'w-[calc(50%-4px)] translate-x-0' : 'w-[calc(50%-4px)] translate-x-[100%]'
                )}
              />
              <button
                type="button"
                onClick={() => handleRoleChange('mentor')}
                className={cn(
                  'relative z-10 flex-1 py-2 text-center text-label-md font-bold rounded-full transition-colors duration-300',
                  role === 'mentor' ? 'text-on-primary' : 'text-on-surface-variant hover:text-primary'
                )}
              >
                For Mentors
              </button>
              <button
                type="button"
                onClick={() => handleRoleChange('syp')}
                className={cn(
                  'relative z-10 flex-1 py-2 text-center text-label-md font-bold rounded-full transition-colors duration-300',
                  role === 'syp' ? 'text-on-primary' : 'text-on-surface-variant hover:text-primary'
                )}
              >
                For Mentees (SYP)
              </button>
            </div>
          </div>
        </Reveal>

        {/* Pathway InfoGraphic / Timeline */}
        <div className="mt-14 relative">
          <Reveal delay={120}>
            {/* Timeline connectors */}
            <div className="absolute top-[32px] left-8 right-8 h-0.5 bg-outline-variant/30 hidden md:block" />
            
            <div className="grid grid-cols-1 md:grid-cols-5 gap-6 relative z-10">
              {steps.map((step, idx) => {
                const isActive = activeStep === idx;
                return (
                  <button
                    key={`${role}-${step.title}-${idx}`}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className="flex md:flex-col items-center gap-4 md:gap-3 group focus:outline-none text-left md:text-center"
                  >
                    {/* Circle Node */}
                    <div
                      className={cn(
                        'w-16 h-16 rounded-full flex items-center justify-center border-2 transition-all duration-300 relative',
                        isActive
                          ? 'bg-primary border-primary text-on-primary shadow-neumorphic scale-110'
                          : 'bg-surface border-outline-variant/40 text-on-surface-variant hover:border-primary hover:text-primary'
                      )}
                    >
                      {/* Bouncing Pulse for Active Node */}
                      {isActive && (
                        <span className="absolute inset-0 rounded-full border-2 border-primary animate-ping opacity-25" />
                      )}
                      <div className="transition-transform duration-300 group-hover:scale-110">
                        {step.icon}
                      </div>
                    </div>

                    {/* Step Label details */}
                    <div>
                      <h4 className={cn(
                        'font-display text-label-lg font-bold transition-colors duration-300',
                        isActive ? 'text-primary' : 'text-on-surface-variant group-hover:text-primary'
                      )}>
                        {idx + 1}. {step.title}
                      </h4>
                      <p className="text-label-sm text-outline hidden md:block mt-1 font-normal line-clamp-1">
                        {step.shortDesc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </Reveal>

          {/* Details Display Card (Glassmorphic & Neumorphic blend) */}
          <div className="mt-10">
            <Reveal delay={180}>
              <div className="glass-panel rounded-3xl p-6 md:p-8 shadow-neumorphic relative overflow-hidden min-h-[220px]">
                {/* Light reflection effect */}
                <div className="absolute -right-24 -top-24 h-48 w-48 rounded-full bg-secondary-container/10 blur-2xl pointer-events-none" />
                
                {/* Key triggers animations when role or step changes */}
                <div key={`${role}-${activeStep}`} className="animate-fade-in-slide space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary-container text-label-md font-bold text-on-secondary-container">
                      {activeStep + 1}
                    </span>
                    <h3 className="font-display text-headline-sm font-bold text-primary">
                      {(steps[activeStep]?.title || '')} Stage
                    </h3>
                  </div>
                  <p className="text-body-md text-on-surface-variant leading-relaxed">
                    {steps[activeStep]?.longDesc || ''}
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </div>

        {/* WMW / Partnership Banner Callout */}
        <Reveal delay={200}>
          <div className="mt-12 p-6 rounded-2xl border border-outline-variant/30 bg-surface/50 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <span className="text-2xl mt-0.5" role="img" aria-label="partnership">🤝</span>
              <div>
                <h4 className="font-display text-body-lg font-bold text-primary">
                  Women Mentoring Women (WMW) Campaign
                </h4>
                <p className="mt-1 text-label-md text-on-surface-variant max-w-xl">
                  Featuring cohorts run in active cooperation with our chapters: <span className="font-semibold text-secondary">Women in Global Health (WGH) Finland</span> and <span className="font-semibold text-secondary">WGH India</span>.
                </p>
              </div>
            </div>
            <a
              href="https://www.womeningh.org/wgh-finland"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-2 rounded-full border border-outline px-5 py-2 text-label-sm font-bold text-on-surface-variant hover:bg-surface-container-high hover:text-primary transition-colors"
            >
              WGH Finland Site
              <span>↗</span>
            </a>
          </div>
        </Reveal>

        {/* Accordion / FAQ Section */}
        <div className="mt-16">
          <Reveal>
            <h3 className="text-center font-display text-body-xl font-bold text-primary mb-8">
              Frequently Asked Questions & Requirements
            </h3>
          </Reveal>

          <div className="space-y-4">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <Reveal key={faq.q} delay={idx * 60}>
                  <div className="border border-outline-variant/40 rounded-2xl bg-surface/65 overflow-hidden transition-all duration-300 hover:shadow-sm">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between p-5 text-left font-display text-body-md font-bold text-primary focus:outline-none"
                    >
                      <span>{faq.q}</span>
                      <span
                        className={cn(
                          'material-symbols-outlined text-outline shrink-0 transition-transform duration-300 ml-4',
                          isOpen && 'rotate-180'
                        )}
                      >
                        expand_more
                      </span>
                    </button>

                    {/* Height transitions using native animate-to-intrinsic-sizes */}
                    <div
                      className={cn(
                        'transition-all duration-300 ease-out overflow-hidden',
                        isOpen ? 'h-auto border-t border-outline-variant/30' : 'h-0'
                      )}
                    >
                      <div className="p-5 text-label-md text-on-surface-variant leading-relaxed">
                        {faq.a}
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>

        {/* Factsheet Downloads callout */}
        <Reveal delay={240}>
          <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="glass-panel p-6 rounded-3xl shadow-neumorphic border border-outline-variant/30 hover:border-primary/30 transition-colors flex flex-col justify-between">
              <div>
                <span className="text-secondary font-bold text-label-sm uppercase tracking-wider">
                  Mentor Factsheet
                </span>
                <h4 className="font-display text-body-lg font-bold text-primary mt-2">
                  Expectations & Standards
                </h4>
                <p className="mt-2 text-label-sm text-on-surface-variant">
                  Download the official factsheet containing guidelines, module schedules, and criteria definitions for certified mentors.
                </p>
              </div>
              <a
                href="https://www.ghmentorships.org/_files/ugd/0ecf07_37fb7feb54b14ccaa57a9e13516e6ca0.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-label-sm font-bold text-on-primary hover:bg-primary-container transition-colors"
              >
                Download Factsheet PDF
                <span aria-hidden>↓</span>
              </a>
            </div>

            <div className="glass-panel p-6 rounded-3xl shadow-neumorphic border border-outline-variant/30 hover:border-primary/30 transition-colors flex flex-col justify-between">
              <div>
                <span className="text-secondary font-bold text-label-sm uppercase tracking-wider">
                  SYP Factsheet
                </span>
                <h4 className="font-display text-body-lg font-bold text-primary mt-2">
                  Mentee Guidelines & Goals
                </h4>
                <p className="mt-2 text-label-sm text-on-surface-variant">
                  Download the student and young professional factsheet outlining cycle timelines, eligibility, and program expectations.
                </p>
              </div>
              <a
                href="https://www.ghmentorships.org/_files/ugd/0ecf07_e4f655dd4e0045cf83b60631788891d0.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-label-sm font-bold text-on-primary hover:bg-primary-container transition-colors"
              >
                Download Factsheet PDF
                <span aria-hidden>↓</span>
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
