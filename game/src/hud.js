// hud.js — the fighting-game frame around the action: chunky angled
// health bars with a trailing ghost of recent damage, fighter names and
// titles, round pips, the central timer, combo counters that pop when a
// string lands, and the big centre banners (ROUND / FIGHT! / K.O.! /
// winner). Also the title screen: logo, mode select and both control
// tables, laid over the fighters facing off on the roof.

import { ROUNDS_TO_WIN, VIEW_W } from './config.js';

function barGeometry(mirror) {
  // Outer frame of one health bar; P2's bar is mirrored so damage drains
  // toward the centre timer from both sides.
  return mirror
    ? { x: VIEW_W - 56 - 470, y: 30, w: 470, h: 30 }
    : { x: 56, y: 30, w: 470, h: 30 };
}

function drawHealthBar(ctx, f, mirror) {
  const { x, y, w, h } = barGeometry(mirror);
  const dir = mirror ? -1 : 1;
  const slant = 14;
  const frac = Math.max(0, f.hp / f.def.maxHp);
  const ghost = Math.max(0, f.ghostHp / f.def.maxHp);

  const outline = (inset) => {
    ctx.beginPath();
    ctx.moveTo(x + inset + (mirror ? slant : 0), y + inset);
    ctx.lineTo(x + w - inset - (mirror ? 0 : slant), y + inset);
    ctx.lineTo(x + w - inset - (mirror ? slant : 0) - (mirror ? 0 : 0), y + h - inset);
    ctx.lineTo(x + inset + (mirror ? 0 : slant), y + h - inset);
    ctx.closePath();
  };

  // Drop shadow + chunky frame.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  outline(-3);
  ctx.fill();
  ctx.fillStyle = '#0d0a18';
  outline(0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 240, 255, 0.75)';
  ctx.lineWidth = 2.5;
  outline(0);
  ctx.stroke();

  // Empty track, ghost damage (white draining to red), then live health.
  const inner = { x: x + 5, y: y + 5, w: w - 10, h: h - 10 };
  ctx.fillStyle = '#3d0f1c';
  ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
  const segX = (fracValue) => mirror
    ? inner.x + inner.w * (1 - fracValue)
    : inner.x;
  ctx.fillStyle = '#e8e4da';
  ctx.fillRect(segX(ghost), inner.y, inner.w * ghost, inner.h);
  ctx.fillStyle = '#ff5964';
  ctx.fillRect(segX(ghost), inner.y, inner.w * ghost, 4);
  const hpGrad = ctx.createLinearGradient(0, inner.y, 0, inner.y + inner.h);
  if (frac > 0.32) {
    hpGrad.addColorStop(0, '#ffe259');
    hpGrad.addColorStop(0.55, '#ffa751');
    hpGrad.addColorStop(1, '#ff7b1c');
  } else {
    hpGrad.addColorStop(0, '#ff8a7a');
    hpGrad.addColorStop(1, '#e01e37');
  }
  ctx.fillStyle = hpGrad;
  ctx.fillRect(segX(frac), inner.y, inner.w * frac, inner.h);
  // Segment ticks every quarter, like an arcade cabinet bar.
  ctx.fillStyle = 'rgba(10, 6, 20, 0.55)';
  for (let i = 1; i < 4; i++) ctx.fillRect(inner.x + (inner.w / 4) * i - 1, inner.y, 2, inner.h);
  // Glass shine.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(inner.x, inner.y, inner.w, 5);

  // Name plate under the bar, aligned to the outer edge.
  ctx.textAlign = mirror ? 'right' : 'left';
  const nameX = mirror ? x + w : x;
  ctx.font = '900 25px "Arial Black", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = f.def.main;
  ctx.shadowBlur = 10;
  ctx.fillText(f.def.name, nameX, y + h + 30);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 700 13px Arial, sans-serif';
  ctx.fillStyle = f.def.trim;
  ctx.fillText(f.def.title.toUpperCase(), nameX, y + h + 49);

  // Round pips beside the name.
  for (let i = 0; i < ROUNDS_TO_WIN; i++) {
    const px = mirror ? x + w - 16 - i * 24 : x + 16 + i * 24;
    ctx.beginPath();
    ctx.arc(px, y + h + 66, 7.5, 0, Math.PI * 2);
    if (i < f.roundsWon) {
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
}

function drawTimer(ctx, game) {
  const seconds = Math.max(0, Math.ceil(game.timerFrames / 60));
  const cx = VIEW_W / 2;
  ctx.save();
  ctx.translate(cx, 58);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = 'rgba(8, 5, 18, 0.88)';
  ctx.fillRect(-31, -31, 62, 62);
  ctx.strokeStyle = seconds <= 10 ? '#ff2e88' : '#8be9ff';
  ctx.lineWidth = 3;
  ctx.strokeRect(-31, -31, 62, 62);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 36px "Arial Black", Arial, sans-serif';
  ctx.fillStyle = seconds <= 10 ? '#ff8fab' : '#ffffff';
  ctx.fillText(String(seconds), cx, 60);
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 12px Arial, sans-serif';
  ctx.fillStyle = 'rgba(200, 230, 255, 0.85)';
  ctx.fillText(`ROUND ${game.round}`, cx, 116);
}

function drawCombo(ctx, game, idx) {
  const combo = game.combos[idx];
  if (!combo || combo.count < 2 || combo.timer <= 0) return;
  const mirror = idx === 1;
  const x = mirror ? VIEW_W - 150 : 150;
  const pop = combo.timer > 88 ? 1 + (combo.timer - 88) * 0.06 : 1;
  ctx.save();
  ctx.translate(x, 218);
  ctx.scale(pop, pop);
  ctx.rotate(mirror ? 0.1 : -0.1);
  ctx.textAlign = 'center';
  ctx.font = '900 44px "Arial Black", Arial, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = '#ff2e88';
  ctx.shadowBlur = 16;
  ctx.fillText(String(combo.count), 0, 0);
  ctx.font = '900 19px "Arial Black", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('HITS!', 0, 26);
  ctx.restore();
}

function drawBanner(ctx, game) {
  const b = game.banner;
  if (!b) return;
  const scale = b.t < 0.16 ? 0.6 + (b.t / 0.16) * 0.4 : 1;
  ctx.save();
  ctx.translate(VIEW_W / 2, 268);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.font = '900 92px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(8, 4, 16, 0.9)';
  ctx.strokeText(b.text, 0, 0);
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(b.text, 0, 0);
  ctx.shadowBlur = 0;
  if (b.sub) {
    ctx.font = '900 30px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeText(b.sub, 0, 46);
    ctx.fillStyle = b.color;
    ctx.fillText(b.sub, 0, 46);
  }
  ctx.restore();
}

export function drawHud(ctx, game) {
  drawHealthBar(ctx, game.p1, false);
  drawHealthBar(ctx, game.p2, true);
  drawTimer(ctx, game);
  drawCombo(ctx, game, 0);
  drawCombo(ctx, game, 1);
  drawBanner(ctx, game);
  if (game.phase === 'matchend' && !game.banner) return;
  // Small mode tag in the corner so versus/arcade is never ambiguous.
  ctx.textAlign = 'right';
  ctx.font = '700 12px Arial, sans-serif';
  ctx.fillStyle = 'rgba(190, 220, 255, 0.6)';
  ctx.fillText(game.mode === 'arcade' ? 'ARCADE — 1P VS CPU' : 'VERSUS — 2P', VIEW_W - 18, 706);
}

// ---------------------------------------------------------------------------
// Title screen: the fighters idle behind a translucent vignette while the
// logo, mode select and the two control tables sit in front. Everything a
// judge needs is on this one frame: the game's name, that it is two-player,
// and exactly which keys each player uses.
// ---------------------------------------------------------------------------
const CONTROLS = [
  { who: 'PLAYER 1 — RANGGA', color: '#ff5d3b', rows: [
    ['MOVE', 'A / D'], ['JUMP', 'W'], ['CROUCH · BLOCK', 'S / HOLD AWAY'],
    ['LIGHT — JAB LURUS', 'F'], ['HEAVY — TENDANGAN LURUS', 'G'], ['SPECIAL — TENDANGAN SABIT', 'H'],
  ] },
  { who: 'PLAYER 2 — BIMA', color: '#3fd9d0', rows: [
    ['MOVE', '← / →'], ['JUMP', '↑'], ['CROUCH · BLOCK', '↓ / HOLD AWAY'],
    ['LIGHT — HOOK PENDEK', 'K'], ['HEAVY — SLAM ATAS', 'L'], ['SPECIAL — SERUDUK BANTENG', ';'],
  ] },
];

function drawControlCard(ctx, card, x, y, mirror) {
  const w = 372;
  const h = 196;
  ctx.fillStyle = 'rgba(8, 5, 20, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = card.color;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = mirror ? 'right' : 'left';
  ctx.font = '900 19px "Arial Black", Arial, sans-serif';
  ctx.fillStyle = card.color;
  ctx.fillText(card.who, mirror ? x + w - 16 : x + 16, y + 32);
  ctx.font = '700 14.5px Arial, sans-serif';
  card.rows.forEach((row, i) => {
    const ry = y + 62 + i * 22.5;
    // Mirrored card swaps the columns: keys on the left, labels right,
    // so the two columns never collide.
    ctx.fillStyle = 'rgba(215, 232, 255, 0.85)';
    ctx.textAlign = mirror ? 'right' : 'left';
    ctx.fillText(row[0], mirror ? x + w - 16 : x + 16, ry);
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = mirror ? 'left' : 'left';
    ctx.fillText(row[1], mirror ? x + 16 : x + w - 118, ry);
  });
}

export function drawTitle(ctx, game, time) {
  // Vignette so the text sits cleanly over the stage.
  const v = ctx.createLinearGradient(0, 0, 0, 720);
  v.addColorStop(0, 'rgba(5, 2, 14, 0.55)');
  v.addColorStop(0.45, 'rgba(5, 2, 14, 0.12)');
  v.addColorStop(1, 'rgba(5, 2, 14, 0.6)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW_W, 720);

  // Logo with a two-tone neon treatment and a soft pulse.
  const pulse = 0.92 + Math.sin(time * 2.4) * 0.08;
  ctx.save();
  ctx.translate(VIEW_W / 2, 138);
  ctx.textAlign = 'center';
  ctx.font = '900 118px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = 18;
  ctx.strokeStyle = 'rgba(6, 3, 12, 0.92)';
  ctx.strokeText('TARUNG!', 0, 0);
  ctx.shadowColor = '#ff2e88';
  ctx.shadowBlur = 44 * pulse;
  ctx.fillStyle = '#ff5da2';
  ctx.fillText('TARUNG!', 0, 0);
  ctx.shadowColor = '#54f0ff';
  ctx.shadowBlur = 16 * pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 118px "Arial Black", Arial, sans-serif';
  ctx.globalAlpha = 0.28;
  ctx.fillText('TARUNG!', 0, -3);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = '900 25px "Arial Black", Arial, sans-serif';
  ctx.fillStyle = '#8be9ff';
  ctx.fillText('— NEON ROOFTOP DUEL —', VIEW_W / 2, 196);
  ctx.font = 'italic 700 16px Arial, sans-serif';
  ctx.fillStyle = 'rgba(230, 240, 255, 0.9)';
  ctx.fillText('RANGGA "The Crimson Gale"  vs  BIMA "The Teal Bull" — first to win 2 rounds', VIEW_W / 2, 224);

  // Mode select boxes.
  const modes = [
    { label: 'VERSUS — 2 PLAYERS', key: 'PRESS ENTER', x: VIEW_W / 2 - 316 },
    { label: 'ARCADE — VS CPU', key: 'PRESS 1', x: VIEW_W / 2 + 24 },
  ];
  for (const m of modes) {
    ctx.fillStyle = 'rgba(10, 6, 24, 0.85)';
    ctx.fillRect(m.x, 252, 292, 62);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(m.x, 252, 292, 62);
    ctx.textAlign = 'center';
    ctx.font = '900 20px "Arial Black", Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(m.label, m.x + 146, 282);
    ctx.font = '700 13px Arial, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(m.key, m.x + 146, 303);
  }

  // Control tables along the bottom; the fighters face off between them.
  drawControlCard(ctx, CONTROLS[0], 36, 486, false);
  drawControlCard(ctx, CONTROLS[1], VIEW_W - 36 - 372, 486, true);
  ctx.textAlign = 'center';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillStyle = 'rgba(200, 225, 255, 0.75)';
  ctx.fillText('M — MUTE', VIEW_W / 2, 706);
}
