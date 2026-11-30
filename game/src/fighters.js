// fighters.js — the Fighter: a small state machine (idle, walk, crouch,
// jump, dash, attack, hitstun, blockstun, ko, win) plus gravity, stage
// clamping and body push-out. Combat resolution lives in combat.js; this
// file only decides how a fighter moves and when a move starts.

import { FLOOR_Y, GRAVITY, PUSH_DISTANCE, STAGE_LEFT, STAGE_RIGHT } from './config.js';
import { MOVES, moveDuration, movePhase } from './moves.js';

const STUN_MOVE_LOCK = 2; // frames of an attack a hit can always interrupt

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.moves = MOVES[def.id];
    this.homeX = x;
    this.reset(x, facing);
    // RANGGA's scarf: a chain of points simulated with simple cloth lag.
    this.scarf = [];
    for (let i = 0; i < 7; i++) this.scarf.push({ x: x - facing * i * 7, y: FLOOR_Y - def.height + 26 });
  }

  reset(x, facing) {
    this.x = x;
    this.y = 0; // height of the feet above the floor
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.hp = this.def.maxHp;
    this.ghostHp = this.def.maxHp; // trailing white damage bar (hud.js)
    this.state = 'idle';
    this.stateT = 0; // frames spent in the current state
    this.move = null; // active move definition while state === 'attack'
    this.moveKind = null;
    this.moveConnected = false;
    this.roundsWon = 0;
    this.blocking = false;
    this.crouching = false;
    this.walkPhase = 0;
    this.breathPhase = Math.random() * Math.PI * 2;
  }

  get grounded() {
    return this.y <= 0;
  }

  get busy() {
    return ['attack', 'hitstun', 'blockstun', 'dash', 'ko', 'win'].includes(this.state);
  }

  feetY() {
    return FLOOR_Y - this.y;
  }

  // The box an opponent's attack must reach. Crouching shrinks the top.
  hurtbox() {
    const top = this.crouching ? 104 : this.def.height - 6;
    return {
      left: this.x - this.def.bodyHalf,
      right: this.x + this.def.bodyHalf,
      top: this.feetY() - top,
      bottom: this.feetY(),
    };
  }

  // The box this fighter's current move threatens, or null when not active.
  attackBox() {
    if (this.state !== 'attack' || !this.move) return null;
    if (movePhase(this.move, this.stateT) !== 'active') return null;
    const near = this.x + this.facing * this.def.bodyHalf * 0.5;
    const far = this.x + this.facing * (this.def.bodyHalf * 0.5 + this.move.reach);
    const feet = this.feetY();
    let top;
    let bottom;
    if (this.move.band === 'low') { top = feet - 44; bottom = feet + 2; }
    else if (this.move.band === 'high') { top = feet - this.def.height + 2; bottom = feet - this.def.height * 0.45; }
    else { top = feet - this.def.height * 0.78; bottom = feet - this.def.height * 0.3; }
    return { left: Math.min(near, far), right: Math.max(near, far), top, bottom };
  }

  startMove(kind) {
    this.move = this.moves[kind];
    this.moveKind = kind;
    this.moveConnected = false;
    this.state = 'attack';
    this.stateT = 0;
  }

  // True while the fighter is holding away from the opponent on the ground.
  wantsBlock(intent, opponent) {
    if (!this.grounded) return false;
    const away = opponent.x > this.x ? intent.left : intent.right;
    const toward = opponent.x > this.x ? intent.right : intent.left;
    return away && !toward;
  }

  update(intent, opponent) {
    this.stateT++;
    this.breathPhase += 0.045;
    if (this.ghostHp > this.hp) this.ghostHp = Math.max(this.hp, this.ghostHp - 0.22);

    if (this.state === 'ko' || this.state === 'win') {
      this.applyPhysics(opponent);
      this.updateScarf();
      return;
    }

    const canAct = ['idle', 'walk', 'crouch'].includes(this.state) && this.grounded;
    this.blocking = canAct && this.wantsBlock(intent, opponent);
    this.crouching = this.grounded && intent.down && ['idle', 'walk', 'crouch'].includes(this.state);

    if (this.state === 'hitstun' || this.state === 'blockstun') {
      if (this.stateT >= this.stunFrames) this.state = 'idle';
    } else if (this.state === 'dash') {
      this.x += this.facing * 0 + this.dashDir * this.def.dashSpeed;
      if (this.stateT >= 11) this.state = 'idle';
    } else if (this.state === 'attack') {
      // Lunging moves carry the body forward during their active frames.
      if (this.move && movePhase(this.move, this.stateT) === 'active') {
        this.x += this.facing * (this.move.lunge ?? 0);
      }
      if (this.stateT >= moveDuration(this.move)) {
        this.state = 'idle';
        this.move = null;
        this.moveKind = null;
      }
    } else if (canAct) {
      if (intent.dash !== 0) {
        this.state = 'dash';
        this.stateT = 0;
        this.dashDir = intent.dash;
      } else if (intent.jumpPressed) {
        this.vy = this.def.jumpVelocity;
        this.y = 0.01;
        const drift = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
        this.vx = drift * this.def.walkSpeed * 1.15;
        this.state = 'jump';
      } else if (intent.light || intent.heavy || intent.special) {
        const kind = intent.down ? 'crouch' : intent.light ? 'light' : intent.heavy ? 'heavy' : 'special';
        this.startMove(kind);
      } else if (this.crouching) {
        this.state = 'crouch';
      } else {
        const dir = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
        if (dir !== 0 && !this.blocking) {
          this.x += dir * this.def.walkSpeed;
          this.walkPhase += 0.22;
          this.state = 'walk';
        } else {
          this.state = this.blocking ? 'idle' : 'idle';
        }
      }
    }

    // Air attacks: one per jump, started from the jump state.
    if (!this.grounded && this.state === 'jump' && (intent.light || intent.heavy || intent.special)) {
      this.startMove('air');
    }
    if (this.state === 'attack' && !this.grounded) {
      // Air moves end when the fighter lands (checked in applyPhysics).
    }

    this.applyPhysics(opponent);
    this.updateScarf();
  }

  applyPhysics(opponent) {
    if (!this.grounded || this.vy < 0) {
      this.vy += GRAVITY;
      this.y -= this.vy; // vy is negative going up; y is height above floor
      this.x += this.vx;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.vx = 0;
        if (this.state === 'jump' || this.state === 'attack') {
          this.state = 'idle';
          this.move = null;
          this.moveKind = null;
        }
      }
    }
    this.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, this.x));
    // Body push-out: two fighters may not stand inside each other.
    if (opponent && this.grounded && opponent.grounded) {
      const gap = opponent.x - this.x;
      if (Math.abs(gap) < PUSH_DISTANCE && Math.abs(this.feetY() - opponent.feetY()) < 40) {
        const push = (PUSH_DISTANCE - Math.abs(gap)) / 2 + 0.1;
        const sign = gap === 0 ? 1 : Math.sign(gap);
        this.x -= sign * push;
        opponent.x += sign * push;
        opponent.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, opponent.x));
        this.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, this.x));
      }
    }
    // Always face the opponent while on the ground and free to act.
    if (this.grounded && !this.busy && opponent) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }
  }

  updateScarf() {
    if (this.def.id !== 'rangga') return;
    const anchorX = this.x - this.facing * 10;
    const anchorY = this.feetY() - this.def.height + 30;
    let px = anchorX;
    let py = anchorY;
    for (let i = 0; i < this.scarf.length; i++) {
      const p = this.scarf[i];
      const wave = Math.sin(this.breathPhase * 2.1 - i * 0.9) * (1.5 + i * 0.55);
      const tx = px - this.facing * (6 + i * 0.4);
      const ty = py + 2.4 + wave * 0.4;
      p.x += (tx - p.x) * 0.55;
      p.y += (ty - p.y) * 0.55;
      px = p.x;
      py = p.y;
    }
  }

  // Called by combat.js when a hit lands on this fighter.
  takeHit(move, attacker, blocked) {
    const chip = blocked ? Math.max(1, Math.round(move.damage * 0.12)) : 0;
    this.hp = Math.max(0, this.hp - (blocked ? chip : move.damage));
    this.moveConnected = false;
    if (!blocked) {
      // Armored charges shrug off light hits: damage but no flinch.
      const armored = this.state === 'attack' && this.move?.armor && move.damage < 12;
      if (!armored) {
        this.state = 'hitstun';
        this.stunFrames = move.damage >= 14 ? 17 : move.damage >= 9 ? 13 : 10;
        this.stateT = 0;
        this.move = null;
        this.moveKind = null;
        this.x += (attacker.x < this.x ? 1 : -1) * move.knockback * 1.6;
      }
    } else {
      this.state = 'blockstun';
      this.stunFrames = 7;
      this.stateT = 0;
      this.x += (attacker.x < this.x ? 1 : -1) * move.knockback * 0.7;
    }
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateT = 0;
      this.move = null;
    }
    return this.hp <= 0;
  }
}
