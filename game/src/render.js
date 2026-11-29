// Everything the eye sees: the dusk rooftop stage, the two fighters drawn
// as vector shapes (slim red Kira with her scarf, broad blue Boulder with
// his belt), the hit sparks and block shields, the health bars, the timer,
// and every screen from the title to the K.O.
import { FONT, GROUND_Y, PALETTE, ROUND_SECONDS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { hitLean, moveProgress, punchExtension } from './fighter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_MATCH_END = 'matchEnd';
export const SCREEN_PAUSED = 'paused';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function outlineText(ctx, str, x, y, size, fill, stroke, weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = size / 8;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const ghost = new Map();

  /** A health bar that drains at once and leaves a pale ghost that catches up. */
  function healthBar(fighter, x, y, w, alignRight) {
    const shown = ghost.get(fighter.id) ?? fighter.health;
    ghost.set(fighter.id, shown + (fighter.health - shown) * 0.06);
    const ratio = Math.max(0, fighter.health / fighter.maxHealth);
    const ghostRatio = Math.max(0, shown / fighter.maxHealth);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 3, y - 3, w + 6, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#3a2f45';
    roundRect(ctx, x, y, w, 24, 5);
    ctx.fill();
    const barColour = fighter.id === 'kira' ? PALETTE.p1bar : PALETTE.p2bar;
    const ghostW = w * ghostRatio;
    const hpW = w * ratio;
    ctx.fillStyle = '#ffd166';
    if (alignRight) {
      roundRect(ctx, x + w - ghostW, y, ghostW, 24, 5);
    } else {
      roundRect(ctx, x, y, ghostW, 24, 5);
    }
    ctx.fill();
    ctx.fillStyle = barColour;
    if (alignRight) {
      roundRect(ctx, x + w - hpW, y, hpW, 24, 5);
    } else {
      roundRect(ctx, x, y, hpW, 24, 5);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, 24, 5);
    ctx.stroke();
    ctx.restore();
  }

  function pips(fighter, x, y, alignRight) {
    for (let i = 0; i < 2; i += 1) {
      const px = alignRight ? x - i * 26 : x + i * 26;
      ctx.beginPath();
      ctx.arc(px, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < fighter.rounds ? '#ffd166' : 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawStage(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_WIDTH, GROUND_Y + 2);
    // Low ember sun, breathing slowly.
    const pulse = 1 + Math.sin(time * 0.8) * 0.03;
    const sun = ctx.createRadialGradient(640, 430, 10, 640, 430, 190 * pulse);
    sun.addColorStop(0, 'rgba(255,190,90,0.9)');
    sun.addColorStop(0.4, 'rgba(255,140,70,0.45)');
    sun.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(380, 170, 520, 520);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(640, 430, 62 * pulse, 0, Math.PI * 2);
    ctx.fill();
    // Distant rooftops, two layers so the stage has depth but never fights the sprites.
    ctx.fillStyle = '#2c1840';
    const far = [[0, 480, 180, 60], [170, 500, 240, 40], [400, 470, 200, 70], [590, 495, 260, 45], [840, 475, 220, 65], [1050, 500, 230, 40]];
    for (const [x, y, w, h] of far) ctx.fillRect(x, y, w, GROUND_Y - y);
    ctx.fillStyle = '#1e1029';
    const near = [[0, 530, 260, 70], [250, 545, 300, 55], [540, 525, 280, 75], [810, 545, 260, 55], [1060, 530, 220, 70]];
    for (const [x, y, w, h] of near) ctx.fillRect(x, y, w, GROUND_Y - y);
    // A few lit windows in the near rooftops.
    ctx.fillStyle = 'rgba(255,190,90,0.75)';
    for (let i = 0; i < 26; i += 1) {
      const wx = 30 + ((i * 137) % 1220);
      const wy = 545 + ((i * 53) % 40);
      ctx.fillRect(wx, wy, 7, 10);
    }
    // Ground: dark stone slabs and a pale fighting line.
    const ground = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_HEIGHT);
    ground.addColorStop(0, '#33243f');
    ground.addColorStop(1, '#171021');
    ctx.fillStyle = ground;
    ctx.fillRect(0, GROUND_Y, VIEW_WIDTH, VIEW_HEIGHT - GROUND_Y);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, GROUND_Y, VIEW_WIDTH, 4);
    ctx.strokeStyle = 'rgba(255,209,102,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(90, GROUND_Y + 46);
    ctx.lineTo(1190, GROUND_Y + 46);
    ctx.stroke();
  }

  function drawShadow(fighter) {
    const air = Math.max(0, GROUND_Y - fighter.y);
    const squash = Math.max(0.35, 1 - air / 500);
    ctx.fillStyle = `rgba(0,0,0,${0.35 * squash})`;
    ctx.beginPath();
    ctx.ellipse(fighter.x, GROUND_Y + 8, fighter.def.width * 0.62 * squash, 10 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** One fighter, drawn in local space facing right, then flipped by `facing`. */
  function drawFighter(fighter, time) {
    const def = fighter.def;
    const h = def.height;
    const lean = hitLean(fighter);
    const ko = fighter.state === 'ko';
    const win = fighter.state === 'win';
    const ext = punchExtension(fighter);
    const heavy = fighter.moveKind === 'heavy';
    const walkSwing = fighter.state === 'walk' ? Math.sin(fighter.walkPhase) * 12 : 0;
    const bob = fighter.state === 'idle' ? Math.sin(time * 2.4 + fighter.x) * 2 : 0;
    const bounce = win ? Math.abs(Math.sin(time * 5)) * -14 : 0;

    ctx.save();
    ctx.translate(fighter.x, fighter.y + bounce);
    if (ko) {
      // Flat on his back, feet toward the winner.
      ctx.rotate(-fighter.facing * Math.PI * 0.48);
      ctx.translate(0, -h * 0.12);
    } else {
      ctx.rotate(-fighter.facing * lean);
    }
    ctx.scale(fighter.facing, 1);
    ctx.translate(0, bob);

    const hipY = -h * 0.52;
    const shoulderY = -h * 0.86;
    const headY = -h * 0.94;
    const headR = def.id === 'kira' ? 17 : 21;

    // Legs: two thick strides, swinging while walking.
    ctx.strokeStyle = '#241a2e';
    ctx.lineCap = 'round';
    ctx.lineWidth = def.id === 'kira' ? 13 : 19;
    ctx.beginPath();
    ctx.moveTo(-6, hipY);
    ctx.lineTo(-10 + walkSwing, -2);
    ctx.moveTo(8, hipY);
    ctx.lineTo(12 - walkSwing, -2);
    ctx.stroke();

    if (ko) {
      // A star burst of dizziness above a fallen fighter.
      ctx.fillStyle = '#ffe066';
      for (let i = 0; i < 4; i += 1) {
        const a = time * 2 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 34, headY - 14 + Math.sin(a) * 8, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Torso: a broad slab for Boulder, a slim tapered one for Kira.
    ctx.fillStyle = def.colour;
    ctx.beginPath();
    if (def.id === 'kira') {
      ctx.moveTo(-20, hipY);
      ctx.lineTo(-15, shoulderY);
      ctx.lineTo(15, shoulderY);
      ctx.lineTo(20, hipY);
    } else {
      ctx.moveTo(-30, hipY);
      ctx.lineTo(-26, shoulderY);
      ctx.lineTo(26, shoulderY);
      ctx.lineTo(30, hipY);
    }
    ctx.closePath();
    ctx.fill();
    // Belt for Boulder, sash for Kira.
    ctx.fillStyle = def.id === 'kira' ? def.trim : '#3a2a1a';
    ctx.fillRect(-22, hipY - 8, 44, 9);
    if (def.id === 'boulder') {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-6, hipY - 8, 12, 9);
    }

    // Back arm: a guard held close to the chest.
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = def.id === 'kira' ? 11 : 15;
    ctx.beginPath();
    ctx.moveTo(-12, shoulderY + 6);
    ctx.lineTo(-2, shoulderY + 26);
    ctx.stroke();
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.arc(-2, shoulderY + 26, def.id === 'kira' ? 8 : 11, 0, Math.PI * 2);
    ctx.fill();

    // Front arm: shoulder to fist, reaching out with the punch.
    const reach = (def.width / 2 + (fighter.move ? fighter.move.reach * 0.62 : 0)) * ext;
    const fistX = 14 + reach;
    const fistY = shoulderY + 14 - ext * 6 + (win ? -46 : 0);
    const elbowX = 10 + reach * 0.45;
    const elbowY = shoulderY + 22 - ext * 4;
    ctx.strokeStyle = def.skin;
    ctx.lineWidth = def.id === 'kira' ? 11 : 16;
    ctx.beginPath();
    ctx.moveTo(12, shoulderY + 6);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(fistX, fistY);
    ctx.stroke();
    // Glove: bigger and brighter on a heavy.
    ctx.fillStyle = heavy && ext > 0.6 ? '#ffe066' : def.colour;
    ctx.beginPath();
    ctx.arc(fistX, fistY, (heavy ? 15 : 12) * (def.id === 'boulder' ? 1.35 : 1), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (win) {
      // The winner's other fist pumps the air too.
      ctx.strokeStyle = def.skin;
      ctx.lineWidth = def.id === 'kira' ? 11 : 16;
      ctx.beginPath();
      ctx.moveTo(-12, shoulderY + 6);
      ctx.lineTo(-26, shoulderY - 34);
      ctx.stroke();
      ctx.fillStyle = def.colour;
      ctx.beginPath();
      ctx.arc(-26, shoulderY - 34, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head.
    ctx.fillStyle = def.skin;
    ctx.beginPath();
    ctx.arc(2, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    // Hair and headband.
    if (def.id === 'kira') {
      ctx.fillStyle = '#2b1a12';
      ctx.beginPath();
      ctx.arc(0, headY - 4, headR + 1, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-headR - 1, headY - 8, 10, 22);
      ctx.fillStyle = def.colour;
      ctx.fillRect(-headR - 2, headY - 9, headR * 2 + 4, 6);
      // Her scarf streams behind her, waving with the fight.
      const wave = Math.sin(time * 6 + fighter.x * 0.05) * 6;
      ctx.fillStyle = def.colour;
      ctx.beginPath();
      ctx.moveTo(-6, headY + 6);
      ctx.lineTo(-34 - Math.abs(walkSwing), headY + 2 + wave);
      ctx.lineTo(-30 - Math.abs(walkSwing), headY + 14 + wave);
      ctx.lineTo(-4, headY + 14);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#3a2a1a';
      ctx.beginPath();
      ctx.arc(2, headY - 3, headR + 1, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
      ctx.fillStyle = def.trim;
      ctx.fillRect(-headR - 1, headY - 8, headR * 2 + 2, 5);
      // A heavy brow and a beard shadow: Boulder reads old and immovable.
      ctx.fillStyle = '#3a2a1a';
      ctx.fillRect(6, headY - 2, 14, 4);
      ctx.beginPath();
      ctx.arc(6, headY + headR - 6, 9, 0, Math.PI);
      ctx.fill();
    }
    // Eyes, always on the opponent.
    ctx.fillStyle = '#1a1210';
    ctx.beginPath();
    ctx.arc(10, headY - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // The block shield: a bright arc in front of a guarding fighter, and a
    // lingering flash right after a blocked hit.
    if (fighter.blocking || fighter.state === 'block' || fighter.blockFlash > 0) {
      const alpha = fighter.blockFlash > 0 ? Math.min(1, fighter.blockFlash * 2.4) : 0.55;
      const shieldX = fighter.x + fighter.facing * (fighter.def.width / 2 + 14);
      const shieldY = fighter.y - fighter.def.height * 0.6;
      ctx.save();
      ctx.strokeStyle = `rgba(125,211,252,${alpha})`;
      ctx.fillStyle = `rgba(125,211,252,${alpha * 0.16})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(shieldX, shieldY, 52, -Math.PI / 2.6, Math.PI / 2.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(shieldX, shieldY - 52);
      ctx.arc(shieldX, shieldY, 52, -Math.PI / 2.6, Math.PI / 2.6);
      ctx.lineTo(shieldX, shieldY + 52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      const life = p.life / p.max;
      if (p.kind === 'spark') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.strokeStyle = p.colour;
        ctx.globalAlpha = life;
        ctx.lineWidth = 3;
        const len = p.size * (0.5 + life);
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2 + p.spin;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * len * 0.3, Math.sin(a) * len * 0.3);
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'ring') {
        ctx.save();
        ctx.globalAlpha = life * 0.8;
        ctx.strokeStyle = p.colour;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - life * 0.6), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = life;
        ctx.fillStyle = p.colour;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size * life), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawHud(game) {
    const [p1, p2] = game.fighters;
    text(ctx, p1.def.name, 60, 22, 22, PALETTE.text, 'left');
    text(ctx, p2.def.name, 1220, 22, 22, PALETTE.text, 'right');
    text(ctx, p1.def.epithet, 60, 44, 11, PALETTE.muted, 'left', 600);
    text(ctx, p2.def.epithet, 1220, 44, 11, PALETTE.muted, 'right', 600);
    healthBar(p1, 60, 56, 500, false);
    healthBar(p2, 720, 56, 500, true);
    pips(p1, 60, 102, false);
    pips(p2, 1220, 102, true);
    // The round timer, in its own dark tile.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, 596, 44, 88, 56, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.lineWidth = 2;
    roundRect(ctx, 596, 44, 88, 56, 10);
    ctx.stroke();
    const seconds = Math.max(0, Math.ceil(game.timer));
    text(ctx, String(seconds), 640, 73, 34, seconds <= 10 ? '#ff6b5e' : PALETTE.timer);
    text(ctx, `ROUND ${game.round}`, 640, 116, 13, PALETTE.muted, 'center', 700);
  }

  function drawTitle(game) {
    ctx.fillStyle = 'rgba(10,6,20,0.32)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    outlineText(ctx, 'EMBER FIST', 640, 170, 96, '#ff5a2a', '#1a0c08');
    text(ctx, 'TWO FIGHTERS · ONE ROOFTOP · BEST OF THREE', 640, 232, 20, PALETTE.timer, 'center', 700);
    text(ctx, 'KIRA — the ember striker, fast hands, low health', 640, 300, 19, '#ffb59d');
    text(ctx, 'BOULDER — the stone grappler, slow hands, huge damage', 640, 330, 19, '#b9cdea');
    text(ctx, 'P1  A/D move · W jump · S block · F light · G medium · H heavy', 640, 392, 18, PALETTE.text, 'center', 600);
    text(ctx, 'P2  ←/→ move · ↑ jump · ↓ block · K light · L medium · ; heavy', 640, 420, 18, PALETTE.text, 'center', 600);
    const blink = 0.65 + Math.sin(game.time * 4) * 0.35;
    ctx.globalAlpha = blink;
    text(ctx, 'PRESS ENTER OR CLICK TO FIGHT', 640, 486, 26, '#ffffff');
    ctx.globalAlpha = 1;
    text(ctx, 'Block to chip away nothing but pride — blocked hits deal 10% damage.', 640, 540, 15, PALETTE.muted, 'center', 600);
  }

  function drawAnnouncement(game) {
    if (!game.announcement) return;
    const a = game.announcement;
    const scale = a.pop < 1 ? 0.6 + 0.4 * a.pop : 1;
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(scale, scale);
    if (a.big) outlineText(ctx, a.big, 0, 0, a.bigSize || 110, a.colour || '#ff5a2a', 'rgba(0,0,0,0.6)');
    ctx.restore();
    if (a.small) text(ctx, a.small, 640, 300 + (a.bigSize || 110) * 0.62, 26, '#ffffff');
  }

  function drawEndCard(game) {
    ctx.fillStyle = 'rgba(10,6,20,0.45)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    const winner = game.matchWinner;
    outlineText(ctx, `${winner.def.name} WINS THE MATCH`, 640, 300, 64, winner.def.colour, 'rgba(0,0,0,0.6)');
    text(ctx, `${winner.def.epithet} takes the rooftop — best of three, ${winner.rounds} rounds to ${game.loser.rounds}.`, 640, 370, 20, PALETTE.text, 'center', 600);
    const blink = 0.65 + Math.sin(game.time * 4) * 0.35;
    ctx.globalAlpha = blink;
    text(ctx, 'PRESS ENTER FOR A REMATCH', 640, 440, 24, '#ffffff');
    ctx.globalAlpha = 1;
  }

  return {
    /** Paint one whole frame of `game` at `time` seconds. */
    draw(game) {
      ctx.save();
      ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      if (game.shake > 0) {
        ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
      }
      drawStage(game.time);
      for (const fighter of game.fighters) drawShadow(fighter);
      // The loser is drawn first so the winner stands in front on a KO.
      const ordered = [...game.fighters].sort((a, b) => (a.state === 'ko' ? -1 : 0) - (b.state === 'ko' ? -1 : 0));
      for (const fighter of ordered) drawFighter(fighter, game.time);
      drawParticles(game.particles);
      if (game.screen !== SCREEN_TITLE) drawHud(game);
      if (game.screen === SCREEN_TITLE) drawTitle(game);
      drawAnnouncement(game);
      if (game.screen === SCREEN_MATCH_END) drawEndCard(game);
      if (game.screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(10,6,20,0.6)';
        ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
        outlineText(ctx, 'PAUSED', 640, 320, 72, PALETTE.text, 'rgba(0,0,0,0.6)');
        text(ctx, 'Press P to resume', 640, 390, 20, PALETTE.muted);
      }
      ctx.restore();
    },
  };
}
