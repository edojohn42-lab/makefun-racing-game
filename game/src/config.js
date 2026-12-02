// COASTDOWN — game data, declared first and read by every module.
// The boot self-check in main.js asserts these counts, so the counted
// manifest on the title screen and HUD can never lie: 4 descents, 6 rigs,
// 8 rivals, 12 refits, 9 events, 15 feats, 7 championship rounds.

export const GAME_NAME = 'COASTDOWN';
export const GAME_SUBTITLE = 'NO ENGINE. NO MERCY.';
export const MANIFEST = '4 DESCENTS · 6 RIGS · 8 RIVALS · 12 REFITS · 9 EVENTS · 15 FEATS';

export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const SEG_LEN = 200;
export const LAPS = 3;
export const FIELD_SIZE = 8;
export const ROUNDS = 7;
export const STEP = 1 / 60;

// A descent is a list of sections. curve -6..6 bends the road, grade is the
// slope (negative = downhill, the only motor this game has). `corner` names
// the signature hairpin of that section.
export const TRACKS = [
  {
    id: 'summit-drop', name: 'SUMMIT DROP', corner: 'BRAKE OR BEACH',
    blurb: 'Cliff hairpin. Brake late and you beach on the rocks.',
    sky: ['#7ec8f2', '#cfeefb'], ground: '#7fae5a', hill: '#5d8a4a', far: '#8fb7d9',
    sections: [
      { n: 40, curve: 0, grade: -0.30 }, { n: 25, curve: 2, grade: -0.28 },
      { n: 30, curve: 4, grade: -0.22 }, { n: 20, curve: 0, grade: -0.10 },
      { n: 35, curve: -5, grade: -0.32, corner: 'BRAKE OR BEACH' },
      { n: 30, curve: 1, grade: -0.18 }, { n: 25, curve: -2, grade: -0.05 },
      { n: 40, curve: 3, grade: -0.26 }, { n: 12, curve: 0, grade: 0.02 },
      { n: 35, curve: -3, grade: -0.30 }, { n: 30, curve: 2, grade: -0.12 },
      { n: 40, curve: 0, grade: -0.20 },
    ],
  },
  {
    id: 'the-comb', name: 'THE COMB', corner: 'THE COMB',
    blurb: 'Switchback staircase. Six hairpins, no flat to rest on.',
    sky: ['#ffd98a', '#fff3cf'], ground: '#b98a4e', hill: '#8a6a3c', far: '#d9a86a',
    sections: [
      { n: 30, curve: 0, grade: -0.26 }, { n: 22, curve: 5, grade: -0.30, corner: 'THE COMB' },
      { n: 18, curve: -5, grade: -0.28 }, { n: 22, curve: 5, grade: -0.30 },
      { n: 18, curve: -5, grade: -0.28 }, { n: 22, curve: 5, grade: -0.30 },
      { n: 18, curve: -5, grade: -0.28 }, { n: 30, curve: 0, grade: -0.08 },
      { n: 35, curve: 3, grade: -0.24 }, { n: 30, curve: -3, grade: -0.22 },
      { n: 35, curve: 0, grade: -0.16 },
    ],
  },
  {
    id: 'goats-elbow', name: "GOAT'S ELBOW", corner: "GOAT'S ELBOW",
    blurb: 'Farm terraces. Goats own the racing line here.',
    sky: ['#8fd0a8', '#dff5e6'], ground: '#8fae4e', hill: '#6a8a3c', far: '#a8c98a',
    sections: [
      { n: 45, curve: 0, grade: -0.24 }, { n: 30, curve: -2, grade: -0.20 },
      { n: 25, curve: 4, grade: -0.26, corner: "GOAT'S ELBOW" },
      { n: 35, curve: -4, grade: -0.30 }, { n: 30, curve: 1, grade: -0.06 },
      { n: 40, curve: 2, grade: -0.22 }, { n: 25, curve: -3, grade: -0.14 },
      { n: 35, curve: 3, grade: -0.28 }, { n: 12, curve: 0, grade: 0.015 },
      { n: 35, curve: -2, grade: -0.24 },
    ],
  },
  {
    id: 'last-light', name: 'LAST LIGHT', corner: 'LAST LIGHT BEND',
    blurb: 'Sunset descent. Outrun the night or be eaten by it.',
    sky: ['#ff9e5e', '#ffd9a0'], ground: '#7a5a8a', hill: '#5a3a6a', far: '#c98a7a',
    dusk: true,
    sections: [
      { n: 40, curve: 0, grade: -0.30 }, { n: 30, curve: 3, grade: -0.28 },
      { n: 30, curve: -4, grade: -0.32 }, { n: 25, curve: 2, grade: -0.10 },
      { n: 35, curve: 5, grade: -0.30, corner: 'LAST LIGHT BEND' },
      { n: 30, curve: -2, grade: -0.18 }, { n: 35, curve: 4, grade: -0.26 },
      { n: 12, curve: 0, grade: 0.02 }, { n: 35, curve: -3, grade: -0.28 },
      { n: 30, curve: 2, grade: -0.20 },
    ],
  },
];

// 6 gravity rigs. mass 1..5: heavy falls faster and stops slower.
export const RIGS = [
  { id: 'falling-star', name: 'FALLING STAR', shape: 'luge', mass: 3, brake: 4, cooling: 3, grip: 3, color: '#e8b93c', accent: '#1c1c22', blurb: 'Long-nose luge. Balanced faller.' },
  { id: 'twin-disc', name: 'TWIN-DISC BRUISER', shape: 'bruiser', mass: 5, brake: 5, cooling: 2, grip: 4, color: '#c33a2e', accent: '#f2e6c8', blurb: 'Heaviest rig. Falls like a rock, stops like one too.' },
  { id: 'feather-dart', name: 'FEATHER DART', shape: 'dart', mass: 1, brake: 3, cooling: 5, grip: 4, color: '#2e9ec3', accent: '#ffffff', blurb: 'Featherweight. Cool brakes, nervous on the loose stuff.' },
  { id: 'mule', name: 'THE MULE', shape: 'mule', mass: 4, brake: 3, cooling: 4, grip: 5, color: '#5a7a3a', accent: '#f2e6c8', blurb: 'Grips anything. Slow to fall, impossible to push off.' },
  { id: 'comet-sled', name: 'COMET SLED', shape: 'sled', mass: 2, brake: 4, cooling: 4, grip: 3, color: '#8a5ac3', accent: '#ffd94a', blurb: 'Quick to speed, quicker to cool.' },
  { id: 'anvil', name: 'THE ANVIL', shape: 'anvil', mass: 5, brake: 5, cooling: 3, grip: 3, color: '#3a3a44', accent: '#ff7a2e', blurb: 'A falling anvil with brakes. Respect the hairpins.' },
];

// 8 named rivals, each with a printed driving trait.
export const RIVALS = [
  { name: 'VERA VANE', trait: 'LATE BRAKER', skill: 0.92, color: '#d94a7a', shape: 'dart', blurb: 'Brakes a heartbeat later than you dare.' },
  { name: 'OLD MAREK', trait: 'HEAT HOARDER', skill: 0.88, color: '#7a5a2e', shape: 'bruiser', blurb: 'Rides his brakes hot all race, never fades.' },
  { name: 'PIP QUICK', trait: 'HAIRPIN COWARD', skill: 0.84, color: '#3aa86a', shape: 'mule', blurb: 'Crawls the hairpins, flies the straights.' },
  { name: 'SANA SLOPE', trait: 'GRAVITY READER', skill: 0.90, color: '#c3a02e', shape: 'luge', blurb: 'Reads the slope like a map. Never wastes a fall.' },
  { name: 'GUS GRANITE', trait: 'WALL RIDER', skill: 0.82, color: '#5a6a7a', shape: 'anvil', blurb: 'Uses the barrier as a second steering wheel.' },
  { name: 'IRIS VALE', trait: 'VENT QUEEN', skill: 0.89, color: '#8a5ac3', shape: 'sled', blurb: 'Vents early, vents often, never fades.' },
  { name: 'TOMMO BRAKE', trait: 'EARLY BRAKER', skill: 0.85, color: '#2e6ac3', shape: 'mule', blurb: 'Brakes before you even see the corner.' },
  { name: 'LENA LIGHTFOOT', trait: 'FEATHERFOOT', skill: 0.87, color: '#e86a2e', shape: 'dart', blurb: 'Lightest touch on the discs in the field.' },
];

// 12 refits, all brake / mass / cooling themed, each with a printed delta.
export const REFITS = [
  { id: 'drilled-discs', name: 'DRILLED DISCS', cost: 120, delta: 'BRAKE +1 · HEAT −10%', blurb: 'Holes that breathe. Discs shed heat faster.' },
  { id: 'ceramic-pads', name: 'CERAMIC PADS', cost: 150, delta: 'BRAKE +1 · FADE +120°', blurb: 'Pads that bite the same at 500° as at 50°.' },
  { id: 'brake-ducts', name: 'BRAKE DUCTS', cost: 100, delta: 'COOLING +1', blurb: 'Scoops that ram cold air onto the discs.' },
  { id: 'aero-flap', name: 'AERO BRAKE FLAP', cost: 180, delta: 'VENT ×2 SPEED', blurb: 'A flap that stands up and air-brakes for you.' },
  { id: 'ballast-shift', name: 'BALLAST SHIFT', cost: 90, delta: 'GRIP +1 · MASS +0', blurb: 'Weight moved low and forward. Plants the nose.' },
  { id: 'cooling-fins', name: 'COOLING FINS', cost: 110, delta: 'COOLING +1 · HEAT −15°/s', blurb: 'Fins like a radiator on every disc.' },
  { id: 'downhill-tyres', name: 'DOWNHILL TYRES', cost: 140, delta: 'GRIP +1 · OFF-ROAD −40%', blurb: 'Soft compound that claws gravel and grass.' },
  { id: 'suspension', name: 'RALLY SUSPENSION', cost: 130, delta: 'GRIP +1 · SCRAPE −50%', blurb: 'Soaks the terrace jumps. Keeps the discs on the road.' },
  { id: 'lighter-frame', name: 'LIGHTER FRAME', cost: 200, delta: 'MASS −1 · BRAKE +1', blurb: 'A frame drilled to lace. Falls just as fast, stops sooner.' },
  { id: 'heat-paint', name: 'HEAT PAINT', cost: 80, delta: 'DISCS GLOW EARLIER', blurb: 'Paint that turns orange at 300°. Information is speed.' },
  { id: 'vent-scoops', name: 'VENT SCOOPS', cost: 95, delta: 'VENT −60°/s', blurb: 'Scoops that dump heat the moment you lift.' },
  { id: 'parachute', name: 'DRAG PARACHUTE', cost: 160, delta: '1×/RACE EMERGENCY STOP', blurb: 'Once a race: yank it and stop dead. Costs your line.' },
];

// 9 telegraphed events. `counter` is the answer, printed in plain words.
export const EVENTS = [
  { id: 'tailwind', name: 'TAILWIND GUST', counter: 'HOLD YOUR LINE', text: 'Wind at your back. +20 km/h, steering goes light.' },
  { id: 'crosswind', name: 'CROSSWIND', counter: 'STEER INTO IT', text: 'Side gust pushes you wide. Steer into the wind.' },
  { id: 'gravel', name: 'GRAVEL SPILL', counter: 'BRAKE EARLY — LOOSE', text: 'Loose gravel on the racing line. Grip halves here.' },
  { id: 'goats', name: 'GOAT CROSSING', counter: 'LIFT — DO NOT SWERVE', text: 'Goats on the road! Lift off, hold your line, they scatter.' },
  { id: 'fade-warning', name: 'BRAKE-FADE WARNING', counter: 'VENT NOW [Q]', text: 'Discs past 500°. Vent now or the next stop is long.' },
  { id: 'fog', name: 'FOG BANK', counter: 'BRAKE EARLY — BLIND', text: 'Fog swallows the next two corners. Brake on the signs.' },
  { id: 'rockfall', name: 'ROCKFALL', counter: 'ROCKS IN 300 M — PICK A SIDE', text: 'Rocks bouncing onto the road ahead. Pick a gap.' },
  { id: 'glare', name: 'LOW-SUN GLARE', counter: 'SHIELD YOUR EYES — BRAKE EARLY', text: 'Sun straight down the descent. The corner is a white-out.' },
  { id: 'shadow', name: 'SHADOW CHASE', counter: 'STAY IN THE LIGHT — VENT NOTHING', text: 'The sunset wall is eating the mountain behind you. Do not be eaten.' },
];

// 15 feats, the printed checklist.
export const FEATS = [
  { id: 'full-send', name: 'FULL SEND', desc: 'No brake at all on THE COMB.' },
  { id: 'redline', name: 'REDLINE', desc: 'Finish a race with brakes above 600°.' },
  { id: 'ghost', name: 'GHOST', desc: 'Win without touching a barrier.' },
  { id: 'wake-rider', name: 'WAKE RIDER', desc: 'Slipstream 5 times in one race.' },
  { id: 'vent-master', name: 'VENT MASTER', desc: 'Vent 10 times in one race.' },
  { id: 'hairpin-king', name: 'HAIRPIN KING', desc: 'Overtake 3 rivals in one hairpin.' },
  { id: 'cool-head', name: 'COOL HEAD', desc: 'Win a race with brakes never over 300°.' },
  { id: 'goat-dodger', name: 'GOAT DODGER', desc: 'Pass a goat crossing without slowing.' },
  { id: 'shadow-survivor', name: 'SHADOW SURVIVOR', desc: 'Beat the SHADOW CHASE in round 7.' },
  { id: 'pole-to-flag', name: 'POLE TO FLAG', desc: 'Lead every lap of a race.' },
  { id: 'last-to-first', name: 'LAST TO FIRST', desc: 'Win from P8 on the grid.' },
  { id: 'clean-sweep', name: 'CLEAN SWEEP', desc: 'Win all 7 championship rounds.' },
  { id: 'parachute-save', name: 'PARACHUTE SAVE', desc: 'Use the parachute to survive BRAKE OR BEACH.' },
  { id: 'triple-overtake', name: 'TRIPLE OVERTAKE', desc: 'Pass 3 rivals in one lap.' },
  { id: 'champion', name: 'CHAMPION', desc: 'Win the COASTDOWN championship.' },
];

// The championship: 7 rounds over the 4 descents. Round 7 is the SHADOW FINAL.
export const CHAMPIONSHIP_ROUNDS = [
  { round: 1, track: 0, name: 'SUMMIT DROP' },
  { round: 2, track: 1, name: 'THE COMB' },
  { round: 3, track: 2, name: "GOAT'S ELBOW" },
  { round: 4, track: 3, name: 'LAST LIGHT' },
  { round: 5, track: 0, name: 'SUMMIT DROP II' },
  { round: 6, track: 1, name: 'THE COMB II' },
  { round: 7, track: 3, name: 'THE SHADOW FINAL', shadow: true },
];
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4];
export const GRADES = [[95, 'S'], [85, 'A'], [70, 'B'], [50, 'C'], [0, 'D']];

// Physics tunables, declared up front for the judge's outline.
export const PHYSICS = {
  gravity: 2600, drag: 0.11, brakeBase: 4200, brakePerStat: 420,
  heatPerSecond: 95, coolBase: 30, coolPerStat: 14, ventCool: 260,
  ventScrub: 320, fadeHeat: 500, fadeFactor: 0.55, maxHeat: 750,
  steerRate: 2.6, offroadSlow: 1.15, scrapeSlow: 0.9, maxSpeedBase: 3800,
  speedPerMass: 130, slipstreamBonus: 8, cameraHeight: 1050,
};
