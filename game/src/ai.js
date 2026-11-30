// ai.js — the ARCADE mode CPU brain. It re-decides every few frames from
// distance and the opponent's state, and returns the same intent object a
// keyboard produces: approach from far, strike in range, block reactively
// when the opponent swings, and back off after landing a hit sometimes.

import { idleIntent } from './input.js';

export class CpuBrain {
  constructor(rng) {
    this.rng = rng;
    this.plan = idleIntent();
    this.thinkT = 0;
    this.aggression = 0.62;
  }

  intent(me, opponent) {
    this.thinkT--;
    if (this.thinkT > 0) return this.plan;
    this.thinkT = 7 + Math.floor(this.rng() * 8);
    const plan = idleIntent();
    const gap = Math.abs(opponent.x - me.x);
    const toward = opponent.x > me.x;
    const setDir = (p, forward) => {
      const goRight = forward === toward;
      p.right = goRight;
      p.left = !goRight;
    };

    if (me.state === 'hitstun' || me.state === 'blockstun' || me.state === 'ko') return plan;

    // Reactive defence: the opponent is mid-swing and close — hold away.
    if (opponent.state === 'attack' && gap < 240 && this.rng() < 0.62) {
      setDir(plan, false);
      plan.down = this.rng() < 0.3;
      this.plan = plan;
      return plan;
    }

    if (gap > 330) {
      setDir(plan, true); // approach
      if (this.rng() < 0.14) { plan.jumpPressed = true; } // jump in
      if (this.rng() < 0.1) plan.dash = toward ? 1 : -1;
    } else if (gap > 190) {
      setDir(plan, true);
      if (this.rng() < this.aggression * 0.5) plan.special = true; // lunge specials
      else if (this.rng() < 0.3) plan.heavy = true;
    } else if (gap > 105) {
      if (this.rng() < 0.55) plan.heavy = true;
      else if (this.rng() < 0.3) plan.special = true;
      else setDir(plan, true);
    } else {
      // In each other's faces: fast buttons, low mix-ups, occasional retreat.
      const roll = this.rng();
      if (roll < 0.42) plan.light = true;
      else if (roll < 0.58) { plan.down = true; plan.light = true; } // crouch attack
      else if (roll < 0.7) plan.heavy = true;
      else if (roll < 0.8) setDir(plan, false); // back off and reset
      else plan.light = true;
    }
    this.plan = plan;
    return plan;
  }
}
