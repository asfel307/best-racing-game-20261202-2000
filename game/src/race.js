// Race state: laps, checkpoints, timing and positions. A lap only counts
// when the car crosses the finishLine after every checkpoint in order,
// so cutting the course never banks a lap.
import { TOTAL_LAPS } from './config.js';
import { checkpoints, TRACK_SAMPLES } from './track.js';

export const RACE_MENU = 'menu';
export const RACE_COUNTDOWN = 'countdown';
export const RACE_RUNNING = 'running';
export const RACE_FINISHED = 'finished';

export function createRace(cars) {
  const state = {
    phase: RACE_MENU,
    countdown: 0,
    countdownShown: 3,
    raceTimeMs: 0,
    lapCounter: 1,
    currentLapStartMs: 0,
    lastLapMs: 0,
    bestLapTime: 0,
    racePosition: 1,
    finished: false,
    finishOrder: [],
    results: [],
  };
  for (const car of cars) {
    car.race = {
      lap: 1,
      nextCheckpoint: 0,
      lapStartMs: 0,
      lastLapMs: 0,
      bestLapMs: 0,
      totalProgress: 0,
      finished: false,
      finishMs: 0,
    };
  }
  return state;
}

function passedIndex(car, targetIndex) {
  // A car passes a sample when its sample index wraps past it.
  const prev = car.race.prevSample ?? car.sampleIndex;
  const now = car.sampleIndex;
  if (prev <= now) return prev < targetIndex && now >= targetIndex;
  return targetIndex > prev || targetIndex <= now; // wrapped past the line
}

export function updateRace(race, cars, dtMs) {
  if (race.phase !== RACE_RUNNING) return;
  race.raceTimeMs += dtMs;
  for (const car of cars) {
    const r = car.race;
    if (r.finished) continue;
    // Checkpoint gates, in order.
    if (r.nextCheckpoint < checkpoints.length && passedIndex(car, checkpoints[r.nextCheckpoint])) {
      r.nextCheckpoint += 1;
    }
    // Finish line crossing with all checkpoints banked.
    if (r.nextCheckpoint >= checkpoints.length && passedIndex(car, 0)) {
      const lapMs = race.raceTimeMs - r.lapStartMs;
      r.lastLapMs = lapMs;
      if (r.bestLapMs === 0 || lapMs < r.bestLapMs) r.bestLapMs = lapMs;
      r.lapStartMs = race.raceTimeMs;
      r.nextCheckpoint = 0;
      if (r.lap >= TOTAL_LAPS) {
        r.finished = true;
        r.finishMs = race.raceTimeMs;
        race.finishOrder.push(car);
      } else {
        r.lap += 1;
      }
    }
    r.totalProgress = (r.lap - 1) + car.lapProgress;
    car.race.prevSample = car.sampleIndex;
  }
  // Positions from total progress, finished cars first by finish time.
  const ordered = [...cars].sort((a, b) => {
    if (a.race.finished && b.race.finished) return a.race.finishMs - b.race.finishMs;
    if (a.race.finished) return -1;
    if (b.race.finished) return 1;
    return b.race.totalProgress - a.race.totalProgress;
  });
  for (let i = 0; i < ordered.length; i += 1) ordered[i].race.position = i + 1;
  const player = cars[0];
  race.lapCounter = Math.min(player.race.lap, TOTAL_LAPS);
  race.racePosition = player.race.position ?? 1;
  race.lastLapMs = player.race.lastLapMs;
  race.bestLapTime = player.race.bestLapMs;
  if (cars.every((c) => c.race.finished) || (player.race.finished && race.finishOrder.length >= 3)) {
    race.phase = RACE_FINISHED;
    race.finished = true;
    race.results = ordered.map((c) => ({
      name: c.driver.name,
      color: c.driver.color,
      finishMs: c.race.finished ? c.race.finishMs : 0,
      bestLapMs: c.race.bestLapMs,
      finished: c.race.finished,
    }));
  }
}

/** Current speed in km/h, from world units per second. */
export function currentSpeedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.62);
}

export function formatLapTime(ms) {
  if (!ms) return '--:--.---';
  const total = Math.floor(ms);
  const min = Math.floor(total / 60000);
  const sec = Math.floor((total % 60000) / 1000);
  const milli = total % 1000;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(milli).padStart(3, '0')}`;
}
