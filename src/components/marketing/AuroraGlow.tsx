/**
 * Two soft, blurred colour blobs for depth behind a solid CTA band.
 *
 * Pure decoration — `aria-hidden`, absolutely positioned, and the parent
 * section must be `relative overflow-hidden` for it to clip correctly. Static
 * (no animation) so it never becomes a distraction or a motion-sickness risk;
 * `prefers-reduced-motion` doesn't even need to be considered because there
 * is nothing moving.
 */
export function AuroraGlow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -left-24 -top-32 h-72 w-72 rounded-full bg-secondary/25 blur-[100px]" />
      <div className="absolute -bottom-32 -right-16 h-80 w-80 rounded-full bg-on-primary/10 blur-[110px]" />
    </div>
  );
}
