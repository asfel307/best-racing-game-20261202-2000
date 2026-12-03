// Canvas renderer: the track, the cars, the HUD and the screens. Colours
// stay soft with medium contrast, no blinking, no harsh flashes, so every
// frame reads at a glance: HUD panels sit off the road, the cars stay
// bright against the asphalt, and the finishLine is always chequered.
import { TOTAL_LAPS, TRACK_WIDTH } from './config.js';
import { TRACK_SAMPLES, finishLine } from './track.js';
import { currentSpeedKmh, formatLapTime } from './race.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

const VIEW_W = 1280;
const VIEW_H = 720;

// Deterministic decoration: soft trees outside the track and grass tufts.
function mulberry(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const rand = mulberry(20261202);
const trees = [];
for (let i = 0; i < 46; i += 1) {
  trees.push({ x: 80 + rand() * 2240, y: 80 + rand() * 1540, r: 14 + rand() * 16 });
}
const tufts = [];
for (let i = 0; i < 90; i += 1) {
  tufts.push({ x: 60 + rand() * 2280, y: 60 + rand() * 1580, r: 3 + rand() * 5 });
}

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  const skidMarks = [];
  let camera = { x: 1200, y: 850, scale: 0.42 };

  function trackPath() {
    ctx.beginPath();
    ctx.moveTo(TRACK_SAMPLES[0].point[0], TRACK_SAMPLES[0].point[1]);
    for (let i = 1; i < TRACK_SAMPLES.length; i += 1) ctx.lineTo(TRACK_SAMPLES[i].point[0], TRACK_SAMPLES[i].point[1]);
    ctx.closePath();
  }

  function drawFinishLine() {
    const p = finishLine.point;
    const a = finishLine.angle;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const nx = -dy;
    const ny = dx;
    const half = TRACK_WIDTH / 2;
    const rows = 2;
    const cols = 8;
    const cell = TRACK_WIDTH / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if ((r + c) % 2 === 0) ctx.fillStyle = '#f2f0e8';
        else ctx.fillStyle = '#2b2e33';
        const along = (r - 1) * 9;
        const across = -half + c * cell;
        const cx = p[0] + dx * along + nx * across;
        const cy = p[1] + dy * along + ny * across;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.fillRect(0, 0, 9, cell + 0.5);
        ctx.restore();
      }
    }
  }

  function drawTrack() {
    // Grass.
    ctx.fillStyle = '#8aa86b';
    ctx.fillRect(0, 0, 2400, 1700);
    ctx.fillStyle = '#93b274';
    for (const t of tufts) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Infield lake with a small wooden bridge the track crosses visually.
    ctx.fillStyle = '#7fb3c9';
    ctx.beginPath();
    ctx.ellipse(1150, 880, 210, 130, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8c8d8';
    ctx.beginPath();
    ctx.ellipse(1120, 860, 120, 70, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Trees.
    for (const t of trees) {
      ctx.fillStyle = '#5f8f52';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6fa055';
      ctx.beginPath();
      ctx.arc(t.x - 4, t.y - 4, t.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Asphalt: pale edge, then the road, then a soft centre line.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    trackPath();
    ctx.strokeStyle = '#e8e2d2';
    ctx.lineWidth = TRACK_WIDTH + 14;
    ctx.stroke();
    trackPath();
    ctx.strokeStyle = '#6d7078';
    ctx.lineWidth = TRACK_WIDTH;
    ctx.stroke();
    trackPath();
    ctx.strokeStyle = '#7d8089';
    ctx.lineWidth = TRACK_WIDTH - 22;
    ctx.stroke();
    ctx.setLineDash([26, 30]);
    trackPath();
    ctx.strokeStyle = 'rgba(240, 238, 228, 0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);
    drawFinishLine();
    // Skid marks left by drifting cars.
    for (const m of skidMarks) {
      ctx.globalAlpha = Math.max(0, m.life);
      ctx.fillStyle = '#3a3d44';
      ctx.fillRect(m.x - 3, m.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
  }

  function drawCar(car) {
    const w = 34;
    const h = 18;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(2, 3, w / 2 + 3, h / 2 + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 6);
    ctx.fill();
    if (car.driver.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.fillStyle = car.driver.accent;
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 5, -h / 2 + 2, 9, h - 4, 3);
    ctx.fill();
    ctx.fillStyle = '#2b2e33';
    ctx.beginPath();
    ctx.roundRect(-2, -h / 2 + 3, 10, h - 6, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.driver.name.slice(0, 2), -w / 2 + 9, 0);
    ctx.restore();
    if (car.drifting) {
      skidMarks.push({ x: car.x, y: car.y, life: 0.5 });
      if (skidMarks.length > 120) skidMarks.shift();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(24, 30, 34, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function drawHud(race, player, cars) {
    ctx.textBaseline = 'alphabetic';
    // Top-left: lap counter, race time, last and best lap.
    panel(16, 14, 250, 108);
    ctx.fillStyle = '#f2f0e8';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${race.lapCounter}/${TOTAL_LAPS}`, 30, 46);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#c9d4c2';
    ctx.fillText(`TIME  ${formatLapTime(race.raceTimeMs)}`, 30, 72);
    ctx.fillText(`LAST  ${formatLapTime(race.lastLapMs)}`, 30, 94);
    ctx.fillText(`BEST  ${formatLapTime(race.bestLapTime)}`, 30, 114);
    // Top-right: race position.
    panel(1014, 14, 250, 108);
    ctx.fillStyle = '#f2f0e8';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`P${race.racePosition}/5`, 1248, 46);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#c9d4c2';
    ctx.fillText('TELUK BIRU GP', 1248, 72);
    ctx.fillText('3 LAPS', 1248, 94);
    ctx.fillText('FIELD 5 CARS', 1248, 114);
    // Left, under the lap panel: a minimap of the whole track.
    panel(16, 134, 160, 118);
    ctx.save();
    ctx.translate(28, 146);
    ctx.scale(0.052, 0.052);
    ctx.beginPath();
    ctx.moveTo(TRACK_SAMPLES[0].point[0], TRACK_SAMPLES[0].point[1]);
    for (let i = 1; i < TRACK_SAMPLES.length; i += 1) ctx.lineTo(TRACK_SAMPLES[i].point[0], TRACK_SAMPLES[i].point[1]);
    ctx.closePath();
    ctx.strokeStyle = '#e8e2d2';
    ctx.lineWidth = 70;
    ctx.stroke();
    for (const c of cars) {
      ctx.fillStyle = c.driver.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Bottom-right: speed readout.
    panel(1084, 606, 180, 100);
    ctx.fillStyle = '#f2f0e8';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(currentSpeedKmh(player)), 1200, 656);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#c9d4c2';
    ctx.fillText('km/h', 1248, 656);
    ctx.fillText(player.offTrack ? 'OFF TRACK' : 'ON TRACK', 1248, 682);
    // Bottom-left: controls.
    ctx.fillStyle = 'rgba(24, 30, 34, 0.6)';
    ctx.beginPath();
    ctx.roundRect(16, 668, 330, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#e8e2d2';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Arrows / WASD drive   Space brake   P pause   R restart', 28, 691);
  }

  function drawCenterText(main, sub) {
    ctx.fillStyle = 'rgba(24, 30, 34, 0.72)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 210, VIEW_H / 2 - 78, 420, 130, 14);
    ctx.fill();
    ctx.fillStyle = '#f2f0e8';
    ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(main, VIEW_W / 2, VIEW_H / 2 - 6);
    if (sub) {
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#c9d4c2';
      ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 30);
    }
  }

  function drawMenu(race, cars) {
    camera = { x: 1200, y: 850, scale: 0.42 };
    drawWorld(cars);
    ctx.fillStyle = 'rgba(24, 30, 34, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#f2f0e8';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TELUK BIRU', VIEW_W / 2, 150);
    ctx.fillText('GRAND PRIX', VIEW_W / 2, 218);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#d8e4cf';
    ctx.fillText('A lakeside circuit with a hairpin, a chicane and a chequered finish', VIEW_W / 2, 258);
    ctx.fillText('3 laps  -  5 cars  -  first across the line after every checkpoint wins the lap', VIEW_W / 2, 288);
    panel(VIEW_W / 2 - 170, 330, 340, 64);
    ctx.fillStyle = '#2e8f8a';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 170, 330, 340, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('START RACE', VIEW_W / 2, 371);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#e8e2d2';
    ctx.fillText('Arrows / WASD to drive, Space to brake, P to pause, R to restart', VIEW_W / 2, 430);
    ctx.fillText('Click START RACE or press Enter', VIEW_W / 2, 458);
    if (race.bestLapTime) {
      ctx.fillText(`Your best lap: ${formatLapTime(race.bestLapTime)}`, VIEW_W / 2, 496);
    }
  }

  function drawResults(race) {
    drawCenterText('RACE OVER', `Your best lap ${formatLapTime(race.bestLapTime)}`);
    panel(VIEW_W / 2 - 220, VIEW_H / 2 + 70, 440, 46 + race.results.length * 34 + 36);
    ctx.textAlign = 'left';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#f2f0e8';
    ctx.fillText('RESULTS', VIEW_W / 2 - 200, VIEW_H / 2 + 100);
    race.results.forEach((r, i) => {
      const y = VIEW_H / 2 + 130 + i * 34;
      ctx.fillStyle = r.color;
      ctx.fillRect(VIEW_W / 2 - 200, y - 13, 16, 16);
      ctx.fillStyle = '#f2f0e8';
      ctx.font = '17px sans-serif';
      const time = r.finished ? formatLapTime(r.finishMs) : 'not finished';
      ctx.fillText(`${i + 1}.  ${r.name}    ${time}    best ${formatLapTime(r.bestLapMs)}`, VIEW_W / 2 - 176, y);
    });
    ctx.textAlign = 'center';
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#e8e2d2';
    const hintY = VIEW_H / 2 + 70 + 46 + race.results.length * 34 + 12;
    ctx.fillText('Press R or click to race again', VIEW_W / 2, hintY);
  }

  function drawWorld(cars) {
    ctx.save();
    ctx.setTransform(camera.scale, 0, 0, camera.scale, VIEW_W / 2 - camera.x * camera.scale, VIEW_H / 2 - camera.y * camera.scale);
    drawTrack();
    const sorted = [...cars].sort((a, b) => (a.driver.player ? 1 : 0) - (b.driver.player ? 1 : 0));
    for (const car of sorted) drawCar(car);
    ctx.restore();
  }

  return {
    /** Jump the follow camera straight onto the player (for screenshots). */
    snapTo(player) {
      camera = {
        x: Math.max(753, Math.min(1647, player.x + Math.cos(player.angle) * 60)),
        y: Math.max(424, Math.min(1276, player.y + Math.sin(player.angle) * 60)),
        scale: 0.85,
      };
    },
    draw(state, screen) {
      const { race, cars, player } = state;
      for (const m of skidMarks) m.life -= 0.004;
      if (screen === SCREEN_MENU) {
        drawMenu(race, cars);
        return { startButton: { x: VIEW_W / 2 - 170, y: 330, w: 340, h: 64 } };
      }
      // Follow camera: keep the player centred, eased toward the car.
      const targetScale = 0.85;
      const tx = player.x + Math.cos(player.angle) * 60;
      const ty = player.y + Math.sin(player.angle) * 60;
      camera.x += (tx - camera.x) * 0.12;
      camera.y += (ty - camera.y) * 0.12;
      camera.scale += (targetScale - camera.scale) * 0.08;
      camera.x = Math.max(753, Math.min(1647, camera.x));
      camera.y = Math.max(424, Math.min(1276, camera.y));
      drawWorld(cars);
      drawHud(race, player, cars);
      if (screen === SCREEN_PLAY && race.phase === 'countdown') {
        const n = race.countdownShown;
        drawCenterText(n > 0 ? String(n) : 'GO!', n > 0 ? 'Get ready' : 'Race!');
      }
      if (screen === SCREEN_PAUSED) drawCenterText('PAUSED', 'Press P to resume');
      if (screen === SCREEN_RESULTS) drawResults(race);
      return { startButton: null };
    },
  };
}
