// stage.js — the neon rooftop at dusk: gradient sky with a big low moon,
// three parallax skyline layers with lit windows, a glowing TARUNG neon
// sign, rooftop props, and the wet floor the fighters are reflected in.
// Everything is procedural and deterministic (a tiny seeded table drives
// the buildings and windows) so screenshot scenes are stable.

import { FLOOR_Y, VIEW_H, VIEW_W } from './config.js';

// Deterministic pseudo-random from an integer seed.
function rnd(seed) {
  let s = seed * 2654435761 % 4294967296;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// Pre-build the three skyline layers once: buildings with widths, heights
// and a sparse grid of windows that are lit (warm or cool) or dark.
function buildLayer(seed, count, minH, maxH, baseY) {
  const rand = rnd(seed);
  const buildings = [];
  let x = -30;
  while (x < VIEW_W + 40 && buildings.length < count + 8) {
    const w = 46 + rand() * 92;
    const h = minH + rand() * (maxH - minH);
    const windows = [];
    const cols = Math.floor(w / 17);
    const rows = Math.floor(h / 22);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (rand() < 0.34) windows.push({ c, r, warm: rand() < 0.72, tw: rand() });
      }
    }
    buildings.push({ x, w, h, windows, antenna: rand() < 0.3 });
    x += w + 4 + rand() * 22;
  }
  return { buildings, baseY };
}

const LAYERS = [
  { data: buildLayer(11, 16, 120, 250, FLOOR_Y - 6), color: '#241243', winA: 0.5 },
  { data: buildLayer(47, 15, 90, 190, FLOOR_Y - 2), color: '#2e1854', winA: 0.75 },
  { data: buildLayer(93, 14, 48, 120, FLOOR_Y), color: '#3a2066', winA: 1 },
];

function drawLayer(ctx, layer, time, parallax) {
  const off = Math.sin(time * 0.05) * parallax;
  ctx.fillStyle = layer.color;
  for (const b of layer.data.buildings) {
    const bx = b.x + off;
    const by = layer.data.baseY - b.h;
    ctx.fillRect(bx, by, b.w, b.h + 8);
    if (b.antenna) {
      ctx.fillRect(bx + b.w / 2 - 1, by - 16, 2, 16);
      ctx.fillStyle = 'rgba(255, 70, 90, 0.8)';
      ctx.beginPath(); ctx.arc(bx + b.w / 2, by - 18, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = layer.color;
    }
    for (const win of b.windows) {
      const flicker = win.tw > 0.92 && Math.sin(time * 2 + win.tw * 40) > 0.6 ? 0.25 : 1;
      ctx.fillStyle = win.warm
        ? `rgba(255, 196, 110, ${layer.winA * flicker})`
        : `rgba(150, 225, 255, ${layer.winA * flicker})`;
      ctx.fillRect(bx + 7 + win.c * 17, by + 9 + win.r * 22, 8, 11);
    }
    ctx.fillStyle = layer.color;
  }
}

export function drawBackground(ctx, time, shakeX) {
  // Dusk sky: deep violet up top melting into burnt orange at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, '#12082b');
  sky.addColorStop(0.42, '#33135c');
  sky.addColorStop(0.72, '#7a2560');
  sky.addColorStop(0.92, '#c7503f');
  sky.addColorStop(1, '#e8843c');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, VIEW_W + 40, FLOOR_Y + 22);

  // Early stars in the dark upper band.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const starRand = rnd(7);
  for (let i = 0; i < 42; i++) {
    const sx = starRand() * VIEW_W;
    const sy = starRand() * 170;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.4 + i * 1.7));
    ctx.globalAlpha = tw * (1 - sy / 220);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // The big moon, low and pale, with a soft halo.
  const moonX = 1018;
  const moonY = 128;
  const halo = ctx.createRadialGradient(moonX, moonY, 30, moonX, moonY, 150);
  halo.addColorStop(0, 'rgba(255, 240, 200, 0.5)');
  halo.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 160, moonY - 160, 320, 320);
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath(); ctx.arc(moonX, moonY, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(214, 188, 150, 0.5)';
  ctx.beginPath(); ctx.arc(moonX - 16, moonY - 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(moonX + 14, moonY + 16, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(moonX + 22, moonY - 20, 5, 0, Math.PI * 2); ctx.fill();

  // Slow clouds crossing the moon.
  ctx.fillStyle = 'rgba(30, 14, 54, 0.55)';
  for (let i = 0; i < 4; i++) {
    const cx = ((time * (4 + i * 1.6) + i * 380) % (VIEW_W + 320)) - 160;
    const cy = 56 + i * 44;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 92, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 5, 62, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawLayer(ctx, LAYERS[0], time, 2);
  drawLayer(ctx, LAYERS[1], time, 4);
  drawLayer(ctx, LAYERS[2], time, 7);

  drawNeonSign(ctx, time);
  drawRooftopProps(ctx);
}

// The TARUNG sign: tube letters on a dark board mounted on a near
// rooftop at the left of the frame (below the HUD, above the fighters'
// heads), pink-cyan neon with a mains flicker that mostly behaves.
function drawNeonSign(ctx, time) {
  const x = 52;
  const y = 316;
  const w = 316;
  const h = 76;
  // The building the sign is bolted to, with a few lit windows.
  ctx.fillStyle = '#2a1650';
  ctx.fillRect(x - 14, y + h, w + 28, FLOOR_Y - y - h + 4);
  ctx.fillStyle = 'rgba(255, 196, 110, 0.8)';
  for (const [wx, wy] of [[30, 26], [86, 52], [150, 30], [228, 58], [286, 24], [196, 84], [64, 92]]) {
    ctx.fillRect(x + wx, y + h + wy, 9, 12);
  }
  ctx.fillStyle = 'rgba(150, 225, 255, 0.75)';
  ctx.fillRect(x + 118, y + h + 66, 9, 12);
  ctx.fillRect(x + 252, y + h + 96, 9, 12);
  ctx.fillStyle = 'rgba(10, 5, 24, 0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120, 240, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // Support struts down into the rooftop below.
  ctx.strokeStyle = 'rgba(8, 4, 18, 0.9)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 40, y + h); ctx.lineTo(x + 30, y + h + 22);
  ctx.moveTo(x + w - 40, y + h); ctx.lineTo(x + w - 30, y + h + 22);
  ctx.stroke();

  const flicker = Math.sin(time * 31) > 0.985 || Math.sin(time * 7.3) > 0.995 ? 0.45 : 1;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 50px "Arial Black", Arial, sans-serif';
  ctx.shadowColor = '#ff2e88';
  ctx.shadowBlur = 26 * flicker;
  ctx.globalAlpha = 0.9 * flicker;
  ctx.fillStyle = '#ff5da2';
  ctx.fillText('TARUNG', x + w / 2, y + h / 2 + 2);
  ctx.shadowColor = '#54f0ff';
  ctx.shadowBlur = 12 * flicker;
  ctx.globalAlpha = 0.55 * flicker;
  ctx.fillStyle = '#bffbff';
  ctx.fillText('TARUNG', x + w / 2, y + h / 2 + 2);
  ctx.restore();
  ctx.font = '700 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(140, 240, 255, 0.85)';
  ctx.fillText('N E O N   R O O F T O P   D U E L', x + w / 2, y + h + 17);
}

// Silhouetted props on our own roof: water tank, AC boxes, railing, and
// the far parapet edge the skyline sits behind.
function drawRooftopProps(ctx) {
  ctx.fillStyle = '#1b0f33';
  // Water tank on the left skyline edge of the roof.
  ctx.fillRect(1152, FLOOR_Y - 118, 74, 62);
  ctx.beginPath();
  ctx.moveTo(1146, FLOOR_Y - 118);
  ctx.lineTo(1189, FLOOR_Y - 142);
  ctx.lineTo(1232, FLOOR_Y - 118);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(1162, FLOOR_Y - 56, 8, 56);
  ctx.fillRect(1208, FLOOR_Y - 56, 8, 56);
  // AC units and a vent pipe near the floor line.
  ctx.fillRect(96, FLOOR_Y - 34, 66, 34);
  ctx.fillRect(1108, FLOOR_Y - 26, 52, 26);
  ctx.fillRect(1052, FLOOR_Y - 52, 10, 52);
  ctx.fillStyle = 'rgba(140, 240, 255, 0.16)';
  ctx.fillRect(96, FLOOR_Y - 34, 66, 3);
  ctx.fillRect(1108, FLOOR_Y - 26, 52, 3);
  // Parapet lip behind the fighters.
  ctx.fillStyle = '#150a29';
  ctx.fillRect(-20, FLOOR_Y - 8, VIEW_W + 40, 10);
  ctx.fillStyle = 'rgba(255, 110, 160, 0.25)';
  ctx.fillRect(-20, FLOOR_Y - 8, VIEW_W + 40, 2);
}

// ---------------------------------------------------------------------------
// The floor itself: a wet rooftop slab. drawFloorBase paints the slab and
// its neon edge strip before the fighter reflections are mirrored onto it;
// drawFloorSheen runs last, dragging light streaks and rain ripples across
// the reflections so the surface reads as standing water over concrete.
// ---------------------------------------------------------------------------
export function drawFloorBase(ctx) {
  const slab = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW_H);
  slab.addColorStop(0, '#2c1a4d');
  slab.addColorStop(0.12, '#241543');
  slab.addColorStop(0.5, '#180d30');
  slab.addColorStop(1, '#0c0619');
  ctx.fillStyle = slab;
  ctx.fillRect(-20, FLOOR_Y, VIEW_W + 40, VIEW_H - FLOOR_Y + 20);

  // Expansion seams in the concrete.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 2;
  for (const sx of [220, 480, 740, 1000]) {
    ctx.beginPath();
    ctx.moveTo(sx, FLOOR_Y + 4);
    ctx.lineTo(sx - 26, VIEW_H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-20, FLOOR_Y + 58);
  ctx.lineTo(VIEW_W + 20, FLOOR_Y + 58);
  ctx.stroke();

  // Neon edge strip along the parapet: pink bleeding into cyan.
  const strip = ctx.createLinearGradient(0, 0, VIEW_W, 0);
  strip.addColorStop(0, 'rgba(255, 46, 136, 0.75)');
  strip.addColorStop(0.5, 'rgba(180, 90, 255, 0.65)');
  strip.addColorStop(1, 'rgba(84, 240, 255, 0.75)');
  ctx.fillStyle = strip;
  ctx.fillRect(-20, FLOOR_Y + 1, VIEW_W + 40, 3);

  // Puddle glows parked under the sign and the moon.
  const puddle = (x, w, color) => {
    const g = ctx.createRadialGradient(x, FLOOR_Y + 26, 4, x, FLOOR_Y + 26, w);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, FLOOR_Y + 26);
    ctx.scale(1, 0.22);
    ctx.translate(-x, -(FLOOR_Y + 26));
    ctx.fillRect(x - w, FLOOR_Y + 26 - w, w * 2, w * 2);
    ctx.restore();
  };
  puddle(255, 210, 'rgba(255, 46, 136, 0.20)');
  puddle(1018, 170, 'rgba(255, 240, 200, 0.13)');
  puddle(640, 260, 'rgba(84, 240, 255, 0.10)');
}

export function drawFloorSheen(ctx, time) {
  // Long specular streaks that drift slowly, as if rain keeps roughing
  // the surface.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const x = 120 + i * 168 + Math.sin(time * 0.7 + i * 2.1) * 9;
    const grad = ctx.createLinearGradient(x, FLOOR_Y, x, VIEW_H);
    grad.addColorStop(0, 'rgba(150, 220, 255, 0.10)');
    grad.addColorStop(1, 'rgba(150, 220, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, FLOOR_Y + 4, 26 + (i % 3) * 10, VIEW_H - FLOOR_Y);
  }
  ctx.restore();

  // Rain ripples: expanding ellipses that fade before they finish.
  const rand = rnd(31);
  ctx.strokeStyle = 'rgba(170, 230, 255, 0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 12; i++) {
    const rx = rand() * VIEW_W;
    const ry = FLOOR_Y + 12 + rand() * (VIEW_H - FLOOR_Y - 22);
    const life = (time * 0.9 + rand() * 7) % 1;
    ctx.globalAlpha = (1 - life) * 0.5;
    ctx.beginPath();
    ctx.ellipse(rx, ry, 4 + life * 15, (4 + life * 15) * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
