// Ember Clash — the hand-in program for make.fun (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ beside it into the output
// directory and writes output/dossier.json with buildDossier from the vendored
// make.fun library (vendor/makefun-game.ts, unchanged from the kit).
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output. The program
// runs twice and both runs must write identical bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The scorer's caps for this bounty (reference/gate.json). Only text_max_bytes
// shapes the dossier bytes; the other caps refuse an entry the scorer would
// refuse, so passing them here makes this program fail in the same places.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function fail(message) {
  console.error(`main.ts refused: ${message}`);
  process.exit(1);
}

function copyTree(name) {
  const src = join(here, name);
  if (!existsSync(src)) fail(`missing ${name}/ beside main.ts`);
  cpSync(src, join(out, name), { recursive: true });
}

try {
  // Start from a clean output directory so a stale file can never leak in.
  // Never remove the output directory itself: in the grader it is a mount
  // point the program may not remove (EACCES), so clear only its entries.
  mkdirSync(out, { recursive: true });
  for (const entry of readdirSync(out)) {
    rmSync(join(out, entry), { recursive: true, force: true });
  }
  copyTree('game');
  copyTree('screenshots');

  const dossier = buildDossier(out, CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`wrote ${out}/dossier.json (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    // A refusal report: every cap the dossier build hit, one line each.
    console.error('main.ts refused: buildDossier would not write a dossier:');
    console.error(`  limit: ${err.limit ?? 'unknown'}`);
    console.error(`  reason: ${err.message}`);
    if (err.path) console.error(`  path: ${err.path}`);
    process.exit(1);
  }
  fail(err instanceof Error ? err.message : String(err));
}
