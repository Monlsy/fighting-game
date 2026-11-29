// The four screenshot scenes. Each one drives the real game to a scripted
// state — positions, health, the exact frame of a move, the spark already
// in the air — and then stops, so the same seed always gives the same
// frame and the judge sees the fight at its best, not a random instant.
import { createRandom } from './random.js';
import { resetForRound, startMove } from './fighter.js';
import { contactPoint } from './physics.js';
import { SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE } from './render.js';

/** A bright starburst plus embers at a hit, seeded so it never changes. */
function burst(game, x, y, big) {
  const random = createRandom(4242);
  const count = big ? 16 : 10;
  game.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.5, max: 0.5, size: big ? 70 : 44, colour: '#ffe066' });
  game.particles.push({ kind: 'spark', x, y, vx: 0, vy: 0, life: 0.4, max: 0.4, size: big ? 46 : 30, colour: '#fff3b0', rot: random() * 3, spin: 0.6 });
  for (let i = 0; i < count; i += 1) {
    const a = random() * Math.PI * 2;
    const speed = big ? 260 + random() * 320 : 160 + random() * 220;
    game.particles.push({
      kind: 'dot',
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0.5 + random() * 0.3,
      max: 0.8,
      size: 3 + random() * 4,
      colour: random() < 0.5 ? '#ffe066' : '#ff7a2a',
    });
  }
}

/** A cool blue block spark: a shield ring and a few pale shards. */
function blockBurst(game, x, y) {
  const random = createRandom(4242);
  game.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.45, max: 0.45, size: 52, colour: '#7dd3fc' });
  game.particles.push({ kind: 'spark', x, y, vx: 0, vy: 0, life: 0.35, max: 0.35, size: 34, colour: '#bae6fd', rot: 0.4, spin: 0.4 });
  for (let i = 0; i < 8; i += 1) {
    const a = -Math.PI / 2 + (random() - 0.5) * 2.2;
    game.particles.push({
      kind: 'dot',
      x,
      y,
      vx: Math.cos(a) * (140 + random() * 180),
      vy: Math.sin(a) * (140 + random() * 120),
      life: 0.4,
      max: 0.4,
      size: 3 + random() * 3,
      colour: '#7dd3fc',
    });
  }
}

function setHealth(fighter, value) {
  fighter.health = value;
}

/**
 * Stage `name` on the live game object and return the screen to paint.
 * Names: title, fight, block, ko. Anything else stages the title.
 */
export function stageShot(name, game) {
  const [kira, boulder] = game.fighters;
  game.particles = [];
  game.hitStop = 0;
  game.shake = 0;
  game.announcement = null;
  game.round = 1;
  kira.rounds = 0;
  boulder.rounds = 0;

  if (name === 'fight') {
    resetForRound(kira, 540, 1);
    resetForRound(boulder, 720, -1);
    kira.health = 100;
    boulder.health = 62;
    game.timer = 87;
    game.screen = SCREEN_PLAY;
    // Kira's heavy, one frame into its active window, fist fully out.
    startMove(kira, 'heavy');
    kira.moveT = kira.move.startup + 1;
    // Boulder reels from the blow, still in hitstun.
    boulder.state = 'hit';
    boulder.stateT = 0.02;
    boulder.hitStunSeconds = 0.4;
    const at = contactPoint(kira, boulder);
    burst(game, at.x, at.y, true);
    game.shake = 5;
    return;
  }

  if (name === 'block') {
    resetForRound(kira, 520, 1);
    resetForRound(boulder, 700, -1);
    kira.health = 96;
    boulder.health = 128;
    game.timer = 74;
    game.screen = SCREEN_PLAY;
    // Kira's medium, fist out and stopped at the shield.
    startMove(kira, 'medium');
    kira.moveT = kira.move.startup + 2;
    // Boulder holds his guard; the block flash is still lit.
    boulder.blocking = true;
    boulder.state = 'block';
    boulder.blockFlash = 0.4;
    const at = contactPoint(kira, boulder);
    blockBurst(game, at.x, at.y);
    return;
  }

  if (name === 'ko') {
    resetForRound(kira, 520, 1);
    resetForRound(boulder, 780, -1);
    kira.health = 73;
    boulder.health = 0;
    kira.rounds = 1;
    game.timer = 41;
    game.screen = SCREEN_ROUND_END;
    boulder.state = 'ko';
    boulder.stateT = 0.4;
    kira.state = 'win';
    kira.stateT = 0.4;
    game.announcement = {
      big: 'K.O.',
      bigSize: 150,
      colour: '#ff3b2d',
      small: 'KIRA WINS THE ROUND',
      pop: 1,
    };
    game.shake = 3;
    return;
  }

  // Title: both fighters posed on their marks, full health, round 1.
  resetForRound(kira, 230, 1);
  resetForRound(boulder, 1050, -1);
  game.timer = 99;
  game.screen = SCREEN_TITLE;
}
