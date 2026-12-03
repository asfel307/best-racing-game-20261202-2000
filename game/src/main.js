// Boot and the one loop: input every frame, the race advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: menu,
// countdown, racing, paused, results.
//
// ?seed=N fixes the starting order shuffle. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_LAP_KEY, DRIVERS, MAX_SPEED, STEP, TOTAL_LAPS } from './config.js';
import { aiTargetSpeed, autopilotInputs, createCar, stepCar } from './cars.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRace, formatLapTime, RACE_COUNTDOWN, RACE_FINISHED, RACE_MENU, RACE_RUNNING, updateRace } from './race.js';
import { createRenderer, SCREEN_MENU, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_RESULTS } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBestLap() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_LAP_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBestLap(value) {
  try {
    window.localStorage.setItem(BEST_LAP_KEY, String(value));
  } catch {
    // Storage can be off: the best lap then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, updateRace);
  if (scene.race.bestLapTime) saveBestLap(scene.race.bestLapTime);
  const state = { race: scene.race, cars: scene.cars, player: scene.cars[0] };
  if (scene.screen !== SCREEN_MENU) renderer.snapTo(state.player);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let cars = DRIVERS.map((d, i) => createCar(d, i));
  let race = createRace(cars);
  race.bestLapTime = readBestLap();
  let screen = SCREEN_MENU;
  let accumulator = 0;
  let last = performance.now();
  let lastCountdownShown = 3;
  let announced = '';

  function startRace() {
    cars = DRIVERS.map((d, i) => createCar(d, i));
    race = createRace(cars);
    race.bestLapTime = readBestLap();
    race.phase = RACE_COUNTDOWN;
    race.countdown = 3.2;
    race.countdownShown = 3;
    lastCountdownShown = 3;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.countdownBeep(false);
  }

  function announce(text) {
    if (text === announced) return;
    announced = text;
    status.textContent = text;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (input.consumeAction(ACTION_MUTE)) audio.toggleMute();
    if (input.consumeAction(ACTION_RESTART) && screen !== SCREEN_MENU) startRace();
    const click = input.consumeClick();
    if (screen === SCREEN_MENU) {
      if (input.consumeAction(ACTION_CONFIRM)) { startRace(); return; }
      if (click) {
        const ui = renderer.draw({ race, cars, player: cars[0] }, SCREEN_MENU);
        const b = ui.startButton;
        if (b && click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) startRace();
        return;
      }
      renderer.draw({ race, cars, player: cars[0] }, SCREEN_MENU);
      announce('Teluk Biru Grand Prix. Press Enter or click Start Race.');
      return;
    }
    if (screen === SCREEN_PLAY && input.consumeAction(ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
    } else if (screen === SCREEN_PAUSED && input.consumeAction(ACTION_PAUSE)) {
      screen = SCREEN_PLAY;
      last = performance.now();
      return;
    }
    if (screen === SCREEN_RESULTS) {
      if (input.consumeAction(ACTION_CONFIRM) || click) { startRace(); return; }
      renderer.draw({ race, cars, player: cars[0] }, SCREEN_RESULTS);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      renderer.draw({ race, cars, player: cars[0] }, SCREEN_PAUSED);
      return;
    }
    // SCREEN_PLAY: countdown, then racing.
    if (race.phase === RACE_COUNTDOWN) {
      race.countdown -= elapsed;
      race.countdownShown = Math.max(0, Math.ceil(race.countdown));
      if (race.countdownShown !== lastCountdownShown) {
        lastCountdownShown = race.countdownShown;
        audio.countdownBeep(race.countdownShown === 0);
      }
      if (race.countdown <= 0) {
        race.phase = RACE_RUNNING;
        audio.countdownBeep(true);
        announce('Go! Lap 1 of 3.');
      }
      renderer.draw({ race, cars, player: cars[0] }, SCREEN_PLAY);
      return;
    }
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const drive = input.drive();
      const player = cars[0];
      stepCar(player, STEP, drive.throttle, drive.brake, drive.steer);
      for (let i = 1; i < cars.length; i += 1) {
        const ai = cars[i];
        const inputs = autopilotInputs(ai, 26, aiTargetSpeed(ai.driver));
        stepCar(ai, STEP, inputs.throttle, inputs.brake, inputs.steer);
      }
      updateRace(race, cars, STEP * 1000);
      if (race.phase === RACE_FINISHED) {
        audio.finishChime();
        if (race.bestLapTime) saveBestLap(race.bestLapTime);
        screen = SCREEN_RESULTS;
        break;
      }
    }
    const player = cars[0];
    audio.setEngine(Math.abs(player.speed) / MAX_SPEED, race.phase === RACE_RUNNING);
    if (player.offTrack && Math.abs(player.speed) > 120) audio.scrape();
    announce(`Lap ${race.lapCounter} of ${TOTAL_LAPS}. Position ${race.racePosition} of 5. Best lap ${formatLapTime(race.bestLapTime)}.`);
    renderer.draw({ race, cars, player }, SCREEN_PLAY);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
