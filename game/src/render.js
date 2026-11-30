// render.js — draws the two fighters as stylised 2D fighting-game
// characters. A small pose solver turns each fighter's state (and, during
// attacks, the move's limb + phase) into joint positions — hips, chest,
// neck, elbows, hands, knees, feet — and the painter then draws tapered
// two-segment limbs, a shaded torso with volume, a head with a hair
// silhouette, and costume details (RANGGA's flowing scarf, BIMA's belt).
// Neon rim light from the stage rakes along the side facing the sign.

import { FLOOR_Y } from './config.js';
import { movePhase, phaseProgress } from './moves.js';

const TAU = Math.PI * 2;

function lerp(a, b, t) { return a + (b - a) * t; }
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

// ---------------------------------------------------------------------------
// Pose solver. Coordinates are absolute canvas pixels; `f` is the facing
// direction (1 = right). Every pose returns the same joint set so the
// painter never branches on state.
// ---------------------------------------------------------------------------
function solvePose(f, time) {
  const d = f.def;
  const dir = f.facing;
  const feet = f.feetY();
  const H = d.height;
  const legLen = H * 0.46;
  const torsoLen = H * 0.33;
  const breathe = Math.sin(f.breathPhase) * 2.2;
  const t = f.stateT;

  // Defaults: a grounded fighting stance, weight low, guard up.
  let hipY = feet - legLen + 6 + breathe * 0.4;
  let lean = dir * 4;               // chest offset from hips (px)
  let crouchDrop = 0;
  let headTilt = 0;
  // Legs: [front, back] each {knee, foot} offsets relative to hip centre.
  let legF = { kx: dir * 16, ky: -legLen * 0.52, fx: dir * 30, fy: 0 };
  let legB = { kx: -dir * 14, ky: -legLen * 0.5, fx: -dir * 26, fy: 0 };
  // Arms: [front, back] each {elbow, hand} offsets relative to shoulder.
  let armF = { ex: dir * 20, ey: torsoLen * 0.42, hx: dir * 34, hy: torsoLen * 0.16 };
  let armB = { ex: -dir * 16, ey: torsoLen * 0.5, hx: dir * 8, hy: torsoLen * 0.3 };
  let swoosh = null; // optional motion arc {x, y, r, a0, a1, color}

  if (f.state === 'walk') {
    const s = Math.sin(f.walkPhase);
    const c = Math.cos(f.walkPhase);
    legF = { kx: dir * (14 + s * 12), ky: -legLen * (0.52 - Math.max(0, c) * 0.14), fx: dir * (28 + s * 24), fy: -Math.max(0, -c) * 10 };
    legB = { kx: -dir * (14 + s * 12), ky: -legLen * (0.52 - Math.max(0, -c) * 0.14), fx: -dir * (28 + s * 24), fy: -Math.max(0, c) * 10 };
    armF.hx += -dir * s * 6;
    armB.hx += dir * s * 6;
    hipY += Math.abs(Math.sin(f.walkPhase)) * -2;
  } else if (f.state === 'crouch' || f.crouching) {
    crouchDrop = H * 0.16;
    legF = { kx: dir * 30, ky: -legLen * 0.34, fx: dir * 34, fy: 0 };
    legB = { kx: -dir * 8, ky: -legLen * 0.3, fx: -dir * 30, fy: 0 };
    armF = { ex: dir * 22, ey: torsoLen * 0.5, hx: dir * 30, hy: torsoLen * 0.34 };
  } else if (f.state === 'jump' || !f.grounded) {
    legF = { kx: dir * 22, ky: -legLen * 0.4, fx: dir * 12, fy: -legLen * 0.22 };
    legB = { kx: -dir * 18, ky: -legLen * 0.44, fx: -dir * 30, fy: -legLen * 0.1 };
    armF.hy -= 12; armB.hy -= 8;
  } else if (f.state === 'dash') {
    lean = dir * 16;
    legF = { kx: dir * 26, ky: -legLen * 0.48, fx: dir * 44, fy: -4 };
    legB = { kx: -dir * 24, ky: -legLen * 0.46, fx: -dir * 42, fy: -6 };
  } else if (f.state === 'hitstun') {
    const recoil = Math.max(0, 1 - t / 14);
    lean = -dir * 18 * recoil;
    headTilt = -dir * 0.35 * recoil;
    armF = { ex: dir * 6, ey: torsoLen * 0.2, hx: dir * 2, hy: -torsoLen * 0.24 };
    armB = { ex: -dir * 24, ey: torsoLen * 0.3, hx: -dir * 34, hy: -torsoLen * 0.1 };
    legF.fx += dir * 6; legB.fx -= dir * 10;
  } else if (f.state === 'blockstun' || f.blocking) {
    // Guard: both forearms crossed tight in front of face and chest.
    lean = -dir * 3;
    armF = { ex: dir * 24, ey: torsoLen * 0.52, hx: dir * 20, hy: -torsoLen * 0.18 };
    armB = { ex: dir * 18, ey: torsoLen * 0.62, hx: dir * 24, hy: torsoLen * 0.08 };
    legF.fx += dir * 4; legB = { kx: -dir * 18, ky: -legLen * 0.5, fx: -dir * 34, fy: 0 };
  } else if (f.state === 'win') {
    const bounce = Math.abs(Math.sin(time * 5)) * 4;
    hipY -= bounce;
    lean = dir * 2;
    // Front fist punched to the sky, back hand on the hip.
    armF = { ex: dir * 10, ey: -torsoLen * 0.4, hx: dir * 14, hy: -torsoLen * 1.15 };
    armB = { ex: -dir * 20, ey: torsoLen * 0.4, hx: -dir * 6, hy: torsoLen * 0.62 };
    legF = { kx: dir * 18, ky: -legLen * 0.52, fx: dir * 34, fy: 0 };
    legB = { kx: -dir * 16, ky: -legLen * 0.5, fx: -dir * 30, fy: 0 };
  }

  if (f.state === 'attack' && f.move) {
    const phase = movePhase(f.move, t);
    const p = phaseProgress(f.move, t);
    // ext: 0 = chambered, 1 = fully extended strike.
    const ext = phase === 'startup' ? -0.35 * easeInOut(p)
      : phase === 'active' ? easeOut(Math.min(1, p * 1.6))
      : lerp(1, 0.15, easeInOut(p));
    const reach = f.move.reach;
    const shoulderY = hipY - crouchDrop - torsoLen;
    const bandY = f.move.band === 'low' ? feet - H * 0.16
      : f.move.band === 'high' ? shoulderY + 6
      : shoulderY + torsoLen * 0.34;
    const strikeX = dir * (d.bodyHalf * 0.5 + reach);
    switch (f.move.limb) {
      case 'fist':
        armF = { ex: dir * lerp(20, 30, Math.max(0, ext)), ey: torsoLen * 0.3, hx: 0, hy: 0, abs: true, ax: f.x + lerp(dir * 30, strikeX, Math.max(0, ext)), ay: bandY };
        lean = dir * (4 + 10 * Math.max(0, ext));
        break;
      case 'foot': {
        const lift = f.move.band === 'high' ? legLen * 0.94 : legLen * 0.55;
        legF = { kx: dir * lerp(16, 34, Math.max(0, ext)), ky: -legLen * lerp(0.52, 0.8, Math.max(0, ext)), fx: 0, fy: 0, abs: true, ax: f.x + lerp(dir * 28, strikeX, Math.max(0, ext)), ay: feet - lerp(0, lift, Math.max(0, ext)) };
        lean = dir * (2 + 8 * Math.max(0, ext)) - (f.move.band === 'high' ? dir * 10 * Math.max(0, ext) : 0);
        armB.hy -= 10 * Math.max(0, ext);
        if (f.moveKind === 'special' && phase === 'active') {
          swoosh = { x: f.x + dir * reach * 0.55, y: feet - lift * 0.92, r: reach * 0.62, a0: dir > 0 ? -2.4 : -0.7, a1: dir > 0 ? 0.5 : 2.6, color: d.trim };
        }
        break;
      }
      case 'sweep':
        crouchDrop = H * 0.24;
        legF = { kx: dir * 30, ky: -legLen * 0.3, fx: 0, fy: 0, abs: true, ax: f.x + lerp(dir * 30, strikeX, Math.max(0, ext)), ay: feet - 4 };
        legB = { kx: -dir * 26, ky: -legLen * 0.28, fx: -dir * 20, fy: 0 };
        armB = { ex: -dir * 26, ey: torsoLen * 0.55, hx: -dir * 38, hy: torsoLen * 0.85 };
        break;
      case 'slam': {
        // Both arms rise overhead together, then crash down in front.
        const raise = phase === 'startup' ? easeInOut(p) : phase === 'active' ? 1 - easeOut(p) : lerp(0, 1, p);
        const hy = lerp(torsoLen * 0.2, -torsoLen * 1.05, phase === 'startup' ? raise : 1) + (phase !== 'startup' ? easeOut(p) * torsoLen * 1.5 : 0);
        armF = { ex: dir * 18, ey: hy * 0.5, hx: dir * (20 + reach * 0.45 * (phase === 'startup' ? 0 : 1)), hy };
        armB = { ex: dir * 10, ey: hy * 0.5 + 4, hx: dir * (14 + reach * 0.4 * (phase === 'startup' ? 0 : 1)), hy: hy + 8 };
        lean = dir * (phase === 'startup' ? -6 : 14);
        break;
      }
      case 'shoulder':
        lean = dir * 26 * Math.max(0, ext);
        crouchDrop = H * 0.05;
        armF = { ex: dir * 8, ey: torsoLen * 0.55, hx: -dir * 6, hy: torsoLen * 0.5 };
        armB = { ex: -dir * 22, ey: torsoLen * 0.5, hx: -dir * 34, hy: torsoLen * 0.3 };
        legF = { kx: dir * 28, ky: -legLen * 0.5, fx: dir * 46, fy: -2 };
        legB = { kx: -dir * 26, ky: -legLen * 0.48, fx: -dir * 44, fy: -4 };
        break;
      case 'elbow':
        armF = { ex: 0, ey: 0, hx: 0, hy: 0, abs: true, ax: f.x + lerp(dir * 26, strikeX * 0.8, Math.max(0, ext)), ay: bandY, elbowAbs: true };
        lean = dir * 12 * Math.max(0, ext);
        break;
    }
  }

  hipY -= crouchDrop * 0; // crouch lowers the chest, handled below
  const hip = { x: f.x, y: hipY + crouchDrop * 0.55 };
  const chest = { x: f.x + lean, y: hip.y - torsoLen + crouchDrop * 0.35 + breathe * 0.5 };
  const neck = { x: chest.x + lean * 0.25, y: chest.y - 6 };
  const head = { x: neck.x + dir * 3 + headTilt * 20, y: neck.y - H * 0.082, r: H * 0.088, tilt: headTilt };
  const shF = { x: chest.x + dir * d.shoulder * 0.55, y: chest.y + 4 };
  const shB = { x: chest.x - dir * d.shoulder * 0.55, y: chest.y + 6 };
  const resolve = (base, seg, hipRef) => {
    if (seg.abs) return { elbow: seg.elbowAbs ? { x: (base.x + seg.ax) / 2 + dir * 6, y: (base.y + seg.ay) / 2 + 14 } : { x: base.x + seg.ex, y: base.y + seg.ey }, hand: { x: seg.ax, y: seg.ay } };
    return { elbow: { x: base.x + seg.ex, y: base.y + seg.ey }, hand: { x: base.x + seg.ex + (seg.hx - seg.ex), y: base.y + seg.ey + (seg.hy - seg.ey) }, knee: null };
  };
  const armFr = resolve(shF, armF);
  const armBr = resolve(shB, armB);
  const legFr = legF.abs
    ? { knee: { x: f.x + legF.kx, y: feet + legF.ky }, foot: { x: legF.ax, y: legF.ay } }
    : { knee: { x: hip.x + legF.kx, y: feet + legF.ky }, foot: { x: f.x + legF.fx, y: feet + legF.fy } };
  const legBr = { knee: { x: hip.x + legB.kx, y: feet + legB.ky }, foot: { x: f.x + legB.fx, y: feet + legB.fy } };

  return { hip, chest, neck, head, shF, shB, armF: armFr, armB: armBr, legF: legFr, legB: legBr, swoosh, feet };
}

// ---------------------------------------------------------------------------
// Painter. Limbs are drawn as two-segment tapered strokes: a dark outline
// pass, then the cloth/skin pass, then a thin neon rim on the upper edge.
// The torso is a shaded polygon wider at the shoulders (BIMA much wider),
// with a chest highlight, a trim sash and a belt line at the waist.
// ---------------------------------------------------------------------------
function limb(ctx, a, b, c, w, color, dark, rim) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, style] of [[w + 5, dark], [w, color]]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
  }
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - w * 0.32);
    ctx.lineTo(b.x, b.y - w * 0.32);
    ctx.lineTo(c.x, c.y - w * 0.32);
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(b.x, b.y, w * 0.52, 0, TAU); ctx.fill();
}

function fist(ctx, p, r, skin, dark) {
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.6, 0, TAU); ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y - r * 0.35, r * 0.38, 0, TAU); ctx.fill();
}

function shoe(ctx, p, dir, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(p.x + dir * 5, p.y - 2, 11, 5.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(p.x + dir * 5 - 10, p.y - 1.5, 20, 2);
}

function drawScarf(ctx, f, time) {
  if (f.def.id !== 'rangga' || !f.scarf || f.scarf.length < 2) return;
  ctx.lineCap = 'round';
  // Extra droop along the length so the cloth hangs and trails instead of
  // sticking out like a plank in staged frames.
  const droop = (i) => i * i * 1.15;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = f.scarf.length - 2; i >= 0; i--) {
      const a = f.scarf[i];
      const b = f.scarf[i + 1];
      ctx.strokeStyle = pass === 0 ? '#8f1d10' : f.def.accent;
      ctx.lineWidth = (pass === 0 ? 11.5 : 8.5) - i * 0.8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + droop(i) + pass * 2.2);
      ctx.quadraticCurveTo(
        (a.x + b.x) / 2, (a.y + b.y) / 2 + droop(i + 0.5) + pass * 2.2,
        b.x, b.y + droop(i + 1) + pass * 2.2,
      );
      ctx.stroke();
    }
  }
  // Loose end flutters on its own clock so staged frames still feel alive.
  const tip = f.scarf[f.scarf.length - 1];
  ctx.fillStyle = f.def.accent;
  ctx.beginPath();
  ctx.arc(tip.x, tip.y + Math.sin(time * 6) * 1.5, 4, 0, TAU);
  ctx.fill();
}

function drawHead(ctx, f, pose) {
  const { head } = pose;
  const d = f.def;
  const dir = f.facing;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(head.tilt);
  // Neck.
  ctx.fillStyle = d.skin;
  ctx.fillRect(-5, head.r * 0.55, 10, head.r * 0.7);
  // Face.
  const grad = ctx.createLinearGradient(-head.r, -head.r, head.r, head.r);
  grad.addColorStop(0, d.skin);
  grad.addColorStop(1, '#00000055');
  ctx.fillStyle = d.skin;
  ctx.beginPath(); ctx.arc(0, 0, head.r, 0, TAU); ctx.fill();
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, head.r, 0, TAU); ctx.fill();
  // Jaw shading on the back side, neon rim on the front-top edge.
  ctx.strokeStyle = f.def.id === 'rangga' ? 'rgba(255,93,59,0.85)' : 'rgba(80,240,230,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, head.r - 1, dir > 0 ? -1.9 : -1.25, dir > 0 ? -0.35 : 1.9 + 0.9, dir < 0); ctx.stroke();
  // Hair silhouette: swept cap for RANGGA, close crop + topknot for BIMA.
  ctx.fillStyle = d.hair;
  ctx.beginPath();
  if (d.id === 'rangga') {
    ctx.arc(0, -head.r * 0.18, head.r * 0.98, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(dir * head.r * 1.05, -head.r * 0.5, dir * head.r * 0.92, head.r * 0.08);
    ctx.quadraticCurveTo(dir * head.r * 0.2, -head.r * 0.42, -dir * head.r * 0.55, -head.r * 0.1);
    ctx.quadraticCurveTo(-dir * head.r * 1.0, -head.r * 0.3, -dir * head.r * 0.95, head.r * 0.22);
    ctx.closePath();
  } else {
    ctx.arc(0, -head.r * 0.3, head.r * 0.92, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(0, -head.r * 0.75, dir * head.r * 0.8, -head.r * 0.05);
    ctx.lineTo(-dir * head.r * 0.8, -head.r * 0.05);
    ctx.closePath();
  }
  ctx.fill();
  if (d.id === 'bima') {
    ctx.beginPath(); ctx.arc(0, -head.r * 1.12, head.r * 0.3, 0, TAU); ctx.fill();
  }
  // Headband (RANGGA) / brow band (BIMA) in trim colour.
  ctx.fillStyle = d.trim;
  ctx.fillRect(-head.r * 0.92, -head.r * 0.34, head.r * 1.84, head.r * 0.2);
  // Eye + brow, looking toward the opponent.
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.arc(dir * head.r * 0.42, head.r * 0.08, 2.1, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#14100c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dir * head.r * 0.18, -head.r * 0.14);
  ctx.lineTo(dir * head.r * 0.62, -head.r * 0.05);
  ctx.stroke();
  // Mouth line.
  ctx.beginPath();
  ctx.moveTo(dir * head.r * 0.2, head.r * 0.52);
  ctx.lineTo(dir * head.r * 0.55, head.r * 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawKoFighter(ctx, f) {
  // Down on the deck: body stretched along the floor, head resting to the
  // side, one arm flung out. Drawn flat so the K.O. reads instantly.
  const d = f.def;
  const dir = f.facing;
  const feet = f.feetY();
  const hip = { x: f.x - dir * 10, y: feet - 16 };
  const chest = { x: hip.x + dir * d.height * 0.3, y: feet - 20 };
  const head = { x: chest.x + dir * d.height * 0.14, y: feet - 14, r: d.height * 0.088, tilt: 0 };
  limb(ctx, hip, { x: hip.x - dir * d.height * 0.2, y: feet - 8 }, { x: hip.x - dir * d.height * 0.44, y: feet - 3 }, 13, d.pants, d.dark, null);
  limb(ctx, hip, { x: hip.x - dir * d.height * 0.16, y: feet - 5 }, { x: hip.x - dir * d.height * 0.4, y: feet - 1 }, 13, d.pants, d.dark, null);
  shoe(ctx, { x: hip.x - dir * d.height * 0.44, y: feet - 1 }, -dir, '#101018');
  shoe(ctx, { x: hip.x - dir * d.height * 0.4, y: feet + 1 }, -dir, '#101018');
  ctx.fillStyle = d.main;
  ctx.beginPath();
  ctx.ellipse((hip.x + chest.x) / 2, (hip.y + chest.y) / 2 - 2, d.height * 0.17, 15, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse((hip.x + chest.x) / 2, (hip.y + chest.y) / 2 - 7, d.height * 0.13, 5, 0, 0, TAU);
  ctx.fill();
  limb(ctx, chest, { x: chest.x + dir * 16, y: feet - 6 }, { x: chest.x + dir * 34, y: feet - 2 }, 10, d.skin, d.dark, null);
  fist(ctx, { x: chest.x + dir * 34, y: feet - 2 }, 6.5, d.skin, d.dark);
  drawHead(ctx, f, { head });
  // Closed-eye X mark sells the knockout.
  ctx.strokeStyle = '#0e0a08';
  ctx.lineWidth = 2;
  const ex = head.x + dir * head.r * 0.42;
  const ey = head.y + head.r * 0.05;
  ctx.beginPath();
  ctx.moveTo(ex - 3.4, ey - 3.4); ctx.lineTo(ex + 3.4, ey + 3.4);
  ctx.moveTo(ex + 3.4, ey - 3.4); ctx.lineTo(ex - 3.4, ey + 3.4);
  ctx.stroke();
}

export function drawShadow(ctx, f) {
  const airT = Math.min(1, f.y / 190);
  const w = f.def.height * (0.62 - airT * 0.24);
  ctx.fillStyle = `rgba(5, 2, 14, ${0.42 - airT * 0.2})`;
  ctx.beginPath();
  ctx.ellipse(f.x, FLOOR_Y + 10, w, 10 - airT * 3, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 220, 255, 0.10)';
  ctx.beginPath();
  ctx.ellipse(f.x, FLOOR_Y + 8, w * 0.7, 5, 0, 0, TAU);
  ctx.fill();
}

export function drawFighter(ctx, f, time) {
  if (f.state === 'ko') { drawKoFighter(ctx, f); drawScarf(ctx, f, time); return; }
  const d = f.def;
  const dir = f.facing;
  const pose = solvePose(f, time);
  const rim = d.id === 'rangga' ? 'rgba(255, 120, 80, 0.55)' : 'rgba(90, 240, 230, 0.5)';
  const legW = d.id === 'bima' ? 18 : 15;
  const armW = d.id === 'bima' ? 15.5 : 13;

  drawScarf(ctx, f, time);

  // Far limbs first (darker), then torso, then near limbs.
  limb(ctx, pose.hip, pose.legB.knee, pose.legB.foot, legW, d.pants, '#14101f', null);
  shoe(ctx, pose.legB.foot, dir, '#0d0d14');
  limb(ctx, pose.shB, pose.armB.elbow, pose.armB.hand, armW, d.dark, '#120e1c', null);
  fist(ctx, pose.armB.hand, armW * 0.62, d.skin, d.dark);

  // Torso: tapered polygon, shoulders wide, waist narrow, shaded gradient.
  const sw = d.shoulder;
  const grad = ctx.createLinearGradient(pose.chest.x - sw, pose.chest.y, pose.chest.x + sw, pose.hip.y);
  grad.addColorStop(0, d.main);
  grad.addColorStop(0.55, d.main);
  grad.addColorStop(1, d.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(pose.chest.x - dir * sw, pose.chest.y);
  ctx.lineTo(pose.chest.x + dir * sw, pose.chest.y + 2);
  ctx.lineTo(pose.hip.x + dir * sw * 0.52, pose.hip.y + 6);
  ctx.lineTo(pose.hip.x - dir * sw * 0.55, pose.hip.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 4, 12, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Chest light + rim along the top edge.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.ellipse(pose.chest.x + dir * sw * 0.25, pose.chest.y + 9, sw * 0.62, 6.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(pose.chest.x - dir * sw, pose.chest.y + 1);
  ctx.lineTo(pose.chest.x + dir * sw, pose.chest.y + 3);
  ctx.stroke();
  // Sash / trim diagonal and belt at the waist.
  ctx.strokeStyle = d.trim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pose.chest.x - dir * sw * 0.8, pose.chest.y + 8);
  ctx.lineTo(pose.hip.x + dir * sw * 0.42, pose.hip.y - 2);
  ctx.stroke();
  ctx.fillStyle = d.id === 'bima' ? d.trim : '#191926';
  ctx.fillRect(pose.hip.x - sw * 0.55, pose.hip.y + 2, sw * 1.1, 7);
  if (d.id === 'bima') {
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(pose.hip.x, pose.hip.y + 5.5, 4.6, 0, TAU); ctx.fill();
  }

  // Near leg + near arm on top of the torso.
  limb(ctx, pose.hip, pose.legF.knee, pose.legF.foot, legW, d.pants, '#14101f', rim);
  shoe(ctx, pose.legF.foot, dir, '#15151f');
  limb(ctx, pose.shF, pose.armF.elbow, pose.armF.hand, armW, d.main, d.dark, rim);
  fist(ctx, pose.armF.hand, armW * 0.64, d.skin, d.dark);
  // Wrist wraps in trim colour.
  ctx.fillStyle = d.trim;
  ctx.beginPath();
  ctx.arc(pose.armF.hand.x - dir * 7, pose.armF.hand.y, 4.6, 0, TAU);
  ctx.fill();

  drawHead(ctx, f, pose);

  // Motion swoosh for the spinning special.
  if (pose.swoosh) {
    ctx.strokeStyle = pose.swoosh.color;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(pose.swoosh.x, pose.swoosh.y, pose.swoosh.r, pose.swoosh.a0, pose.swoosh.a1, dir < 0);
    ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(pose.swoosh.x, pose.swoosh.y, pose.swoosh.r * 0.9, pose.swoosh.a0, pose.swoosh.a1, dir < 0);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Guard shield: a bright arc in front of a blocking fighter.
  if (f.blocking || f.state === 'blockstun') {
    const gx = f.x + dir * (d.bodyHalf + 16);
    const gy = pose.chest.y + d.height * 0.12;
    const pulse = f.state === 'blockstun' ? 1 + Math.sin(time * 40) * 0.05 : 1;
    ctx.strokeStyle = 'rgba(140, 235, 255, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(gx, gy, 52 * pulse, dir > 0 ? -1.15 : Math.PI - 1.15 + 2.3 - 2.3, dir > 0 ? 1.15 : Math.PI + 1.15, false);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(140, 235, 255, 0.3)';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(gx, gy, 52 * pulse, dir > 0 ? -1.0 : Math.PI - 1.0, dir > 0 ? 1.0 : Math.PI + 1.0, false);
    ctx.stroke();
  }
}
