// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, round end, match end and paused. A round is best of
// three: first to two round wins takes the match.
//
// ?seed=N fixes the sparks. ?shot=title|fight|block|ko (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { HITSTOP, ROUND_SECONDS, ROUNDS_TO_WIN, STEP, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createRandom } from './random.js';
import { canAct, createFighter, isBlocking, movePhase, resetForRound, startMove, takeHit, updateFighter } from './fighter.js';
import { applyIntent, applyKnockback, applyLunge, attackHits, contactPoint, faceEachOther, integrate, separate } from './physics.js';
import { ACTION_CONFIRM, ACTION_PAUSE, PLAYER_KEYS, createInput, readPlayer } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_MATCH_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 4242;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const input = createInput();
input.attach();
const audio = createAudio();
const renderer = createRenderer(canvas);

const game = {
  screen: SCREEN_TITLE,
  time: 0,
  fighters: [createFighter('kira', 400, 1), createFighter('boulder', 880, -1)],
  timer: ROUND_SECONDS,
  round: 1,
  hitStop: 0,
  shake: 0,
  particles: [],
  announcement: null,
  announceT: 0,
  introT: 0,
  roundEndT: 0,
  matchWinner: null,
  loser: null,
  roundWinner: null,
};

/** Show a big centre announcement for `seconds`, then clear it. */
function announce(big, small, seconds, colour, bigSize) {
  game.announcement = { big, small, colour, bigSize, pop: 0 };
  game.announceT = seconds;
}

/** Fresh round: fighters on their marks, full health, ROUND n then FIGHT. */
function startRound() {
  const [kira, boulder] = game.fighters;
  resetForRound(kira, 420, 1);
  resetForRound(boulder, 860, -1);
  game.timer = ROUND_SECONDS;
  game.particles = [];
  game.hitStop = 0;
  game.shake = 0;
  game.roundWinner = null;
  game.screen = SCREEN_PLAY;
  game.introT = 1.1;
  announce(`ROUND ${game.round}`, null, 1.1, '#ffd166', 84);
  audio.bell();
}

/** The whole match from the title screen: pips cleared, round 1. */
function startMatch() {
  game.fighters[0].rounds = 0;
  game.fighters[1].rounds = 0;
  game.round = 1;
  game.matchWinner = null;
  game.loser = null;
  startRound();
}

function endRound(winner, loser, how) {
  game.roundWinner = winner;
  winner.state = 'win';
  winner.stateT = 0;
  winner.vx = 0;
  loser.state = how === 'ko' ? 'ko' : 'idle';
  loser.stateT = 0;
  loser.vx = 0;
  winner.rounds += 1;
  game.screen = SCREEN_ROUND_END;
  game.roundEndT = 3.0;
  if (how === 'ko') {
    announce('K.O.', `${winner.def.name} WINS THE ROUND`, 3.0, '#ff3b2d', 150);
    audio.ko();
    game.shake = 14;
    // A half-second freeze on the KO so the blow lands before the card.
    game.hitStop = HITSTOP.heavy * 2 * STEP;
  } else {
    announce('TIME UP', `${winner.def.name} WINS THE ROUND`, 3.0, '#ffd166', 96);
    audio.bell();
  }
  if (status) status.textContent = `${winner.def.name} wins round ${game.round}.`;
}

function endMatch(winner, loser) {
  game.matchWinner = winner;
  game.loser = loser;
  game.screen = SCREEN_MATCH_END;
  game.announcement = null;
  if (status) status.textContent = `${winner.def.name} wins the match.`;
}

/** One spark burst at a hit: a star, a ring and embers flying out. */
function spawnHitSpark(at, kind, randomSource) {
  const big = kind === 'heavy';
  game.particles.push({ kind: 'ring', x: at.x, y: at.y, vx: 0, vy: 0, life: 0.35, max: 0.35, size: big ? 64 : 40, colour: '#ffe066' });
  game.particles.push({ kind: 'spark', x: at.x, y: at.y, vx: 0, vy: 0, life: 0.3, max: 0.3, size: big ? 42 : 28, colour: '#fff3b0', rot: randomSource() * 3, spin: big ? 1.2 : 0.6 });
  const count = big ? 16 : 9;
  for (let i = 0; i < count; i += 1) {
    const a = randomSource() * Math.PI * 2;
    const speed = big ? 240 + randomSource() * 320 : 140 + randomSource() * 200;
    game.particles.push({
      kind: 'dot',
      x: at.x,
      y: at.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0.4 + randomSource() * 0.3,
      max: 0.7,
      size: 3 + randomSource() * 4,
      colour: randomSource() < 0.5 ? '#ffe066' : '#ff7a2a',
    });
  }
}

function spawnBlockSpark(at, randomSource) {
  game.particles.push({ kind: 'ring', x: at.x, y: at.y, vx: 0, vy: 0, life: 0.3, max: 0.3, size: 48, colour: '#7dd3fc' });
  game.particles.push({ kind: 'spark', x: at.x, y: at.y, vx: 0, vy: 0, life: 0.25, max: 0.25, size: 30, colour: '#bae6fd', rot: 0.4, spin: 0.4 });
  for (let i = 0; i < 7; i += 1) {
    const a = -Math.PI / 2 + (randomSource() - 0.5) * 2.2;
    game.particles.push({
      kind: 'dot',
      x: at.x,
      y: at.y,
      vx: Math.cos(a) * (140 + randomSource() * 160),
      vy: Math.sin(a) * (140 + randomSource() * 100),
      life: 0.35,
      max: 0.35,
      size: 3 + randomSource() * 3,
      colour: '#7dd3fc',
    });
  }
}

function updateParticles(dt) {
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      game.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    if (p.spin) p.rot += p.spin * dt * 6;
  }
}

/** Resolve every live fist against the other fighter, once per swing. */
function resolveCombat() {
  const [a, b] = game.fighters;
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    if (movePhase(attacker) !== 'active' || attacker.hitDone) continue;
    if (!attackHits(attacker, defender)) continue;
    attacker.hitDone = true;
    const at = contactPoint(attacker, defender);
    const blocked = isBlocking(defender) && defender.facing === -attacker.facing;
    const result = takeHit(defender, attacker.move, blocked);
    if (result.kind === 'blocked') {
      spawnBlockSpark(at, random);
      audio.block();
      applyKnockback(defender, attacker.x, attacker.move.knockback * 0.45, false);
      game.hitStop = 0.03;
      game.shake = Math.max(game.shake, 2);
    } else {
      spawnHitSpark(at, attacker.moveKind, random);
      audio.punch(attacker.moveKind);
      applyKnockback(defender, attacker.x, attacker.move.knockback, attacker.moveKind === 'heavy');
      game.hitStop = attacker.move.hitstop * STEP;
      game.shake = Math.max(game.shake, attacker.moveKind === 'heavy' ? 9 : 4);
      if (defender.health <= 0) {
        endRound(attacker, defender, 'ko');
        return;
      }
    }
  }
}

function step(dt) {
  game.time += dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
  if (game.announceT > 0) {
    game.announceT -= dt;
    if (game.announcement) game.announcement.pop = Math.min(1, game.announcement.pop + dt * 6);
    if (game.announceT <= 0 && game.screen === SCREEN_PLAY) game.announcement = null;
  }
  if (game.hitStop > 0) {
    game.hitStop -= dt;
    return;
  }
  if (game.screen !== SCREEN_PLAY) {
    updateParticles(dt);
    for (const fighter of game.fighters) updateFighter(fighter, dt);
    if (game.screen === SCREEN_ROUND_END) {
      game.roundEndT -= dt;
      if (game.roundEndT <= 0) {
        const winner = game.roundWinner;
        if (winner.rounds >= ROUNDS_TO_WIN) {
          endMatch(winner, game.fighters.find((f) => f !== winner));
        } else {
          game.round += 1;
          startRound();
        }
      }
    }
    return;
  }

  // Round intro: fighters hold still until FIGHT.
  if (game.introT > 0) {
    game.introT -= dt;
    if (game.introT <= 0) announce('FIGHT!', null, 0.7, '#ffffff', 96);
    updateParticles(dt);
    for (const fighter of game.fighters) updateFighter(fighter, dt);
    return;
  }

  game.timer -= dt;
  if (game.timer <= 0) {
    game.timer = 0;
    const [a, b] = game.fighters;
    if (a.health === b.health) {
      // A drawn round replays: nobody takes the pip.
      game.round += 1;
      startRound();
      return;
    }
    const winner = a.health > b.health ? a : b;
    endRound(winner, winner === a ? b : a, 'time');
    return;
  }

  const intent1 = readPlayer(input, PLAYER_KEYS.p1);
  const intent2 = readPlayer(input, PLAYER_KEYS.p2);
  const [kira, boulder] = game.fighters;

  if (intent1.attack && canAct(kira)) {
    if (startMove(kira, intent1.attack)) audio.whiff();
  }
  if (intent2.attack && canAct(boulder)) {
    if (startMove(boulder, intent2.attack)) audio.whiff();
  }
  if (intent1.jump && kira.onGround && canAct(kira)) audio.jump();
  if (intent2.jump && boulder.onGround && canAct(boulder)) audio.jump();

  applyIntent(kira, intent1, dt);
  applyIntent(boulder, intent2, dt);
  applyLunge(kira, dt);
  applyLunge(boulder, dt);
  for (const fighter of game.fighters) {
    integrate(fighter, dt);
    updateFighter(fighter, dt);
  }
  faceEachOther(kira, boulder);
  separate(kira, boulder);
  resolveCombat();
  updateParticles(dt);
  input.endFrame();
}

function onConfirm() {
  audio.unlock();
  if (game.screen === SCREEN_TITLE) startMatch();
  else if (game.screen === SCREEN_MATCH_END) startMatch();
  else if (game.screen === SCREEN_ROUND_END) {
    // Skip the wait: go straight to the next round or the match card.
    game.roundEndT = 0;
  }
}

function onPause() {
  if (game.screen === SCREEN_PLAY) {
    game.screen = SCREEN_PAUSED;
    game.announcement = null;
  } else if (game.screen === SCREEN_PAUSED) {
    game.screen = SCREEN_PLAY;
  }
}

window.addEventListener('keydown', (event) => {
  if (event.code === ACTION_CONFIRM) onConfirm();
  if (event.code === ACTION_PAUSE) onPause();
});
canvas.addEventListener('pointerdown', () => {
  audio.unlock();
  onConfirm();
});

// ---- the loop: fixed 1/60 s steps, several in a slow frame, none in a fast one ----
const MAX_FRAME = 0.25;
let last = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    step(STEP);
    accumulator -= STEP;
  }
  // Presses live for one animation frame: anything the steps did not
  // consume (a tap during a round-end card) is forgotten, not queued.
  input.endFrame();
  renderer.draw(game);
  requestAnimationFrame(frame);
}

canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

// A debug handle for play-testing: window.__ember is the live game state.
window.__ember = game;

if (shot) {
  // A staged screenshot: set the scene, paint it twice, signal readiness.
  stageShot(shot, game);
  game.time = 1.2;
  renderer.draw(game);
  renderer.draw(game);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
