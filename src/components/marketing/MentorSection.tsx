'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Reveal } from './Reveal';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { PHOTOS, type Photo } from '@/lib/photos';
import { COHORT, longDate } from '@/lib/site';

interface PathwayStep {
  title: string;
  caption: string;
  photo: Photo;
}

/*
 * The real cohort calendar, read from COHORT — not a generic funnel. These
 * steps used to include an interview and "two onboarding sessions" the
 * programme doesn't run, and said matching uses time zone, which the engine
 * gives no weight.
 */
const MENTOR_STEPS: PathwayStep[] = [
  {
    title: 'Apply',
    get caption() {
      return `Answer the call for applications, open from ${longDate(COHORT.mentorCallOpens)}.`;
    },
    photo: PHOTOS.capabilityHealth,
  },
  {
    title: 'Selection',
    get caption() {
      return `The team reviews applications against its criteria in ${COHORT.matchingMonth}.`;
    },
    photo: PHOTOS.capabilityWorkspace,
  },
  {
    title: 'Match',
    caption: 'Paired with SYPs in other countries by specialty, interests and language — never more than you offered to take.',
    photo: PHOTOS.worldClinicTindouf,
  },
  {
    title: 'Orientation',
    caption: 'A mentors’ orientation mixer on 28 December, before the cohort begins.',
    photo: PHOTOS.cohortCall,
  },
  {
    title: 'Mentor',
    get caption() {
      return `Guide 2–4 SYPs for five months, ${longDate(COHORT.starts)} to ${longDate(COHORT.ends)}.`;
    },
    photo: PHOTOS.communityCare,
  },
];

const SYP_STEPS: PathwayStep[] = [
  {
    title: 'Apply',
    get caption() {
      return `Answer the call for applications from ${longDate(COHORT.menteeCallOpens)} — the general programme or Women Mentoring Women.`;
    },
    photo: PHOTOS.worldYoungDoctor,
  },
  {
    title: 'Selection',
    caption: 'Accepted SYPs receive an acceptance letter and commitment agreement by 15 December.',
    photo: PHOTOS.capabilityRoadmap,
  },
  {
    title: 'Match',
    caption: 'Paired with a mentor in another country by specialty, interests and language.',
    photo: PHOTOS.capabilityMatching,
  },
  {
    title: 'Orientation',
    caption: 'The SYPs’ orientation mixer on 29 December, the day after the mentors’.',
    photo: PHOTOS.voiceCoordinator,
  },
  {
    title: 'Grow',
    get caption() {
      return `Sessions with your mentor and group, a module each month, and a certificate at the closure on ${longDate(COHORT.ends)}.`;
    },
    photo: PHOTOS.ctaTheatre,
  },
];

const MENTOR_FAQ = [
  {
    q: 'What does it mean to be a Mentor?',
    a: 'You guide a group of 2–4 SYPs through a 5-month mentorship, exchange perspectives across borders, and help shape the field’s next generation.',
  },
  {
    q: 'What are the requirements?',
    a: 'At least 5 years of global health work experience, comfort working across cultures and disciplines, and roughly 8 hours a month for the cycle.',
  },
];

const SYP_FAQ = [
  {
    q: 'What does it mean to be an SYP?',
    a: 'Structured access to senior mentors, career advice from people who’ve been where you are, and a platform to start real work.',
  },
  {
    q: 'What’s expected of me?',
    a: 'Genuine engagement with your group, timely attendance, and regular updates to the GHMe team.',
  },
];

export default function MentorSection() {
  const [role, setRole] = useState<'mentor' | 'syp'>('mentor');

  const steps = role === 'mentor' ? MENTOR_STEPS : SYP_STEPS;
  const faqs = role === 'mentor' ? MENTOR_FAQ : SYP_FAQ;

  return (
    <section id="mentor" className="mx-auto w-[99%] max-w-none px-gutter py-16 md:px-container-margin bg-surface-container-low">
      <div>
        <Reveal>
          <div className="text-center">
            <span className="text-label-sm text-secondary font-bold">
              Join the cohort
            </span>
            <h2 className="mt-4 font-display text-[32px] font-bold leading-tight text-primary md:text-[42px]">
              Five months, five steps
            </h2>
          </div>
        </Reveal>

        {/* Role Toggle Switch */}
        <Reveal delay={80}>
          <div className="mt-8 flex justify-center">
            <div className="relative flex w-full max-w-[340px] rounded-full bg-surface p-1 shadow-neumorphic-inset border border-outline-variant/30">
              <div
                className={cn(
                  'absolute top-1 bottom-1 left-1 rounded-full bg-primary shadow-md transition-all duration-500',
                  role === 'mentor' ? 'w-[calc(50%-4px)] translate-x-0' : 'w-[calc(50%-4px)] translate-x-[100%]',
                )}
              />
              <button
                type="button"
                onClick={() => setRole('mentor')}
                className={cn(
                  'relative z-10 flex-1 py-2 text-center text-label-md font-bold rounded-full transition-colors duration-300',
                  role === 'mentor' ? 'text-on-primary' : 'text-on-surface-variant hover:text-primary',
                )}
              >
                For Mentors
              </button>
              <button
                type="button"
                onClick={() => setRole('syp')}
                className={cn(
                  'relative z-10 flex-1 py-2 text-center text-label-md font-bold rounded-full transition-colors duration-300',
                  role === 'syp' ? 'text-on-primary' : 'text-on-surface-variant hover:text-primary',
                )}
              >
                For Mentees (SYP)
              </button>
            </div>
          </div>
        </Reveal>

        {/* Visual journey — a photo per step, one line each, no long-form copy. */}
        <ul className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {steps.map((step, index) => (
            <Reveal key={`${role}-${step.title}`} delay={120 + index * 70}>
              <li className="group overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-ambient">
                <div className="relative aspect-square overflow-hidden">
                  <Image
                    src={step.photo.src}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 50vw, 20vw"
                    className={cn(
                      'object-cover transition-transform duration-500 group-hover:scale-110',
                      step.photo.focal ?? 'object-center',
                    )}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-inverse-surface/70 via-transparent to-transparent" />
                  <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-surface/90 font-display text-label-sm font-bold text-primary">
                    {index + 1}
                  </span>
                  <p className="absolute inset-x-0 bottom-0 p-2.5 font-display text-label-md font-bold text-inverse-on-surface">
                    {step.title}
                  </p>
                </div>
                <p className="p-2.5 text-label-sm leading-snug text-on-surface-variant">
                  {step.caption}
                </p>
              </li>
            </Reveal>
          ))}
        </ul>

        {/* Compact FAQ — two questions, one sentence each, rest lives on /faq. */}
        <div className="mt-14 grid gap-4 sm:grid-cols-2">
          {faqs.map((faq, idx) => (
            <Reveal key={faq.q} delay={idx * 70}>
              <div className="h-full rounded-2xl border border-outline-variant/30 bg-surface p-5">
                <p className="font-display text-label-lg font-bold text-primary">{faq.q}</p>
                <p className="mt-2 text-label-md leading-relaxed text-on-surface-variant">{faq.a}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={140}>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-label-sm">
            <Link href="/faq" className="font-semibold text-primary hover:underline">
              Read the full FAQ →
            </Link>
            <a
              href="https://www.ghmentorships.org/_files/ugd/0ecf07_37fb7feb54b14ccaa57a9e13516e6ca0.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-on-surface-variant hover:text-primary"
            >
              <Icon name="picture_as_pdf" size={16} />
              Mentor factsheet
            </a>
            <a
              href="https://www.ghmentorships.org/_files/ugd/0ecf07_e4f655dd4e0045cf83b60631788891d0.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-on-surface-variant hover:text-primary"
            >
              <Icon name="picture_as_pdf" size={16} />
              SYP factsheet
            </a>
            <Link href="/women-mentoring-women" className="text-on-surface-variant hover:text-primary">
              Women Mentoring Women →
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
