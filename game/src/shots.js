// shots.js — deterministic staged scenes for the screenshots, selected with
// ?shot=cover|clash|end|title&seed=1. Each scene poses the real fighters,
// health, combo counter, banner and sparks exactly where the live game
// would put them, then freezes the action (particles hold mid-burst) so a
// headless browser can photograph the frame.

function snapScarf(f) {
  const feet = f.feetY();
  f.scarf.forEach((p, i) => {
    p.x = f.x - f.facing * (10 + i * 7);
    p.y = feet - f.def.height + 30 + i * 2.2;
  });
}

function setHp(f, hp, ghost) {
  f.hp = hp;
  f.ghostHp = ghost;
}

function poseAttack(f, kind, stateT) {
  f.state = 'attack';
  f.move = f.moves[kind];
  f.moveKind = kind;
  f.moveConnected = true; // staged: combat does not run in a frozen scene
  f.stateT = stateT;
}

export function stageShot(game, name) {
  const { p1, p2 } = game;
  game.frozen = true;
  game.particles.frozen = true;
  game.phase = 'fight';
  game.screen = 'fight';

  if (name === 'title') {
    game.screen = 'title';
    p1.x = 583; p1.facing = 1;
    p2.x = 697; p2.facing = -1;
    snapScarf(p1);
    return;
  }

  if (name === 'cover') {
    // RANGGA's Tendangan Sabit lands on BIMA: big spark, combo running.
    game.round = 2;
    p1.roundsWon = 1;
    p1.x = 505; p1.facing = 1;
    poseAttack(p1, 'special', p1.moves.special.startup + 3);
    setHp(p1, 72, 79);
    p2.x = 690; p2.facing = -1;
    p2.state = 'hitstun'; p2.stateT = 2; p2.stunFrames = 17;
    setHp(p2, 55, 88);
    game.combos[0] = { count: 3, timer: 90 };
    game.timerFrames = 87 * 60;
    game.particles.spawnHitSpark(663, 466, { color: '#ff9e4f', count: 24, power: 1.6 });
    snapScarf(p1);
    return;
  }

  if (name === 'clash') {
    // BIMA's Slam Atas crashes onto RANGGA's guard: block spark, shield up.
    game.round = 1;
    p2.x = 545; p2.facing = 1;
    poseAttack(p2, 'heavy', p2.moves.heavy.startup + 2);
    setHp(p2, 64, 64);
    p1.x = 675; p1.facing = -1;
    p1.state = 'blockstun'; p1.stateT = 1; p1.stunFrames = 7; p1.blocking = true;
    setHp(p1, 88, 93);
    game.timerFrames = 73 * 60;
    game.particles.spawnBlockSpark(652, 468);
    snapScarf(p1);
    return;
  }

  if (name === 'end') {
    // BIMA is down, RANGGA takes the win pose under the K.O. banner.
    game.round = 3;
    game.phase = 'matchend';
    p1.roundsWon = 2;
    p1.x = 468; p1.facing = 1;
    p1.state = 'win'; p1.stateT = 12;
    setHp(p1, 47, 47);
    p2.x = 792; p2.facing = -1;
    p2.state = 'ko'; p2.stateT = 20;
    setHp(p2, 0, 0);
    game.timerFrames = 41 * 60;
    game.banner = { text: 'K.O.!', sub: 'RANGGA WINS', t: 0.5, color: '#ff2e88' };
    game.particles.spawnDust(792, 10);
    snapScarf(p1);
    return;
  }

  // Unknown shot name: fall back to the cover scene.
  stageShot(game, 'cover');
}
