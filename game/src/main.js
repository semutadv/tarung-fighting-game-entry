// main.js — boots TARUNG!, owns the match state (title, round intro, fight,
// round end, match end), the fixed-step loop with hitstop and KO slow-mo,
// and the draw order: stage, reflections, shadows, fighters, particles,
// rain, sheen, HUD. With ?shot=<name> it stages a frozen scene instead
// (see shots.js) so screenshots show the real game.

import { FIGHTER_DEFS, FLOOR_Y, ROUND_SECONDS, ROUNDS_TO_WIN, VIEW_H, VIEW_W } from './config.js';
import { Fighter } from './fighters.js';
import { Input, idleIntent } from './input.js';
import { CpuBrain } from './ai.js';
import { resolveAttack, tickCombo } from './combat.js';
import { Particles, Rain } from './particles.js';
import { drawBackground, drawFloorBase, drawFloorSheen } from './stage.js';
import { drawFighter, drawShadow } from './render.js';
import { drawHud, drawTitle } from './hud.js';
import { SoundFX } from './audio.js';
import { makeRng } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input();
const sound = new SoundFX();
const cpu = new CpuBrain(makeRng(20261129));
let muted = false;
window.addEventListener('keydown', (e) => {
  sound.ensure();
  if (e.code === 'KeyM' && sound.ctx) {
    muted = !muted;
    sound.master.gain.value = muted ? 0 : 0.5;
  }
});

function newGame() {
  const p1 = new Fighter(FIGHTER_DEFS[0], 430, 1);
  const p2 = new Fighter(FIGHTER_DEFS[1], 850, -1);
  return {
    screen: 'title',
    mode: 'versus',
    p1,
    p2,
    fighters: [p1, p2],
    particles: new Particles(),
    rain: new Rain(7),
    phase: 'intro',
    phaseT: 0,
    round: 1,
    timerFrames: ROUND_SECONDS * 60,
    banner: null,
    combos: [{ count: 0, timer: 0 }, { count: 0, timer: 0 }],
    hitstopUntil: 0,
    shakeAmp: 0,
    slowmoT: 0,
    roundWinner: null,
    frozen: false,
    time: 0,
  };
}

let game = newGame();

function startRound(g) {
  const wins = [g.p1.roundsWon, g.p2.roundsWon];
  g.p1.reset(430, 1);
  g.p2.reset(850, -1);
  g.p1.roundsWon = wins[0];
  g.p2.roundsWon = wins[1];
  g.phase = 'intro';
  g.phaseT = 0;
  g.timerFrames = ROUND_SECONDS * 60;
  g.combos = [{ count: 0, timer: 0 }, { count: 0, timer: 0 }];
  g.roundWinner = null;
  g.banner = { text: `ROUND ${g.round}`, sub: '', t: 0, color: '#8be9ff' };
}

function startMatch(mode) {
  game = newGame();
  game.mode = mode;
  game.screen = 'fight';
  game.round = 1;
  startRound(game);
}

function endRound(winner, koMoveName) {
  game.roundWinner = winner;
  if (winner) winner.roundsWon++;
  game.phase = 'end';
  game.phaseT = 0;
  game.slowmoT = winner && game.p2.state === 'ko' || game.p1.state === 'ko' ? 65 : 0;
  if (game.p1.state === 'ko' || game.p2.state === 'ko') {
    game.banner = { text: 'K.O.!', sub: koMoveName ? `${winner.def.name} — ${koMoveName}` : winner.def.name, t: 0, color: '#ff2e88' };
    sound.ko();
  } else if (winner) {
    game.banner = { text: 'TIME UP', sub: `${winner.def.name} TAKES THE ROUND`, t: 0, color: '#ffd166' };
    sound.bell();
  } else {
    game.banner = { text: 'DRAW', sub: 'NO POINT', t: 0, color: '#8be9ff' };
  }
}

function step() {
  game.time += 1 / 60;
  if (game.banner) game.banner.t += 1 / 60;
  game.shakeAmp *= 0.88;
  game.rain.update();
  game.particles.update();
  tickCombo(game.combos[0]);
  tickCombo(game.combos[1]);

  if (game.screen === 'title') {
    game.p1.update(idleIntent(), game.p2);
    game.p2.update(idleIntent(), game.p1);
    if (input.arcadePressed()) { sound.ensure(); startMatch('arcade'); }
    else if (input.versusPressed() || input.anyStartPressed()) { sound.ensure(); startMatch('versus'); }
    input.endFrame();
    return;
  }

  const intents = [
    input.intent(0),
    game.mode === 'arcade' ? cpu.intent(game.p2, game.p1) : input.intent(1),
  ];
  const fx = { particles: game.particles, sound };

  if (game.phase === 'intro') {
    game.p1.update(idleIntent(), game.p2);
    game.p2.update(idleIntent(), game.p1);
    game.phaseT++;
    if (game.phaseT === 62) {
      game.banner = { text: 'FIGHT!', sub: '', t: 0, color: '#ffd166' };
      sound.bell();
    }
    if (game.phaseT >= 92) {
      game.phase = 'fight';
      game.banner = null;
    }
  } else if (game.phase === 'fight') {
    const before = [game.p1.state, game.p2.state];
    game.p1.update(intents[0], game.p2);
    game.p2.update(intents[1], game.p1);
    // Jump and swing sounds on fresh actions.
    for (let i = 0; i < 2; i++) {
      const f = game.fighters[i];
      if (f.state === 'attack' && before[i] !== 'attack') sound.whoosh();
      if (f.state === 'jump' && before[i] !== 'jump') sound.jump();
    }
    for (let a = 0; a < 2; a++) {
      const attacker = game.fighters[a];
      const defender = game.fighters[1 - a];
      const result = resolveAttack(attacker, defender, intents[1 - a], fx, game.combos[a]);
      if (!result) continue;
      if (!result.blocked) {
        game.hitstopUntil = performance.now() + result.hitstopMs;
        game.shakeAmp = Math.max(game.shakeAmp, result.shake);
      }
      if (result.ko) {
        endRound(attacker, result.move.name);
        break;
      }
    }
    if (game.phase === 'fight') {
      game.timerFrames--;
      if (game.timerFrames <= 0) {
        const f1 = game.p1.hp / game.p1.def.maxHp;
        const f2 = game.p2.hp / game.p2.def.maxHp;
        endRound(f1 === f2 ? null : f1 > f2 ? game.p1 : game.p2, null);
      }
    }
  } else if (game.phase === 'end' || game.phase === 'matchend') {
    game.p1.update(idleIntent(), game.p2);
    game.p2.update(idleIntent(), game.p1);
    game.phaseT++;
    if (game.phase === 'end' && game.phaseT === 40 && game.roundWinner && game.roundWinner.state !== 'ko') {
      game.roundWinner.state = 'win';
      game.roundWinner.stateT = 0;
    }
    if (game.phase === 'end' && game.phaseT >= 165) {
      if (game.roundWinner && game.roundWinner.roundsWon >= ROUNDS_TO_WIN) {
        game.phase = 'matchend';
        game.phaseT = 0;
        game.banner = { text: `${game.roundWinner.def.name} WINS`, sub: 'PRESS ENTER FOR A REMATCH', t: 0, color: '#ffd166' };
      } else {
        game.round++;
        startRound(game);
      }
    }
    if (game.phase === 'matchend' && input.anyStartPressed()) startMatch(game.mode);
    if (game.phase === 'matchend' && input.versusPressed()) startMatch('versus');
    if (game.phase === 'matchend' && input.arcadePressed()) startMatch('arcade');
  }

  if (game.slowmoT > 0) game.slowmoT--;
  input.endFrame();
}

function draw() {
  const shakeX = (Math.random() - 0.5) * 2 * game.shakeAmp;
  const shakeY = (Math.random() - 0.5) * 1.4 * game.shakeAmp;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawBackground(ctx, game.time, shakeX);
  drawFloorBase(ctx);
  // Wet-floor reflections: the fighters mirrored about the floor line.
  ctx.save();
  ctx.translate(0, 2 * FLOOR_Y + 6);
  ctx.scale(1, -1);
  ctx.globalAlpha = 0.17;
  drawFighter(ctx, game.p2, game.time);
  drawFighter(ctx, game.p1, game.time);
  ctx.restore();
  drawShadow(ctx, game.p1);
  drawShadow(ctx, game.p2);
  drawFighter(ctx, game.p2, game.time);
  drawFighter(ctx, game.p1, game.time);
  game.particles.draw(ctx);
  game.rain.draw(ctx);
  drawFloorSheen(ctx, game.time);
  ctx.restore();

  if (game.screen === 'title') drawTitle(ctx, game, game.time);
  else drawHud(ctx, game);
}

// Fixed-step loop: hitstop freezes the world (but not the render), KO
// slow-mo stretches time, everything else runs at a steady 60 steps/second.
let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = now - last;
  last = now;
  if (dt > 120) dt = 120;
  if (game.frozen) {
    game.time += dt / 1000;
    game.rain.update();
    draw();
    return;
  }
  if (now < game.hitstopUntil) {
    draw();
    return;
  }
  accumulator += dt * (game.slowmoT > 0 ? 0.32 : 1);
  const stepMs = 1000 / 60;
  let steps = 0;
  while (accumulator >= stepMs && steps < 5) {
    step();
    accumulator -= stepMs;
    steps++;
  }
  draw();
}

// Screenshot staging: ?shot=cover|clash|end|title&seed=1 poses the game and
// holds the frame (rain and the sign keep it alive) for the camera.
const params = new URLSearchParams(location.search);
if (params.has('shot')) {
  game.screen = 'fight';
  stageShot(game, params.get('shot'));
}
requestAnimationFrame(frame);
