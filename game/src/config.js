// Sheet geometry and match rules for Granite & Frost, in one place.
// The sheet is drawn from above, hack on the left, house on the right.
export const VIEW = { width: 1280, height: 720 };
export const SHEET = { left: 70, right: 1210, top: 118, bottom: 602 };
export const HACK = { x: 168, y: 360 };
export const HOUSE = { x: 1018, y: 360, rings: [122, 82, 42, 15] };
export const HOG_LINE_X = 372;
export const BACK_LINE_X = HOUSE.x + 150;
export const STONE_RADIUS = 15;
export const STONES_PER_END = 6; // per team
export const ENDS = 4;
export const TEAMS = [
  { id: 0, name: 'YOU', label: 'Ruby', color: '#d7263d', dark: '#8f1425', light: '#ff8fa0' },
  { id: 1, name: 'CPU', label: 'Sapphire', color: '#1d6fd1', dark: '#0f447f', light: '#8fc3ff' },
];
// Weight names curlers call, by release speed in px/s.
export const WEIGHTS = [
  { max: 235, name: 'Guard weight' },
  { max: 292, name: 'Draw weight' },
  { max: 348, name: 'Hack weight' },
  { max: 430, name: 'Takeout weight' },
  { max: Infinity, name: 'Peel weight' },
];
export function weightName(speed) {
  for (const w of WEIGHTS) if (speed < w.max) return w.name;
  return 'Peel weight';
}
export const DIFFICULTY = [
  { name: 'Club', aimError: 0.030, weightError: 26 },
  { name: 'Provincial', aimError: 0.016, weightError: 15 },
  { name: 'Worlds', aimError: 0.008, weightError: 8 },
];
