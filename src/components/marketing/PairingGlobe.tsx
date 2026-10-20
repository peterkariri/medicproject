'use client';

import { useEffect, useRef } from 'react';
import {
  geoDistance,
  geoGraticule10,
  geoInterpolate,
  geoOrthographic,
  geoPath,
  type GeoPermissibleObjects,
} from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology } from 'topojson-specification';

/**
 * The homepage's one orchestrated moment: the Global Health Me globe, drawn in
 * the logo's own language — a teal sphere with white line-work over the
 * continents — turning to face one city after another while an arc draws a
 * mentor in one country to a mentee in another.
 *
 * It is the brand mark come alive and, more to the point, it is what the
 * programme actually does: the matching is borderless, so the arcs always
 * cross a border. The places are real programme countries; no person is
 * named or implied.
 *
 * The sequence is a camera move, not a screensaver — each pair is turned to,
 * drawn, held, then the globe moves on — and it is the only ambient motion on
 * the page. With reduced motion requested it renders a single still frame with
 * every pair already drawn.
 */

type LonLat = [number, number];

/** [longitude, latitude] — d3-geo's order. */
const PLACES: Record<string, LonLat> = {
  Copenhagen: [12.57, 55.68],
  Geneva: [6.14, 46.2],
  London: [-0.13, 51.51],
  Boston: [-71.06, 42.36],
  Toronto: [-79.38, 43.65],
  'Buenos Aires': [-58.38, -34.6],
  Lima: [-77.04, -12.05],
  Lagos: [3.38, 6.52],
  Accra: [-0.19, 5.6],
  Nairobi: [36.82, -1.29],
  Kampala: [32.58, 0.35],
  'Addis Ababa': [38.74, 9.03],
  Kigali: [30.06, -1.95],
  Harare: [31.05, -17.83],
  Lusaka: [28.32, -15.39],
  Cairo: [31.24, 30.04],
  Mumbai: [72.88, 19.08],
  Manila: [120.98, 14.6],
  Yogyakarta: [110.36, -7.8],
};

/** Mentor -> mentee. Every pair crosses a border, as every real pairing may. */
const PAIRS: [string, string][] = [
  ['Geneva', 'Lagos'],
  ['Copenhagen', 'Nairobi'],
  ['Boston', 'Addis Ababa'],
  ['Mumbai', 'Harare'],
  ['London', 'Kampala'],
  ['Toronto', 'Accra'],
  ['Manila', 'Kigali'],
  ['Buenos Aires', 'Lusaka'],
  ['Cairo', 'Yogyakarta'],
  ['Copenhagen', 'Lima'],
];

const TURN_MS = 1500;
const DRAW_MS = 1400;
const HOLD_MS = 900;

const TEAL = '78, 173, 183';
const CORAL = '240, 100, 92';

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** The rotation that puts the midpoint of a pair in front of the camera. */
function facing(a: LonLat, b: LonLat): LonLat {
  const mid = geoInterpolate(a, b)(0.5);
  // Tilt only part of the way, so the poles never swing into view.
  return [-mid[0], -mid[1] * 0.55];
}

/** Interpolates a rotation the short way round the 180° seam. */
function lerpRotation(from: LonLat, to: LonLat, t: number): LonLat {
  let dLon = to[0] - from[0];
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;
  return [from[0] + dLon * t, from[1] + (to[1] - from[1]) * t];
}

export function PairingGlobe({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let frame = 0;
    let visible = true;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let land: GeoPermissibleObjects | null = null;
    const graticule = geoGraticule10();
    const projection = geoOrthographic().clipAngle(90).precision(0.4);
    const path = geoPath(projection, ctx);

    let size = 0;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = canvas!.clientWidth;
      canvas!.width = size * dpr;
      canvas!.height = size * dpr;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      projection.translate([size / 2, size / 2]).scale(size * 0.44);
    }

    // The camera, and where it is in the sequence.
    let pairIndex = 0;
    let phaseStart = 0;
    let rotation: LonLat = facing(PLACES[PAIRS[0]![0]]!, PLACES[PAIRS[0]![1]]!);
    let fromRotation: LonLat = rotation;
    const drawn = new Set<number>();
    let entrance = 0; // 0 → 1 as the globe first arrives

    function render(now: number) {
      const r = projection.scale();
      const c = size / 2;
      ctx!.clearRect(0, 0, size, size);
      projection.rotate([rotation[0], rotation[1]]);
      ctx!.globalAlpha = entrance;

      // Atmosphere: a soft teal halo, so the sphere sits in the night rather
      // than on it.
      const halo = ctx!.createRadialGradient(c, c, r * 0.92, c, c, r * 1.22);
      halo.addColorStop(0, `rgba(${TEAL}, 0.35)`);
      halo.addColorStop(1, `rgba(${TEAL}, 0)`);
      ctx!.fillStyle = halo;
      ctx!.beginPath();
      ctx!.arc(c, c, r * 1.22, 0, Math.PI * 2);
      ctx!.fill();

      // The sphere: lit from the upper left, darkening to the limb.
      const body = ctx!.createRadialGradient(c - r * 0.35, c - r * 0.4, r * 0.1, c, c, r);
      body.addColorStop(0, 'rgb(143, 212, 218)');
      body.addColorStop(0.55, `rgb(${TEAL})`);
      body.addColorStop(1, 'rgb(38, 110, 121)');
      ctx!.fillStyle = body;
      ctx!.beginPath();
      ctx!.arc(c, c, r, 0, Math.PI * 2);
      ctx!.fill();

      ctx!.beginPath();
      path(graticule);
      ctx!.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx!.lineWidth = 0.6;
      ctx!.stroke();

      // The continents in white line-work, as on the logo.
      if (land) {
        ctx!.beginPath();
        path(land);
        ctx!.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx!.fill();
        ctx!.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx!.lineWidth = 0.9;
        ctx!.stroke();
      }

      const centre = projection.invert!([c, c])!;
      const isFront = (p: LonLat) => geoDistance(p, centre) < Math.PI / 2 - 0.02;

      // Pairs already made stay as faint threads.
      ctx!.lineWidth = 1.1;
      for (const i of drawn) {
        const [a, b] = PAIRS[i]!;
        ctx!.beginPath();
        path({ type: 'LineString', coordinates: [PLACES[a]!, PLACES[b]!] });
        ctx!.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx!.stroke();
      }

      // The pair being made: the arc draws, and a coral point travels it.
      const [aName, bName] = PAIRS[pairIndex]!;
      const a = PLACES[aName]!;
      const b = PLACES[bName]!;
      const t = reduceMotion ? 1 : clamp01((now - phaseStart - TURN_MS) / DRAW_MS);
      if (t > 0) {
        const along = geoInterpolate(a, b);
        const steps = 48;
        const coords: LonLat[] = [];
        for (let s = 0; s <= steps; s++) coords.push(along((s / steps) * easeInOut(t)) as LonLat);
        ctx!.beginPath();
        path({ type: 'LineString', coordinates: coords });
        ctx!.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx!.lineWidth = 2;
        ctx!.stroke();

        const head = along(easeInOut(t)) as LonLat;
        if (t < 1 && isFront(head)) {
          const [hx, hy] = projection(head)!;
          ctx!.beginPath();
          ctx!.arc(hx, hy, 4.5, 0, Math.PI * 2);
          ctx!.fillStyle = `rgb(${CORAL})`;
          ctx!.fill();
        }
      }

      // Every place, as a small light; the two in play glow.
      for (const [name, p] of Object.entries(PLACES)) {
        if (!isFront(p)) continue;
        const [x, y] = projection(p)!;
        const active = name === aName || name === bName;
        if (active) {
          ctx!.beginPath();
          ctx!.arc(x, y, 11, 0, Math.PI * 2);
          ctx!.fillStyle = name === bName ? `rgba(${CORAL}, 0.28)` : 'rgba(255, 255, 255, 0.25)';
          ctx!.fill();
        }
        ctx!.beginPath();
        ctx!.arc(x, y, active ? 4 : 2.4, 0, Math.PI * 2);
        ctx!.fillStyle = active && name === bName ? `rgb(${CORAL})` : 'rgb(255, 255, 255)';
        ctx!.fill();
      }

      ctx!.globalAlpha = 1;
    }

    function tick(now: number) {
      if (cancelled) return;
      if (!phaseStart) phaseStart = now;
      entrance = Math.min(1, entrance + 0.025);

      const elapsed = now - phaseStart;
      const [a, b] = PAIRS[pairIndex]!;
      rotation = lerpRotation(fromRotation, facing(PLACES[a]!, PLACES[b]!), easeInOut(clamp01(elapsed / TURN_MS)));

      if (elapsed > TURN_MS + DRAW_MS + HOLD_MS) {
        drawn.add(pairIndex);
        pairIndex = (pairIndex + 1) % PAIRS.length;
        // After a full lap the threads would pile up into noise; start clean.
        if (pairIndex === 0) drawn.clear();
        fromRotation = rotation;
        phaseStart = now;
      }

      render(now);
      if (visible) frame = requestAnimationFrame(tick);
    }

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (reduceMotion || !visible) render(performance.now());
    });
    resizeObserver.observe(canvas);
    resize();

    // Only animate while the globe is on screen.
    const io = new IntersectionObserver(([entry]) => {
      const wasVisible = visible;
      visible = Boolean(entry?.isIntersecting);
      if (visible && !wasVisible && !reduceMotion && !cancelled) {
        phaseStart = 0;
        frame = requestAnimationFrame(tick);
      }
    });
    io.observe(canvas);

    // The geometry loads after first paint, in its own chunk, so the headline
    // never waits for 55 KB of coastline.
    import('world-atlas/land-110m.json').then((topo) => {
      if (cancelled) return;
      const topology = (topo as unknown as { default?: Topology }).default ?? (topo as unknown as Topology);
      land = feature(topology, topology.objects.land!) as unknown as GeoPermissibleObjects;

      if (reduceMotion) {
        entrance = 1;
        PAIRS.forEach((_, i) => drawn.add(i));
        pairIndex = 0;
        render(performance.now());
      } else {
        frame = requestAnimationFrame(tick);
      }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      role="img"
      aria-label="A globe turning to show mentors in one country being paired with mentees in another."
    />
  );
}
