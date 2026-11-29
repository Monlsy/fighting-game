// Movement and collision: walking, jumping, gravity, the arena walls, the
// two bodies never overlapping, and the one question combat asks — does this
// punch reach that fighter right now?
import { ARENA_LEFT, ARENA_RIGHT, BODY_GAP, GRAVITY, GROUND_Y, STEP } from './config.js';
import { movePhase } from './fighter.js';

/**
 * Steer a fighter from its intent for this frame: -1/0/1 to walk, a jump
 * request, and whether it is holding block. Walking and jumping are refused
 * while attacking, reeling or stunned; blocking roots the fighter in place.
 */
export function applyIntent(fighter, intent, dt) {
  if (fighter.state === 'ko' || fighter.state === 'win') {
    fighter.vx = 0;
    return;
  }
  const busy = fighter.state === 'attack' || fighter.state === 'hit' || fighter.state === 'blockstun';
  fighter.blocking = Boolean(intent.block) && fighter.onGround && !busy;
  if (busy || fighter.blocking) {
    // A reeling fighter keeps sliding from the knockback; an attacker or a
    // blocker plants their feet.
    if (fighter.state !== 'hit') fighter.vx = 0;
    if (fighter.state === 'idle' || fighter.state === 'walk') {
      fighter.state = fighter.blocking ? 'block' : 'idle';
      fighter.stateT = 0;
    }
    return;
  }
  if (intent.jump && fighter.onGround && (fighter.state === 'idle' || fighter.state === 'walk')) {
    fighter.vy = -fighter.def.jumpSpeed;
    fighter.onGround = false;
    fighter.state = 'jump';
    fighter.stateT = 0;
  }
  const speed = fighter.def.speed;
  fighter.vx = intent.move * speed;
  if (fighter.onGround) {
    if (intent.move !== 0) {
      if (fighter.state !== 'walk') {
        fighter.state = 'walk';
        fighter.stateT = 0;
      }
    } else if (fighter.state === 'walk' || fighter.state === 'block') {
      fighter.state = 'idle';
      fighter.stateT = 0;
    }
  }
}

/** Integrate velocity, land on the ground, stay inside the arena. */
export function integrate(fighter, dt) {
  if (!fighter.onGround) fighter.vy += GRAVITY * dt;
  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;
  // Ground friction bleeds off knockback so a reeling fighter slides to a stop.
  if (fighter.onGround && (fighter.state === 'hit' || fighter.state === 'blockstun')) {
    fighter.vx -= fighter.vx * Math.min(1, 8 * dt);
  }
  if (fighter.y >= GROUND_Y) {
    fighter.y = GROUND_Y;
    fighter.vy = 0;
    if (!fighter.onGround) {
      fighter.onGround = true;
      if (fighter.state === 'jump') {
        fighter.state = 'idle';
        fighter.stateT = 0;
      }
    }
  }
  const half = fighter.def.width / 2;
  fighter.x = Math.max(ARENA_LEFT + half, Math.min(ARENA_RIGHT - half, fighter.x));
}

/** Each fighter faces the other; called every step so a jump-over turns them. */
export function faceEachOther(a, b) {
  if (a.state === 'ko' || b.state === 'ko') return;
  const dir = b.x >= a.x ? 1 : -1;
  if (a.state !== 'attack') a.facing = dir;
  if (b.state !== 'attack') b.facing = -dir;
}

/** Push two overlapping bodies apart so they stand BODY_GAP apart. */
export function separate(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 + BODY_GAP;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  a.x -= push * dir;
  b.x += push * dir;
  const halfA = a.def.width / 2;
  const halfB = b.def.width / 2;
  a.x = Math.max(ARENA_LEFT + halfA, Math.min(ARENA_RIGHT - halfA, a.x));
  b.x = Math.max(ARENA_LEFT + halfB, Math.min(ARENA_RIGHT - halfB, b.x));
}

/**
 * Does the attacker's live fist reach the defender? The fist travels from
 * the attacker's shoulder out to the move's reach, and it only counts while
 * both fighters are near the ground — no punching someone over your head.
 */
export function attackHits(attacker, defender) {
  if (movePhase(attacker) !== 'active') return false;
  if (attacker.hitDone) return false;
  if (defender.state === 'ko') return false;
  const reach = attacker.move.reach + attacker.def.width / 2;
  const distance = Math.abs(defender.x - attacker.x);
  const fist = distance - defender.def.width / 2;
  if (fist > reach) return false;
  // A jump attack whiffs over a crouching guard; a ground attack cannot
  // reach a fighter high in the air.
  if (Math.abs(attacker.y - defender.y) > 90) return false;
  return true;
}

/** Where the fist meets the defender: the spark and the sound come from here. */
export function contactPoint(attacker, defender) {
  const nearEdge = defender.x + defender.facing * (defender.def.width / 2);
  const chestY = defender.y - defender.def.height * 0.62;
  return { x: nearEdge, y: chestY };
}

/** Shove a fighter away from the blow, and up a touch on a heavy one. */
export function applyKnockback(fighter, fromX, knockback, heavy) {
  const dir = fighter.x >= fromX ? 1 : -1;
  fighter.vx = dir * knockback;
  if (heavy && fighter.onGround) {
    fighter.vy = -140;
    fighter.onGround = false;
  }
}

/** A lunge carries the attacker forward as its heavy move comes out. */
export function applyLunge(fighter, dt) {
  if (fighter.state !== 'attack' || !fighter.move) return;
  if (movePhase(fighter) !== 'startup') return;
  fighter.x += fighter.facing * fighter.move.lunge * dt * 2.4;
  fighter.x = Math.max(ARENA_LEFT + fighter.def.width / 2, Math.min(ARENA_RIGHT - fighter.def.width / 2, fighter.x));
}

/** Seconds of hit-stop a landed move freezes the fight for. */
export function hitStopSeconds(move) {
  return (move.hitstop * STEP);
}
