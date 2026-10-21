import Image from 'next/image';
import type { TeamMember } from './TeamMemberCard';

/**
 * The team page's opening visual: the volunteers themselves, set along an
 * arc like the threads on the homepage globe — instead of a stock photo of
 * strangers. Decorative here (each face is named in the cards below), so the
 * images carry no alt text and the group is hidden from assistive tech.
 */
const SPOTS = [
  { left: '2%', top: '38%', size: 'w-[24%]' },
  { left: '20%', top: '8%', size: 'w-[27%]' },
  { left: '44%', top: '0%', size: 'w-[23%]' },
  { left: '66%', top: '10%', size: 'w-[28%]' },
  { left: '28%', top: '48%', size: 'w-[22%]' },
  { left: '54%', top: '44%', size: 'w-[26%]' },
];

export function TeamFaces({ members }: { members: TeamMember[] }) {
  const faces = members.filter((m) => m.photo).slice(0, SPOTS.length);
  if (!faces.length) return null;

  return (
    <div aria-hidden className="relative mx-auto aspect-[10/7] w-full max-w-[520px]">
      {/* The arc the faces sit along — the globe's thread, drawn large. */}
      <svg viewBox="0 0 100 70" className="absolute inset-0 h-full w-full" fill="none" preserveAspectRatio="none">
        <path d="M2 64 C 18 8, 82 -6, 98 46" stroke="rgb(var(--brand-blue))" strokeOpacity="0.55" strokeWidth="0.5" strokeDasharray="1.2 1.4" />
      </svg>
      {faces.map((m, i) => {
        const spot = SPOTS[i]!;
        return (
          <div
            key={m.name}
            className={`absolute aspect-square ${spot.size} overflow-hidden rounded-full shadow-ambient-lg ring-4 ring-surface transition-transform duration-500 hover:scale-105 motion-reduce:transition-none`}
            style={{ left: spot.left, top: spot.top }}
          >
            <Image src={m.photo!} alt="" fill sizes="160px" className="object-cover object-[50%_30%]" />
          </div>
        );
      })}
    </div>
  );
}
