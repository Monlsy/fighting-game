// EMBER FIST — every tuning number, colour and move in one place, so a
// balance change is a single edit here and never a hunt through the loop,
// the fighters or the renderer. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on
// the size of the screen it is drawn on.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const GROUND_Y = 600;
export const STEP = 1 / 60;
export const ROUND_SECONDS = 99;
export const ROUNDS_TO_WIN = 2;
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = 1210;
export const GRAVITY = 2500;

/** Frames the whole fight freezes when a blow lands (60 fps, so 4 is ~67 ms). */
export const HITSTOP = { light: 4, medium: 5, heavy: 8 };

/** A blocked hit still chips this share of its damage, at least 1. */
export const CHIP_FRACTION = 0.1;

/** How close the two bodies stand when they touch, in pixels. */
export const BODY_GAP = 8;

/** Frames of hit-stop when a round ends in a KO, plus the slow shake. */
export const KO_FREEZE = 22;

/**
 * One move: startup frames before the fist is live, active frames it can
 * hit, recovery frames before the fighter can act again, reach in pixels
 * from the fighter's centre, damage, knockback in px/s, stun on hit and on
 * block, and how far the fighter lunges forward as it comes out.
 */
function move(startup, active, recovery, reach, damage, knockback, hitstun, blockstun, lunge, hitstop) {
  return { startup, active, recovery, reach, damage, knockback, hitstun, blockstun, lunge, hitstop };
}

export const FIGHTER_DEFS = {
  kira: {
    id: 'kira',
    name: 'KIRA',
    epithet: 'THE EMBER STRIKER',
    colour: '#ff5a2a',
    dark: '#a92c08',
    trim: '#ffd166',
    skin: '#f2c19b',
    hp: 100,
    speed: 350,
    jumpSpeed: 880,
    width: 62,
    height: 168,
    // Fast hands, short arms: her heavy is a lunging ember punch.
    moves: {
      light: move(4, 4, 8, 72, 5, 90, 14, 10, 40, HITSTOP.light),
      medium: move(8, 5, 14, 112, 9, 170, 18, 13, 90, HITSTOP.medium),
      heavy: move(16, 6, 24, 162, 16, 340, 26, 18, 240, HITSTOP.heavy),
    },
  },
  boulder: {
    id: 'boulder',
    name: 'BOULDER',
    epithet: 'THE STONE GRAPPLER',
    colour: '#4f7ec2',
    dark: '#2c4a78',
    trim: '#c8d6ea',
    skin: '#e8b98d',
    hp: 140,
    speed: 215,
    jumpSpeed: 760,
    width: 96,
    height: 198,
    // Slow hands, huge arms: his heavy is a telegraphed haymaker that
    // flattens anything it catches, if it catches anything.
    moves: {
      light: move(7, 5, 13, 76, 7, 120, 16, 11, 30, HITSTOP.light),
      medium: move(12, 6, 19, 114, 13, 220, 20, 14, 70, HITSTOP.medium),
      heavy: move(23, 7, 33, 174, 22, 460, 30, 20, 190, HITSTOP.heavy),
    },
  },
};

export const PALETTE = {
  skyTop: '#1a1030',
  skyMid: '#3b1d4e',
  skyLow: '#7a2e3d',
  sun: '#ffb347',
  ground: '#241a2e',
  groundLine: '#4a2c4a',
  panel: '#171221',
  text: '#f5efe6',
  muted: '#b9a8c9',
  timer: '#ffd166',
  p1bar: '#ff5a2a',
  p2bar: '#4f7ec2',
  spark: '#ffe066',
  block: '#7dd3fc',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
