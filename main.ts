// Hands Emberwild in (Node 22, standard library only). The game is the static site in game/ and
// its screenshots are in screenshots/. This program copies both to the output directory and
// writes dossier.json, the summary the judge reads, with the kit's own make.fun library.
//
// Play locally:    node serve.ts   (then open http://localhost:8080)
// Hand in locally: MAKEFUN_OUTPUT_DIR=out node main.ts   (the grader writes to /output)

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's limits: more than this and the entry would be refused, so refuse it here first. */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy the game and its screenshots next to where the dossier will go. */
function stageEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shots = join(repoRoot, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(outputDir, 'screenshots'), { recursive: true });
}

/** A short account of what is in the staged entry, to read when the dossier is refused. */
function describeStaged(): string {
  const lines: string[] = [];
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      files += 1;
      if (entry.isDirectory()) walk(path);
      else bytes += lstatSync(path).size;
    }
  };
  if (existsSync(join(outputDir, 'game'))) walk(join(outputDir, 'game'));
  lines.push(`game/: ${files} files and directories, ${bytes} bytes (caps ${CAPS.game_max_files} and ${CAPS.game_max_bytes})`);
  const shotsDir = join(outputDir, 'screenshots');
  const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')) : [];
  for (const name of shots) lines.push(`screenshots/${name}: ${lstatSync(join(shotsDir, name)).size} bytes (cap ${CAPS.screenshots?.max_bytes})`);
  if (shots.length === 0) lines.push('screenshots/: no images (3 or 4 are needed)');
  return lines.join('\n');
}

stageEntry();
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, CAPS));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}\n${describeStaged()}`);
  process.exitCode = 1;
}
