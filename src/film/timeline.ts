/**
 * The film is one continuous strip of frames made of clips. Between clips the
 * character stands still at a "stop" (hero, project stations, contact).
 * Scroll progress maps onto: stop 0 → clip 1 → stop 1 → clip 2 → … → stop N.
 */

export type StopDef = { id: string; label: string; hold: number };

export const STOPS: StopDef[] = [
  { id: "entry", label: "Entry", hold: 0.3 },
  { id: "remote-integrity", label: "Remote Integrity", hold: 1.1 },
  { id: "deltaflow", label: "Deltaflow", hold: 1.1 },
  { id: "codenerve", label: "CodeNerve", hold: 1.1 },
  { id: "automation", label: "Automation", hold: 1.1 },
  { id: "ielts", label: "IELTS Desktop", hold: 1.1 },
  { id: "intelligence", label: "Data Intelligence", hold: 1.1 },
  { id: "platforms", label: "Shipped Platforms", hold: 1.1 },
  { id: "contact", label: "Contact", hold: 0.9 },
];

const FADE_IN = 0.4;
const FADE_OUT = 0.28;

export type Segment =
  | { kind: "hold"; stop: number; u0: number; u1: number; f0: number; f1: number }
  | { kind: "walk"; clip: number; u0: number; u1: number; f0: number; f1: number };

export type Timeline = {
  segments: Segment[];
  totalUnits: number;
  totalFrames: number;
  clipStart: number[];
  holds: { u0: number; u1: number }[];
};

/**
 * `clipUnits` is the scroll length of each walk in viewport heights. It comes from
 * the footage duration, so sources with different frame rates share one layout.
 */
export function buildTimeline(clipFrames: number[], clipUnits: number[]): Timeline {
  const segments: Segment[] = [];
  const clipStart: number[] = [];
  const holds: { u0: number; u1: number }[] = [];
  let u = 0;
  let f = 0;
  for (let stop = 0; stop < STOPS.length; stop += 1) {
    const hold = STOPS[stop].hold;
    // During a hold the playhead drifts from the last frame of the previous clip
    // to the first frame of the next one, which dissolves the seam between clips.
    const isLast = stop === STOPS.length - 1;
    const f0 = stop === 0 ? 0 : f - 1;
    const f1 = stop === 0 || isLast ? f0 : f;
    segments.push({ kind: "hold", stop, u0: u, u1: u + hold, f0, f1 });
    holds.push({ u0: u, u1: u + hold });
    u += hold;
    if (isLast) break;
    const frames = clipFrames[stop];
    const units = clipUnits[stop];
    clipStart.push(f);
    segments.push({ kind: "walk", clip: stop, u0: u, u1: u + units, f0: f, f1: f + frames - 1 });
    u += units;
    f += frames;
  }
  return { segments, totalUnits: u, totalFrames: f, clipStart, holds };
}

export function locate(timeline: Timeline, units: number) {
  const u = Math.min(timeline.totalUnits, Math.max(0, units));
  let segment = timeline.segments[timeline.segments.length - 1];
  for (const candidate of timeline.segments) {
    if (u <= candidate.u1) {
      segment = candidate;
      break;
    }
  }
  const span = segment.u1 - segment.u0;
  const local = span > 0 ? (u - segment.u0) / span : 0;
  const frame = segment.f0 + (segment.f1 - segment.f0) * local;
  return { segment, local, frame };
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** How visible a stop's panel is at a given scroll position. */
export function stopAlpha(timeline: Timeline, stop: number, units: number) {
  const hold = timeline.holds[stop];
  const enter = stop === 0 ? 1 : smoothstep(hold.u0 - FADE_IN, hold.u0, units);
  const leave = stop === STOPS.length - 1 ? 1 : 1 - smoothstep(hold.u1, hold.u1 + FADE_OUT, units);
  return enter * leave;
}

/**
 * The two halves of a stop's visibility: `enter` rises 0..1 as the camera arrives,
 * `leave` rises 0..1 as it moves on (through the panel).
 */
export function stopPhase(timeline: Timeline, stop: number, units: number) {
  const hold = timeline.holds[stop];
  const enter = stop === 0 ? 1 : smoothstep(hold.u0 - FADE_IN, hold.u0, units);
  const leave = stop === STOPS.length - 1 ? 0 : smoothstep(hold.u1, hold.u1 + FADE_OUT, units);
  return { enter, leave };
}

/** Scroll position (in units) where a stop's panel is fully open. */
export function stopAnchor(timeline: Timeline, stop: number) {
  const hold = timeline.holds[stop];
  if (stop === 0) return 0;
  if (stop === STOPS.length - 1) return timeline.totalUnits;
  return hold.u0 + (hold.u1 - hold.u0) * 0.4;
}

export function nearestStop(timeline: Timeline, units: number) {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  timeline.holds.forEach((hold, index) => {
    const centre = (hold.u0 + hold.u1) / 2;
    const distance = units < hold.u0 ? hold.u0 - units : units > hold.u1 ? units - hold.u1 : 0;
    const tie = Math.abs(units - centre) * 1e-6;
    if (distance + tie < bestDistance) {
      bestDistance = distance + tie;
      best = index;
    }
  });
  return best;
}
