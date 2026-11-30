# TARUNG! — Neon Rooftop Duel

[![make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/semutadv/tarung-fighting-game-entry/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/semutadv/tarung-fighting-game-entry/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

TARUNG! is a two-player fighting game rendered entirely on an HTML5 Canvas (1280×720) — every sprite, backdrop, and sound is generated procedurally in code, so there are no external assets and no network requests at runtime. Two rivals meet on a rain-slick neon rooftop at dusk, where the skyline glows through the drizzle and every clean hit lands with a flash. The duel is a classic speed-versus-power matchup: Rangga, the crimson striker, is slim and quick on his feet, while Bima, the teal brawler, is broad, slow, and built to absorb punishment. Pick a side, trade blows under the neon, and take the best of three rounds.

## The fighters

**RANGGA — the crimson striker (HP 100).** Rangga is the faster of the two: light on his feet, quick to close distance, and quick to recover from his basic attacks. His lower health pool means he cannot afford sloppy exchanges. His special move, **Tendangan Sabit**, is a long-reach lunging spin kick that covers serious ground and punishes opponents who whiff from mid-range — but its long recovery leaves him wide open if it is blocked or dodged, so it rewards timing rather than button-mashing.

**BIMA — the teal brawler (HP 120).** Bima trades speed for mass. He moves deliberately, hits harder per blow, and his extra 20 HP lets him survive trades that would finish Rangga. His special move, **Seruduk Banteng**, is an armored shoulder charge: he barrels forward shoulder-first and can power through an incoming light attack to deliver the hit anyway. The charge is committal — once Bima starts moving, he is going — so Rangga players should jump or block rather than challenge it head-on.

Every attack in TARUNG! has its own reach, damage, and startup/active/recovery frame profile, so spacing and timing matter more than raw aggression. The combat is built to feel weighty and readable: a brief hitstop freezes the action on impact, the screen shakes on heavy connections, and bright hit sparks mark exactly where a strike landed. Blocking is just as legible — hold away from your opponent and incoming attacks glance off with their own block sparks and reduced chip pressure instead of silently eating your health. Health bars show ghost damage that drains down after the real bar, making comebacks easy to read at a glance, and a combo counter tracks your strings when you keep the pressure on.

## How to play

Rounds run on a 99-second timer and are fought best-of-3: win two rounds to take the match. A round ends when one fighter's health reaches zero or when the timer expires, in which case the fighter with more health remaining takes the round.

**Player 1 (Rangga side, left):**

| Action | Key |
| --- | --- |
| Move | A / D |
| Jump | W |
| Crouch | S |
| Light attack | F |
| Heavy attack | G |
| Special | H |
| Block | Hold away from opponent |

**Player 2 (Bima side, right):**

| Action | Key |
| --- | --- |
| Move | Arrow Left / Arrow Right |
| Jump | Arrow Up |
| Crouch | Arrow Down |
| Light attack | K |
| Heavy attack | L |
| Special | ; |
| Block | Hold away from opponent |

**Modes:**

- **VERSUS** — two players share one keyboard, each on their own control set. The classic couch duel.
- **ARCADE** — one player against a CPU-controlled opponent, for solo practice or a quick match against the machine.

**Running it:** open `game/index.html` in a desktop browser and play — no build step, no server, no downloads. For the make.fun hand-in, `main.ts` (Node 22) copies `game/` and `screenshots/` into the output directory and writes `dossier.json` using the vendored make.fun library.
