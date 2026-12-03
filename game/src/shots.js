// Deterministic screenshot scenes behind ?shot=start|play|end. Each scene
// plays the real race forward from a fresh grid with the autopilot driving
// every car, so the frame is what a real race looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { aiTargetSpeed, autopilotInputs, createCar, stepCar } from './cars.js';
import { DRIVERS } from './config.js';
import { createRace, RACE_RUNNING } from './race.js';
import { SCREEN_MENU, SCREEN_PLAY, SCREEN_RESULTS } from './render.js';

function freshField() {
  const cars = DRIVERS.map((d, i) => createCar(d, i));
  const race = createRace(cars);
  race.phase = RACE_RUNNING;
  return { cars, race };
}

function driveAll(cars, dt) {
  for (const car of cars) {
    const inputs = autopilotInputs(car, 26, aiTargetSpeed(car.driver));
    stepCar(car, dt, inputs.throttle, inputs.brake, inputs.steer);
  }
}

function simulate(cars, race, seconds, updateRaceFn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    driveAll(cars, STEP);
    updateRaceFn(race, cars, STEP * 1000);
    if (race.phase === 'finished') break;
  }
}

/** Stage the named scene and return the screen to draw over it. */
export function stageShot(name, updateRaceFn) {
  const { cars, race } = freshField();
  if (name === 'play') {
    simulate(cars, race, 24, updateRaceFn);
    return { screen: SCREEN_PLAY, cars, race };
  }
  if (name === 'end') {
    simulate(cars, race, 240, updateRaceFn);
    if (race.phase !== 'finished') {
      // A slow field still finishes: keep simulating until it does.
      simulate(cars, race, 240, updateRaceFn);
    }
    return { screen: race.phase === 'finished' ? SCREEN_RESULTS : SCREEN_PLAY, cars, race };
  }
  // start: the grid on the overview, before the lights go out.
  simulate(cars, race, 0.5, updateRaceFn);
  return { screen: SCREEN_MENU, cars, race };
}
