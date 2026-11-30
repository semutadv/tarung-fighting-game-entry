// TARUNG! — Neon Rooftop Duel: hand-in program (Node 22, standard library
// only). The game itself is the static game/ folder beside this file; this
// program copies game/ and screenshots/ into the output directory and then
// writes dossier.json there with the vendored make.fun library, exactly as
// the gate expects. Outside the grader, MAKEFUN_OUTPUT_DIR names the output
// directory; inside, it defaults to /output.
//
// The output directory may be a mount point, so it is never removed: only
// its previous contents are cleared, entry by entry, before copying.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps from the competition's gate: the dossier text budget, at most four
// screenshots of at most 256 KiB each, and game/ within 993 entries,
// 48 MiB in all, no path over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Remove every entry inside `dir` but never `dir` itself (it may be a mount). */
function clearContents(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

clearContents(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true }).length;
  const shotFiles = readdirSync(join(out, 'screenshots')).length;
  console.log(`main.ts: handed in ${gameFiles} game entries, ${shotFiles} screenshots, dossier ${dossier.length} bytes -> ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
