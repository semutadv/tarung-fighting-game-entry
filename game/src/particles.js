// particles.js — hit sparks, block sparks, dust and the rain. Sparks are
// built to read at screenshot distance: a white-hot core flash, a star of
// tapered streaks, flying embers with gravity, and an expanding ring.
// When `frozen` is set (screenshot staging) update() is a no-op and the
// burst holds mid-air exactly as spawned.

import { FLOOR_Y, VIEW_H, VIEW_W } from './config.js';

function makeSpark(x, y, angle, speed, life, size, color, gravity) {
  return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, maxLife: life, size, color, gravity, kind: 'spark' };
}

export class Particles {
  constructor() {
    this.items = [];
    this.frozen = false;
  }

  spawnHitSpark(x, y, opts = {}) {
    const color = opts.color ?? '#ffd166';
    const count = opts.count ?? 15;
    const power = opts.power ?? 1;
    // Core flash + shock ring.
    this.items.push({ kind: 'flash', x, y, r: 16 * power, life: 7, maxLife: 7, color });
    this.items.push({ kind: 'ring', x, y, r: 6, vr: 3.4 * power, life: 12, maxLife: 12, color });
    // Star streaks: long thin rays in the impact colour and white.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (i % 2) * 0.3;
      this.items.push({ kind: 'ray', x, y, angle: a, len: (30 + (i % 3) * 14) * power, life: 8, maxLife: 8, color: i % 2 ? '#ffffff' : color });
    }
    // Embers.
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (1.2 + Math.random() * 4.6) * power;
      this.items.push(makeSpark(x, y, a, sp, 16 + Math.random() * 16, 1.6 + Math.random() * 2.2, i % 3 === 0 ? '#ffffff' : color, 0.22));
    }
  }

  spawnBlockSpark(x, y) {
    // Cooler and more ordered than a hit: a fan of cyan shards bouncing
    // off the guard plus a tight ring, so blocked hits read differently.
    this.items.push({ kind: 'flash', x, y, r: 12, life: 6, maxLife: 6, color: '#8cebff' });
    this.items.push({ kind: 'ring', x, y, r: 5, vr: 2.6, life: 10, maxLife: 10, color: '#8cebff' });
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = 2 + Math.random() * 4;
      this.items.push(makeSpark(x, y, a, sp, 12 + Math.random() * 10, 1.5 + Math.random() * 1.6, i % 2 ? '#dff8ff' : '#54c8ff', 0.3));
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this.items.push({ kind: 'ray', x, y, angle: a, len: 22, life: 7, maxLife: 7, color: '#bffbff' });
    }
  }

  spawnDust(x, count = 10) {
    // Puffs rolling along the floor where a body hit the deck.
    const n = typeof count === 'number' ? count : 10;
    for (let i = 0; i < n; i++) {
      this.items.push({
        kind: 'dust',
        x: x + (Math.random() - 0.5) * 90,
        y: FLOOR_Y - 2 - Math.random() * 6,
        vx: (Math.random() - 0.5) * 1.6,
        vy: -0.3 - Math.random() * 0.7,
        r: 5 + Math.random() * 9,
        life: 26 + Math.random() * 18,
        maxLife: 40,
      });
    }
  }

  update() {
    if (this.frozen) return;
    for (const p of this.items) {
      p.life--;
      if (p.kind === 'spark') {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.96;
      } else if (p.kind === 'ring') {
        p.r += p.vr;
      } else if (p.kind === 'dust') {
        p.x += p.vx;
        p.y += p.vy;
        p.r += 0.35;
      }
    }
    this.items = this.items.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.items) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'flash') {
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r * (1.6 - a * 0.6));
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.4, p.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.globalAlpha = a;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = a * 0.8;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'ray') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - Math.cos(p.angle) * p.len * 0.3, p.y - Math.sin(p.angle) * p.len * 0.3);
        ctx.lineTo(p.x + Math.cos(p.angle) * p.len, p.y + Math.sin(p.angle) * p.len);
        ctx.stroke();
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'dust') {
        ctx.globalAlpha = a * 0.3;
        ctx.fillStyle = '#cbb8e8';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

// Rain: slanted streaks driven by a steady wind, denser near the top of
// the frame, with the odd splash where a drop lands on the roof slab.
export class Rain {
  constructor(intensity = 7) {
    this.drops = [];
    const n = 46 + intensity * 9;
    for (let i = 0; i < n; i++) {
      this.drops.push({
        x: Math.random() * (VIEW_W + 120) - 60,
        y: Math.random() * VIEW_H,
        speed: 13 + Math.random() * 9,
        len: 13 + Math.random() * 12,
      });
    }
    this.wind = -3.2;
  }

  update() {
    for (const d of this.drops) {
      d.y += d.speed;
      d.x += this.wind;
      if (d.y > FLOOR_Y + 30) {
        d.y = -20 - Math.random() * 60;
        d.x = Math.random() * (VIEW_W + 160) - 40;
      }
      if (d.x < -70) d.x += VIEW_W + 140;
    }
  }

  draw(ctx) {
    ctx.strokeStyle = 'rgba(168, 216, 255, 0.38)';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const d of this.drops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + this.wind * 1.4, d.y + d.len);
    }
    ctx.stroke();
    // Bright catches where drops cross the neon glow.
    ctx.strokeStyle = 'rgba(255, 150, 200, 0.20)';
    ctx.beginPath();
    for (let i = 0; i < this.drops.length; i += 5) {
      const d = this.drops[i];
      if (d.y < 240) {
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + this.wind * 1.4, d.y + d.len);
      }
    }
    ctx.stroke();
  }
}
