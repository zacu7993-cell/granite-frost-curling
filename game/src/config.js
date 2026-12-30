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

// Arena themes (C cycles): same sheet, three rinks. Each palette drives the
// backdrop, boards, ice tint, house rings and hoarding in render.js.
export const THEMES = [
  {
    name: 'Classic Club', sky: ['#16324e', '#0d2036', '#060f1c'], glow: '150,205,245',
    board: ['#1a4468', '#12314d', '#0c2438'], ice: ['#e2f1f9', '#f4fafc', '#d8eaf4'],
    rings: [['#3d84c6', '#205a94'], ['#ffffff', '#dde9f2'], ['#d64545', '#a02323'], ['#ffffff', '#e8f0f6']],
    hoarding: '❄ GRANITE & FROST CURLING CLUB', accent: '#57b6e8',
  },
  {
    name: 'Aurora Night', sky: ['#0a2e35', '#071a2e', '#030812'], glow: '110,255,205',
    board: ['#123c44', '#0b2a3a', '#061a28'], ice: ['#d9f2ee', '#eefcf8', '#c8e8e2'],
    rings: [['#1fae8f', '#0d6e5c'], ['#ffffff', '#dcefe9'], ['#7b5cd6', '#4b2f9e'], ['#ffffff', '#e6f2ee']],
    hoarding: '✦ AURORA NIGHT · NORTHERN SHEET', accent: '#3fe0b8', aurora: true,
  },
  {
    name: 'Sunset Rink', sky: ['#4a2438', '#2c1830', '#140a1c'], glow: '255,180,110',
    board: ['#5c3040', '#3e2033', '#281426'], ice: ['#f7e9dc', '#fff7ee', '#eed9c4'],
    rings: [['#e08a3c', '#a85a18'], ['#ffffff', '#f2e4d4'], ['#c23b5e', '#7e1f3c'], ['#ffffff', '#f6ead9']],
    hoarding: '☀ SUNSET RINK · GOLDEN HOUR CURLING', accent: '#ffb26b',
  },
];

// Tournament ladder: three named skips with real personalities. aggression
// = how eagerly they take out, guardiness = how much they hide behind cover,
// finesse = draw precision bonus. Difficulty index matches DIFFICULTY.
export const OPPONENTS = [
  { name: 'Marta the Metronome', round: 'Quarter-final', difficulty: 0, aggression: 0.35, guardiness: 0.8, finesse: 0.7, taunt: 'Steady as a heartbeat. Beat that.' },
  { name: "Kenji 'The Surgeon'", round: 'Semi-final', difficulty: 1, aggression: 0.65, guardiness: 0.5, finesse: 1.0, taunt: 'Every stone placed, never thrown.' },
  { name: 'Ingrid Iceheart', round: 'FINAL', difficulty: 2, aggression: 0.95, guardiness: 0.35, finesse: 1.15, taunt: 'The house is mine. Come and take it.' },
];
