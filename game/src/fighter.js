// One fighter: its body, its state machine and its moves. It knows nothing
// about the other fighter, the keys or the screen — the loop feeds it
// intents, physics moves it, and this file decides what a hit does to it.
//
// States: idle, walk, jump, attack, hit, blockstun, block, ko, win.
// `stateT` is seconds spent in the current state; `moveT` is frames spent
// in the current move, so startup/active/recovery read off the move table.
import { FIGHTER_DEFS, GROUND_Y, STEP } from './config.js';

export function createFighter(id, x, facing) {
  const def = FIGHTER_DEFS[id];
  return {
    def,
    id,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    onGround: true,
    state: 'idle',
    stateT: 0,
    move: null,
    moveKind: null,
    moveT: 0,
    hitDone: false,
    health: def.hp,
    maxHealth: def.hp,
    rounds: 0,
    blocking: false,
    blockFlash: 0,
    walkPhase: 0,
    lungeX: 0,
  };
}

/** Put a fighter back on its mark, whole, for the next round. */
export function resetForRound(fighter, x, facing) {
  fighter.x = x;
  fighter.y = GROUND_Y;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.onGround = true;
  fighter.state = 'idle';
  fighter.stateT = 0;
  fighter.move = null;
  fighter.moveKind = null;
  fighter.moveT = 0;
  fighter.hitDone = false;
  fighter.health = fighter.maxHealth;
  fighter.blocking = false;
  fighter.blockFlash = 0;
  fighter.lungeX = 0;
}

/** Can this fighter start something new right now? */
export function canAct(fighter) {
  return fighter.state === 'idle' || fighter.state === 'walk' || fighter.state === 'jump';
}

/** Start a move. Returns false when the fighter cannot move right now. */
export function startMove(fighter, kind) {
  if (!canAct(fighter)) return false;
  const move = fighter.def.moves[kind];
  if (!move) return false;
  fighter.state = 'attack';
  fighter.stateT = 0;
  fighter.move = move;
  fighter.moveKind = kind;
  fighter.moveT = 0;
  fighter.hitDone = false;
  fighter.lungeX = 0;
  return true;
}

/** Which phase of its move the fighter is in: startup, active or recovery. */
export function movePhase(fighter) {
  if (fighter.state !== 'attack' || !fighter.move) return null;
  if (fighter.moveT < fighter.move.startup) return 'startup';
  if (fighter.moveT < fighter.move.startup + fighter.move.active) return 'active';
  return 'recovery';
}

/** 0..1 through the current move, for drawing the arm out and back. */
export function moveProgress(fighter) {
  if (fighter.state !== 'attack' || !fighter.move) return 0;
  const total = fighter.move.startup + fighter.move.active + fighter.move.recovery;
  return Math.min(1, fighter.moveT / total);
}

/**
 * How far the punching fist has travelled, 0 at the shoulder and 1 fully
 * extended: it snaps out during startup, holds through the active frames,
 * and comes back during recovery.
 */
export function punchExtension(fighter) {
  if (fighter.state !== 'attack' || !fighter.move) return 0;
  const { startup, active, recovery } = fighter.move;
  const t = fighter.moveT;
  if (t < startup) return (t / startup) * 0.55;
  if (t < startup + active) return 1;
  return Math.max(0, 1 - ((t - startup - active) / recovery) * 0.9);
}

/** The fighter is holding block, on the ground, facing the fight. */
export function isBlocking(fighter) {
  return fighter.blocking && fighter.onGround && (fighter.state === 'idle' || fighter.state === 'walk' || fighter.state === 'block');
}

/**
 * Land a move on this fighter. Returns what happened: 'hit' or 'blocked',
 * the damage actually dealt, and the stun to apply. A blocked hit chips a
 * tenth of its damage and never kills — chip damage stops at 1 health.
 */
export function takeHit(fighter, move, blocked) {
  if (blocked) {
    const chip = Math.max(1, Math.round(move.damage * 0.1));
    fighter.health = Math.max(1, fighter.health - chip);
    fighter.state = 'blockstun';
    fighter.stateT = 0;
    fighter.blockStunSeconds = (move.blockstun * STEP);
    fighter.blockFlash = 0.45;
    return { kind: 'blocked', damage: chip, stun: move.blockstun };
  }
  fighter.health = Math.max(0, fighter.health - move.damage);
  fighter.state = 'hit';
  fighter.stateT = 0;
  fighter.hitStunSeconds = (move.hitstun * STEP);
  fighter.move = null;
  fighter.moveKind = null;
  return { kind: 'hit', damage: move.damage, stun: move.hitstun };
}

/** Advance the fighter's own timers by one fixed step. */
export function updateFighter(fighter, dt) {
  fighter.stateT += dt;
  if (fighter.blockFlash > 0) fighter.blockFlash = Math.max(0, fighter.blockFlash - dt);
  if (fighter.state === 'attack' && fighter.move) {
    fighter.moveT += 1;
    const total = fighter.move.startup + fighter.move.active + fighter.move.recovery;
    if (fighter.moveT >= total) {
      fighter.state = fighter.onGround ? 'idle' : 'jump';
      fighter.stateT = 0;
      fighter.move = null;
      fighter.moveKind = null;
    }
  }
  if (fighter.state === 'hit' && fighter.stateT >= (fighter.hitStunSeconds ?? 0.3)) {
    fighter.state = 'idle';
    fighter.stateT = 0;
  }
  if (fighter.state === 'blockstun' && fighter.stateT >= (fighter.blockStunSeconds ?? 0.2)) {
    fighter.state = 'idle';
    fighter.stateT = 0;
  }
  if (fighter.state === 'walk') fighter.walkPhase += dt * 11;
}

/** How far a body leans back while reeling from a hit, in radians. */
export function hitLean(fighter) {
  if (fighter.state !== 'hit') return 0;
  return Math.max(0, 0.28 - fighter.stateT * 0.5);
}
