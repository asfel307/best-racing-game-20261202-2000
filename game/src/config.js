// Teluk Biru Grand Prix: shared tuning and roster for the race.
// All values are plain numbers so the dossier outline reads them at a glance.
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 116;
export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1700;
export const MAX_SPEED = 330;
export const ACCEL = 300;
export const BRAKE = 420;
export const REVERSE_MAX = 90;
export const OFFTRACK_DRAG = 0.55;

// Control points of the closed centreline. The loop has a long start
// straight, a fast right sweeper, a tight hairpin at the top right, a
// chicane across the top, and a slow left hairpin before the finish.
export const TRACK_POINTS = [
  [420, 1320], [900, 1360], [1380, 1310], [1720, 1150], [1900, 820],
  [1830, 480], [1560, 300], [1330, 350], [1180, 260], [1010, 400],
  [820, 300], [560, 420], [380, 700], [330, 1010],
];

// Checkpoint fractions along the loop, in order. A lap only counts when
// the car passes every checkpoint and then the finishLine.
export const CHECKPOINT_FRACTIONS = [0.25, 0.5, 0.75];

// The five-car field. The player drives the teal car; the four
// aiOpponents each have their own colour, name and pace.
export const DRIVERS = [
  { name: 'YOU', color: '#2e8f8a', accent: '#d8f0e8', skill: 1.0, player: true },
  { name: 'MIRA', color: '#c96a5a', accent: '#f6ddd6', skill: 0.97, player: false },
  { name: 'BAYU', color: '#5a7fc9', accent: '#dbe4f6', skill: 0.95, player: false },
  { name: 'SARI', color: '#c9a13b', accent: '#f6ecd2', skill: 0.93, player: false },
  { name: 'DANU', color: '#7a5fc9', accent: '#e4ddf6', skill: 0.9, player: false },
];

export const BEST_LAP_KEY = 'teluk-biru-best-lap-ms';
