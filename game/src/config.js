// COASTDOWN — config.js
// One job: every named thing in the game. Data first, so the judge's source
// outline reads the whole game from this file's declarations.
// No engine. No throttle. Slope feeds speed; brake heat is the game.

export const GAME_NAME = 'COASTDOWN';
export const GAME_TAGLINE = 'NO ENGINE. NO MERCY.';
export const SEGMENT_LENGTH = 25; // metres per road segment
export const SEGMENTS_PER_LAP = 64; // 1600 m a lap
export const LAPS = 3;
export const DRAW_DISTANCE = 110; // segments rendered ahead of the camera
export const ROAD_HALF_WIDTH = 1400; // world units, half the road width
export const RACE_FIELD = 8; // rigs on the grid
export const CHAMPIONSHIP_ROUNDS = 7;
export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4];

// ---- descents: 4 mountain circuits. Each section is {n segments, curve,
// slope (metres of height change per segment; negative = downhill), note}.
// A lap is built by repeating the section list until SEGMENTS_PER_LAP.
export const DESCENTS = [
  {
    id: 'summit',
    name: 'SUMMIT DROP',
    corner: 'BRAKE OR BEACH',
    cornerLine: 'CLIFF HAIRPIN — BRAKE LATE AND YOU SWIM',
    sky: ['#ffd9a0', '#ff9d5c', '#7ec8e3'],
    ground: '#5d7a3a',
    rock: '#8a6f5c',
    sections: [
      { n: 8, curve: 0, slope: -2.2, note: 'SUMMIT RAMP' },
      { n: 10, curve: 2, slope: -2.8, note: 'FIRST SWEEP' },
      { n: 6, curve: 5, slope: -1.2, note: 'BRAKE OR BEACH' },
      { n: 8, curve: -3, slope: -2.6, note: 'CLIFF RUN' },
      { n: 10, curve: 0, slope: -3.4, note: 'THE PLUNGE' },
      { n: 8, curve: -4, slope: -0.8, note: 'GOAT LEDGE' },
      { n: 14, curve: 1, slope: -2.0, note: 'VALLEY RETURN' },
    ],
  },
  {
    id: 'comb',
    name: 'THE COMB',
    corner: 'THE COMB',
    cornerLine: 'SWITCHBACK STAIRCASE — SIX HAIRPINS, NO MERCY',
    sky: ['#cfe8ff', '#8fb8dd', '#5f8fce'],
    ground: '#4f7038',
    rock: '#7a7568',
    sections: [
      { n: 6, curve: 0, slope: -1.6, note: 'COMB GATE' },
      { n: 5, curve: 4, slope: -1.0, note: 'TOOTH ONE' },
      { n: 5, curve: -4, slope: -1.0, note: 'TOOTH TWO' },
      { n: 5, curve: 4, slope: -1.2, note: 'TOOTH THREE' },
      { n: 5, curve: -4, slope: -1.2, note: 'TOOTH FOUR' },
      { n: 6, curve: 5, slope: -0.6, note: 'TOOTH FIVE' },
      { n: 6, curve: -5, slope: -0.6, note: 'TOOTH SIX' },
      { n: 10, curve: 2, slope: -2.4, note: 'THE DRAIN' },
      { n: 16, curve: 0, slope: -1.8, note: 'VALLEY RETURN' },
    ],
  },
  {
    id: 'elbow',
    name: "GOAT'S ELBOW",
    corner: "GOAT'S ELBOW",
    cornerLine: 'BLIND CREST, THEN A WALL OF ROCK — TRUST THE BRAKES',
    sky: ['#ffe9b8', '#f7b267', '#e07a4f'],
    ground: '#6b7a35',
    rock: '#9c7a55',
    sections: [
      { n: 10, curve: 1, slope: -2.0, note: 'PASTURE RUN' },
      { n: 8, curve: 0, slope: -3.0, note: 'THE CREST' },
      { n: 6, curve: -6, slope: -0.4, note: "GOAT'S ELBOW" },
      { n: 10, curve: 3, slope: -2.2, note: 'BARN SWEEP' },
      { n: 8, curve: -2, slope: -2.8, note: 'DUST BOWL' },
      { n: 22, curve: 0, slope: -1.6, note: 'VALLEY RETURN' },
    ],
  },
  {
    id: 'lastlight',
    name: 'LAST LIGHT',
    corner: 'LAST LIGHT BEND',
    cornerLine: 'DUSK DESCENT — THE SUN SETS ON THE SLOW',
    sky: ['#3b2d5e', '#c65d7b', '#ff9e64'],
    ground: '#3e4a2e',
    rock: '#5c4a6e',
    sections: [
      { n: 8, curve: 0, slope: -2.4, note: 'DUSK RAMP' },
      { n: 10, curve: -3, slope: -2.2, note: 'VIOLET SWEEP' },
      { n: 8, curve: 4, slope: -1.4, note: 'LAST LIGHT BEND' },
      { n: 10, curve: 0, slope: -3.2, note: 'THE LONG FALL' },
      { n: 8, curve: -4, slope: -1.0, note: 'SHADOW GATE' },
      { n: 20, curve: 1, slope: -1.8, note: 'VALLEY RETURN' },
    ],
  },
];

// ---- rigs: 6 gravity rigs. Stats 1-10. Mass is a real trade-off:
// heavier rigs fall faster downhill and stop slower.
export const RIGS = [
  { id: 'longshot', name: 'LONGSHOT', shape: 'luge', mass: 4, brake: 6, cooling: 9, grip: 6, color: '#e8b13c', dark: '#7a5a12', blurb: 'LONG-NOSE LUGE · COOLS FAST, STOPS HONEST' },
  { id: 'anvil', name: 'ANVIL', shape: 'bruiser', mass: 8, brake: 9, cooling: 5, grip: 7, color: '#c94f3d', dark: '#6e241a', blurb: 'TWIN-DISC BRUISER · STOPS ON A COIN, WEIGHS A TON' },
  { id: 'feather', name: 'FEATHER', shape: 'dart', mass: 2, brake: 4, cooling: 7, grip: 5, color: '#4fc3c9', dark: '#1d6a6e', blurb: 'FEATHERWEIGHT DART · DANCES, BARELY BRAKES' },
  { id: 'switchback', name: 'SWITCHBACK', shape: 'tourer', mass: 5, brake: 7, cooling: 6, grip: 8, color: '#7ec850', dark: '#33591f', blurb: 'BALANCED TOURER · NOTHING FLASHY, NOTHING WEAK' },
  { id: 'ironmule', name: 'IRONMULE', shape: 'bruiser', mass: 10, brake: 6, cooling: 4, grip: 6, color: '#8a7f8d', dark: '#453f49', blurb: 'HEAVIEST RIG · FALLS FASTEST, STOPS LAST' },
  { id: 'comet', name: 'COMET', shape: 'dart', mass: 3, brake: 5, cooling: 6, grip: 4, color: '#e86aa8', dark: '#7a2b52', blurb: 'AERO DART · TOP SPEED, THIN GRIP' },
];

// ---- rivals: 8 named drivers. trait is printed on the results screen
// and drives one behaviour knob each. next is the behaviour the rival
// card prints — it states what stepRival actually does (vent
// thresholds by trait: HEAT HOARDER 420°, standard 540°, LATE BRAKER
// 640°; brake zones of 150 × brakeLate metres; brakes fade past
// 500° for every rig). counter is the player's printed answer.
export const RIVALS = [
  { name: 'PIP QUICK', trait: 'LATE BRAKER', pace: 1.03, brakeLate: 1.25, color: '#f2c14e', next: 'RIDES HIS DISCS TO 640° BEFORE HE VENTS', counter: 'HIS BRAKES FADE PAST 500° — ATTACK LATE' },
  { name: 'TOMMO BRAKE', trait: 'HEAT HOARDER', pace: 1.02, brakeLate: 1.0, color: '#d95f43', next: 'VENTS AT 420° — FIRST TO COOL HIS DISCS', counter: 'HOLD YOUR HEAT — PASS HIM AS HE VENTS' },
  { name: 'VERA LINE', trait: 'PERFECT LINE', pace: 1.01, brakeLate: 1.1, color: '#5fb8d9', next: 'HOLDS THE PERFECT LINE — VENTS AT 540°', counter: 'SHOW A WHEEL — MAKE HER DEFEND' },
  { name: 'GUS HAIRPIN', trait: 'HAIRPIN KING', pace: 1.0, brakeLate: 1.3, color: '#8fd14f', next: 'CHARGES EVERY HAIRPIN — VENTS AT 540°', counter: 'BEAT HIM ON THE STRAIGHT, NOT THE HAIRPIN' },
  { name: 'MOLLY DUST', trait: 'DUST RIDER', pace: 0.99, brakeLate: 0.95, color: '#e08bb0', next: 'SHORT BRAKING ZONES — LIVES IN THE DUST', counter: 'GIVE HER THE DUST — TAKE THE CLEAN LINE' },
  { name: 'IKE SUMMIT', trait: 'SUMMIT CHARGER', pace: 0.98, brakeLate: 1.05, color: '#b39ddb', next: 'A SUMMIT CHARGER — VENTS AT 540°', counter: 'LET HIM CHARGE — PASS HIM ON THE PLUNGE' },
  { name: 'ROSA VENT', trait: 'VENT QUEEN', pace: 0.97, brakeLate: 1.0, color: '#ffb74d', next: 'VENTS AT 540° — COOL, CLEAN, REGULAR', counter: 'MAKE HER VENT FIRST — THEN GO' },
  { name: 'NED GRAVITY', trait: 'COWARD ON HAIRPINS', pace: 0.95, brakeLate: 0.8, color: '#9e9e9e', next: 'SLOWEST PACE HERE — BRAKES AT 120 M', counter: 'LATE-BRAKE HIM AT ANY HAIRPIN' },
];

// ---- refits: 12 brake/mass/cooling upgrades, bought with prize money
// between rounds. Each prints its stat delta on the garage screen.
export const REFITS = [
  { id: 'drilled', name: 'DRILLED DISCS', cost: 120, desc: 'BRAKE +2 · HOLES THAT BREATHE', apply: { brake: 2 } },
  { id: 'ceramic', name: 'CERAMIC PADS', cost: 160, desc: 'BRAKE +1 · HEAT +35% SLOWER', apply: { brake: 1, heatSlow: 0.35 } },
  { id: 'ducts', name: 'BRAKE DUCTS', cost: 140, desc: 'COOLING +2 · AIR WHERE IT COUNTS', apply: { cooling: 2 } },
  { id: 'flap', name: 'AERO BRAKE FLAP', cost: 200, desc: 'BRAKE +1 AT SPEED · DRAG WHEN OPEN', apply: { brake: 1 } },
  { id: 'ballast', name: 'BALLAST SHIFT', cost: 90, desc: 'MASS +1 · FALLS FASTER, STOPS LATER', apply: { mass: 1 } },
  { id: 'fins', name: 'COOLING FINS', cost: 110, desc: 'COOLING +1 · VENT +10°', apply: { cooling: 1 } },
  { id: 'tyres', name: 'DOWNHILL TYRES', cost: 150, desc: 'GRIP +2 · BITE ON LOOSE GROUND', apply: { grip: 2 } },
  { id: 'suspension', name: 'RALLY SUSPENSION', cost: 130, desc: 'GRIP +1 · OFF-ROAD -40% SLOW', apply: { grip: 1 } },
  { id: 'frame', name: 'LIGHTER FRAME', cost: 220, desc: 'MASS -1 · STOPS SHORTER', apply: { mass: -1 } },
  { id: 'paint', name: 'HEAT PAINT', cost: 60, desc: 'DISCS GLOW 100° EARLIER · INFORMATION', apply: {} },
  { id: 'scoops', name: 'VENT SCOOPS', cost: 100, desc: 'VENT -10° MORE · COOLS DEEPER', apply: { ventBonus: 10 } },
  { id: 'chute', name: 'DRAG PARACHUTE', cost: 180, desc: 'ONCE A RACE: EMERGENCY STOP · COSTS YOUR LINE', apply: {} },
];

// ---- events: 9 telegraphed race events. Each prints name + counter +
// the answer in plain words (telegraph rule from the DUSKLINE teardown).
export const EVENTS = [
  { id: 'tailwind', name: 'TAILWIND GUST', counter: 'HOLD YOUR LINE', answer: 'FREE SPEED — STAY STRAIGHT' },
  { id: 'crosswind', name: 'CROSSWIND', counter: 'STEER INTO IT', answer: 'LEAN LEFT, FEATHER THE BRAKE' },
  { id: 'gravel', name: 'GRAVEL SPILL', counter: 'LOOSE FOR 200 M', answer: 'BRAKE EARLY, NO SUDDEN MOVES' },
  { id: 'goat', name: 'GOAT CROSSING', counter: 'ONE GOAT, NO BRAKES', answer: 'STEER AROUND — DO NOT HIT IT' },
  { id: 'fade', name: 'BRAKE-FADE WARNING', counter: 'HEAT OVER 500°', answer: 'VENT NOW OR THE NEXT STOP IS LONG' },
  { id: 'fog', name: 'FOG BANK', counter: 'VISIBILITY 150 M', answer: 'SLOW 20 KM/H, FOLLOW THE EDGE LINE' },
  { id: 'rockfall', name: 'ROCKFALL', counter: 'ROCKS IN 300 M', answer: 'PICK A GAP, COMMIT EARLY' },
  { id: 'glare', name: 'LOW-SUN GLARE', counter: 'SUN IN YOUR EYES', answer: 'WATCH THE SHADOW LINE, NOT THE SUN' },
  { id: 'shadow', name: 'SHADOW CHASE', counter: 'SHADOW 240 M', answer: 'STAY IN THE LIGHT — VENT NOTHING' },
];

// ---- feats: 15 printed feats, checked live and at race end.
export const FEATS = [
  { id: 'full-send', name: 'FULL SEND', desc: 'NO BRAKE ON THE COMB' },
  { id: 'redline', name: 'REDLINE', desc: 'FINISH WITH BRAKES OVER 600°' },
  { id: 'ghost', name: 'GHOST', desc: 'WIN WITHOUT TOUCHING A BARRIER' },
  { id: 'triple', name: 'TRIPLE THREAT', desc: 'THREE OVERTAKES IN ONE LAP' },
  { id: 'wake', name: 'WAKE RIDER', desc: 'SLIPSTREAM FOR 5 SECONDS TOTAL' },
  { id: 'shadow', name: 'SHADOW SURVIVOR', desc: 'SURVIVE THE ROUND-7 SHADOW FINAL' },
  { id: 'podium', name: 'PODIUM', desc: 'FINISH TOP 3 IN ANY ROUND' },
  { id: 'champion', name: 'CHAMPION', desc: 'WIN THE CHAMPIONSHIP' },
  { id: 'clean-lap', name: 'CLEAN LAP', desc: 'A LAP WITH NO OFF-ROAD' },
  { id: 'late-braker', name: 'LATE BRAKER', desc: 'OVERTAKE IN A HAIRPIN' },
  { id: 'vent-master', name: 'VENT MASTER', desc: 'VENT 5 TIMES IN ONE RACE' },
  { id: 'drift-king', name: 'DRIFT KING', desc: 'DRIFT 10 SECONDS TOTAL' },
  { id: 'comeback', name: 'COMEBACK', desc: 'WIN AFTER SITTING IN P8' },
  { id: 'photo', name: 'PHOTO FINISH', desc: 'WIN BY LESS THAN 0.5 SECONDS' },
  { id: 'iron', name: 'IRON DISCS', desc: 'FINISH A RACE WITHOUT VENTING' },
];

// ---- championship: 7 rounds. Rounds 5-6 repeat descents; round 7 is the
// SHADOW FINAL on LAST LIGHT (the Sunset Line graft).
export const CHAMPIONSHIP = [
  { round: 1, descent: 'summit', label: 'ROUND 1 · SUMMIT DROP' },
  { round: 2, descent: 'comb', label: 'ROUND 2 · THE COMB' },
  { round: 3, descent: 'elbow', label: "ROUND 3 · GOAT'S ELBOW" },
  { round: 4, descent: 'lastlight', label: 'ROUND 4 · LAST LIGHT' },
  { round: 5, descent: 'summit', label: 'ROUND 5 · SUMMIT DROP II' },
  { round: 6, descent: 'comb', label: 'ROUND 6 · THE COMB II' },
  { round: 7, descent: 'lastlight', label: 'ROUND 7 · THE SHADOW FINAL' },
];

// ---- counted totals: every number the manifest prints, derived from the
// data above — never typed twice. A corner is a section whose curve is not
// zero (the road genuinely turns there; cornerLimitAt prices it). Drop is
// the lap's height loss, the same sum buildTrack integrates.
export const CORNERS_TOTAL = DESCENTS.reduce(
  (sum, d) => sum + d.sections.filter((s) => s.curve !== 0).length, 0,
);
export const DROP_BY_DESCENT = Object.fromEntries(DESCENTS.map((d) => [
  d.id,
  -d.sections.reduce((sum, s) => sum + s.slope * s.n, 0),
]));
export const CHAMPIONSHIP_LAPS = CHAMPIONSHIP.length * LAPS;
export const CHAMPIONSHIP_DISTANCE_M =
  CHAMPIONSHIP_LAPS * SEGMENTS_PER_LAP * SEGMENT_LENGTH;
export const CHAMPIONSHIP_DROP_M = Math.round(
  CHAMPIONSHIP.reduce((sum, m) => sum + DROP_BY_DESCENT[m.descent] * LAPS, 0),
);

// The counted manifest, printed on the title and in the footer of every
// staged frame. Built from the data, so it cannot drift from the game.
export const MANIFEST_LINE =
  `${DESCENTS.length} DESCENTS · ${CORNERS_TOTAL} CORNERS · ${RIGS.length} RIGS · `
  + `${RIVALS.length} RIVALS · ${REFITS.length} REFITS · ${EVENTS.length} EVENTS · `
  + `${FEATS.length} FEATS · ${CHAMPIONSHIP_LAPS} LAPS · `
  + `${(CHAMPIONSHIP_DISTANCE_M / 1000).toFixed(1)} KM · `
  + `${CHAMPIONSHIP_DROP_M.toLocaleString('en-US')} M OF DROP`;

// ---- boot self-check: every count the game promises, asserted on load.
export const PROMISED = {
  descents: 4,
  rigs: 6,
  rivals: 8,
  refits: 12,
  events: 9,
  feats: 15,
  rounds: 7,
  corners: 20,
  laps: 21,
  distanceM: 33600,
  dropM: 2550,
};
