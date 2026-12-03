// One car: position, heading, speed and the driving model shared by the
// player and the aiOpponents. Steering, throttle and braking feel the
// same for everyone; only the inputs differ.
import { ACCEL, BRAKE, MAX_SPEED, OFFTRACK_DRAG, REVERSE_MAX } from './config.js';
import { curvatureAhead, isOnTrack, nearestSampleIndex, sampleAt, TRACK_LENGTH, TRACK_SAMPLES } from './track.js';

export function createCar(driver, gridSlot) {
  // Grid slots stagger behind the finishLine so every car starts on track.
  const back = 26 + gridSlot * 46;
  const startIndex = (((0 - Math.round((back / TRACK_LENGTH) * TRACK_SAMPLES.length)) % TRACK_SAMPLES.length) + TRACK_SAMPLES.length) % TRACK_SAMPLES.length;
  const start = sampleAt(0, -Math.round((back / TRACK_LENGTH) * TRACK_SAMPLES.length));
  const side = gridSlot % 2 === 0 ? -26 : 26;
  const nx = Math.cos(start.angle + Math.PI / 2) * side;
  const ny = Math.sin(start.angle + Math.PI / 2) * side;
  return {
    driver,
    x: start.point[0] + nx,
    y: start.point[1] + ny,
    angle: start.angle,
    speed: 0,
    sampleIndex: startIndex,
    offTrack: false,
    drifting: false,
    lapProgress: 0,
  };
}

/** Advance one car by dt seconds from throttle/brake/steer inputs (-1..1). */
export function stepCar(car, dt, throttle, brake, steer) {
  const near = nearestSampleIndex(car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.offTrack = near.distance > 58;
  const grip = car.offTrack ? 0.55 : 1;
  if (throttle > 0) car.speed += ACCEL * throttle * grip * dt;
  if (brake > 0) {
    if (car.speed > 4) car.speed -= BRAKE * brake * dt;
    else car.speed -= ACCEL * 0.5 * brake * dt; // reverse
  }
  if (throttle <= 0 && brake <= 0) car.speed -= car.speed * 0.35 * dt; // coast
  if (car.offTrack) car.speed -= car.speed * OFFTRACK_DRAG * dt;
  if (car.speed > MAX_SPEED) car.speed = MAX_SPEED;
  if (car.speed < -REVERSE_MAX) car.speed = -REVERSE_MAX;
  const steerAuthority = Math.min(1, Math.abs(car.speed) / 90);
  const turnRate = 2.5 * steer * steerAuthority * grip * Math.sign(car.speed || 1);
  car.angle += turnRate * dt;
  car.drifting = Math.abs(steer) > 0.75 && Math.abs(car.speed) > 190;
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  car.lapProgress = near.index / TRACK_SAMPLES.length;
  return car;
}

/** Steer a car toward a point ahead on the centreline; returns inputs. */
export function autopilotInputs(car, lookAheadSamples, targetSpeed) {
  const target = sampleAt(car.sampleIndex, lookAheadSamples);
  const want = Math.atan2(target.point[1] - car.y, target.point[0] - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  // Brake early for a sharp bend ahead: corners reward braking early.
  const bend = curvatureAhead(car.sampleIndex, 34);
  const cornerSpeed = bend > 0.55 ? 150 : bend > 0.3 ? 230 : targetSpeed;
  const throttle = car.speed < cornerSpeed ? 1 : 0;
  const brake = car.speed > cornerSpeed + 25 ? 1 : 0;
  return { throttle, brake, steer };
}

/** Per-driver pace for the aiOpponents, from the skill in config.js. */
export function aiTargetSpeed(driver) {
  return MAX_SPEED * (0.86 + 0.12 * driver.skill);
}
