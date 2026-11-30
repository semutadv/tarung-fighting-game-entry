// moves.js — every attack in the game as data: startup / active / recovery
// frames (at 60 fps), damage, reach in pixels, and how the hit feels.
// The two move sets are deliberately different: RANGGA's moves come out fast
// with short recovery but modest damage; BIMA's are slow, huge and punishable.
// `band` is the vertical lane the hitbox covers: 'mid', 'high' or 'low'.
// `lunge` is forward velocity (px/frame) carried during the active frames.
// `limb` tells render.js which body part strikes: 'fist', 'foot', 'slam',
// 'shoulder', 'sweep' or 'elbow'.

export const MOVES = {
  rangga: {
    light: {
      name: 'Jab Lurus', limb: 'fist',
      startup: 5, active: 4, recovery: 8,
      damage: 5, reach: 64, band: 'mid',
      knockback: 3.2, hitstopMs: 70, shake: 2, lunge: 0.8,
    },
    heavy: {
      name: 'Tendangan Lurus', limb: 'foot',
      startup: 11, active: 5, recovery: 16,
      damage: 10, reach: 98, band: 'mid',
      knockback: 5.5, hitstopMs: 120, shake: 4, lunge: 1.2,
    },
    special: {
      name: 'Tendangan Sabit', limb: 'foot',
      startup: 14, active: 8, recovery: 24,
      damage: 16, reach: 152, band: 'high',
      knockback: 9, hitstopMs: 120, shake: 7, lunge: 7.2,
    },
    crouch: {
      name: 'Sapu Kaki', limb: 'sweep',
      startup: 8, active: 4, recovery: 13,
      damage: 7, reach: 86, band: 'low',
      knockback: 4.5, hitstopMs: 70, shake: 3, lunge: 0,
    },
    air: {
      name: 'Tendangan Udara', limb: 'foot',
      startup: 6, active: 12, recovery: 10,
      damage: 9, reach: 80, band: 'high',
      knockback: 5, hitstopMs: 90, shake: 3, lunge: 0,
    },
  },
  bima: {
    light: {
      name: 'Hook Pendek', limb: 'fist',
      startup: 8, active: 4, recovery: 12,
      damage: 7, reach: 60, band: 'mid',
      knockback: 4, hitstopMs: 70, shake: 3, lunge: 0.6,
    },
    heavy: {
      name: 'Slam Atas', limb: 'slam',
      startup: 16, active: 6, recovery: 22,
      damage: 14, reach: 90, band: 'high',
      knockback: 7, hitstopMs: 120, shake: 6, lunge: 1,
    },
    special: {
      name: 'Seruduk Banteng', limb: 'shoulder',
      startup: 18, active: 12, recovery: 26,
      damage: 18, reach: 168, band: 'mid',
      knockback: 11, hitstopMs: 130, shake: 9, lunge: 8.4,
      armor: true, // BIMA charges through light hits without flinching
    },
    crouch: {
      name: 'Pukulan Rendah', limb: 'fist',
      startup: 10, active: 4, recovery: 15,
      damage: 9, reach: 78, band: 'low',
      knockback: 5, hitstopMs: 80, shake: 3, lunge: 0,
    },
    air: {
      name: 'Siku Terbang', limb: 'elbow',
      startup: 8, active: 11, recovery: 12,
      damage: 12, reach: 74, band: 'high',
      knockback: 6, hitstopMs: 100, shake: 4, lunge: 0,
    },
  },
};

// Total frames a move locks its fighter into.
export function moveDuration(move) {
  return move.startup + move.active + move.recovery;
}

// Which phase a move is in at frame t (0-based from the move's first frame).
export function movePhase(move, t) {
  if (t < move.startup) return 'startup';
  if (t < move.startup + move.active) return 'active';
  return 'recovery';
}

// 0..1 progress inside the current phase, for pose interpolation.
export function phaseProgress(move, t) {
  if (t < move.startup) return t / move.startup;
  if (t < move.startup + move.active) return (t - move.startup) / move.active;
  return Math.min(1, (t - move.startup - move.active) / move.recovery);
}
