// Teluk Biru centreline: a closed Catmull-Rom loop sampled into a dense
// polyline, with helpers to find a car's place on the track, to measure
// curvature ahead, and to locate the finishLine and checkpoints.
import { CHECKPOINT_FRACTIONS, TRACK_POINTS, TRACK_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled loop once. Each sample keeps its point, its tangent
// angle, and its distance from the start along the loop.
function buildTrackSamples() {
  const n = TRACK_POINTS.length;
  const samples = [];
  let distance = 0;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      const point = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      if (samples.length > 0) {
        const prev = samples[samples.length - 1];
        distance += Math.hypot(point[0] - prev.point[0], point[1] - prev.point[1]);
      }
      samples.push({ point, distance, angle: 0 });
    }
  }
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.angle = Math.atan2(b.point[1] - a.point[1], b.point[0] - a.point[0]);
  }
  return { samples, length: distance };
}

const { samples, length: trackLength } = buildTrackSamples();
export const TRACK_LENGTH = trackLength;
export const TRACK_SAMPLES = samples;

// Checkpoints as sample indexes, plus the finishLine at sample 0.
export const checkpoints = CHECKPOINT_FRACTIONS.map((f) => Math.floor(f * samples.length));
export const finishLine = { index: 0, point: samples[0].point, angle: samples[0].angle };

/** Point on the centreline `distance` ahead of sample `index` (wraps). */
export function sampleAt(index, ahead = 0) {
  const i = (((index + Math.round(ahead)) % samples.length) + samples.length) % samples.length;
  return samples[i];
}

/** Sample index nearest to a world position, searching around a hint. */
export function nearestSampleIndex(x, y, hint = 0) {
  let best = hint;
  let bestDist = Infinity;
  const window = 90;
  for (let k = -window; k <= window; k += 1) {
    const i = (((hint + k) % samples.length) + samples.length) % samples.length;
    const s = samples[i];
    const d = (s.point[0] - x) ** 2 + (s.point[1] - y) ** 2;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  // If the hint was stale (a respawn or a big jump), fall back to a full scan.
  if (bestDist > TRACK_WIDTH * TRACK_WIDTH) {
    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      const d = (s.point[0] - x) ** 2 + (s.point[1] - y) ** 2;
      if (d < bestDist) { bestDist = d; best = i; }
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

/** Signed distance along the loop from sample `from` to sample `to`. */
export function forwardDistance(from, to) {
  const d = (to - from + samples.length) % samples.length;
  return (d / samples.length) * trackLength;
}

/** How sharply the track bends `ahead` samples past `index` (0 = straight). */
export function curvatureAhead(index, ahead) {
  const a = sampleAt(index).angle;
  const b = sampleAt(index, ahead).angle;
  let turn = b - a;
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  return Math.abs(turn);
}

/** True when a world position is on the asphalt (inside half width). */
export function isOnTrack(x, y, hint = 0) {
  return nearestSampleIndex(x, y, hint).distance < TRACK_WIDTH / 2;
}
