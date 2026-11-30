// combat.js — turns an active move's hitbox meeting a hurtbox into a hit:
// block check, damage, hitstop, screen shake, sparks, combo counting and
// the KO signal. Called once per frame for each attacker/defender pair.

function boxesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

// fx is the match's shared effects sink: { particles, sound, onHit(result) }.
// combo tracks consecutive hits taken without recovering, per defender.
export function resolveAttack(attacker, defender, defenderIntent, fx, combo) {
  if (attacker.state !== 'attack' || attacker.moveConnected) return null;
  const hitbox = attacker.attackBox();
  if (!hitbox) return null;
  if (!boxesOverlap(hitbox, defender.hurtbox())) return null;
  attacker.moveConnected = true;

  // Blocking: the defender is on the ground, holding away, and not mid-move.
  const holdingAway = defender.wantsBlock(defenderIntent, attacker);
  const canBlock = defender.grounded && ['idle', 'walk', 'crouch', 'blockstun'].includes(defender.state);
  const blocked = holdingAway && canBlock;

  const move = attacker.move;
  const wasKo = defender.takeHit(move, attacker, blocked);

  // Contact point: middle of the overlap, at the move's band height.
  const cx = (Math.max(hitbox.left, defender.hurtbox().left) + Math.min(hitbox.right, defender.hurtbox().right)) / 2;
  const cy = (hitbox.top + hitbox.bottom) / 2;

  if (blocked) {
    fx.particles.spawnBlockSpark(cx, cy);
    fx.sound.block();
    combo.count = 0;
    return { blocked: true, ko: false, move, x: cx, y: cy };
  }

  combo.count++;
  combo.timer = 95; // frames the combo counter stays on screen
  fx.particles.spawnHitSpark(cx, cy, {
    color: move.damage >= 14 ? '#ff9e4f' : '#ffd166',
    count: move.damage >= 14 ? 22 : 15,
    power: move.damage >= 14 ? 1.5 : 1,
  });
  if (move.damage >= 12) fx.sound.hitHeavy(); else fx.sound.hitLight();
  return {
    blocked: false,
    ko: wasKo,
    move,
    x: cx,
    y: cy,
    hitstopMs: move.hitstopMs,
    shake: move.shake,
    combo: combo.count,
  };
}

// Per-frame combo upkeep: a combo ends when its timer runs out.
export function tickCombo(combo) {
  if (combo.timer > 0) {
    combo.timer--;
    if (combo.timer === 0) combo.count = 0;
  }
}
