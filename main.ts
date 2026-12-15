// Tidewardens hand-in (Node 22, standard library only). Copies the static game (game/) and its
// screenshots (screenshots/) into the output directory and writes dossier.json there with the
// kit's buildDossier. The output directory is /output in the grader, MAKEFUN_OUTPUT_DIR elsewhere:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The gate's limits for this bounty (kit.json and RULES.txt, "The gate"). */
const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  for (const name of readdirSync(join(repoDir, 'screenshots')).sort()) {
    const from = join(repoDir, 'screenshots', name);
    if (name.startsWith('.') || !lstatSync(from).isFile()) continue;
    cpSync(from, join(outputDir, 'screenshots', name));
  }
}

function writeDossier(): void {
  const bytes = buildDossier(outputDir, GATE_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), bytes);
}

if (!existsSync(join(repoDir, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing');
  process.exitCode = 1;
} else {
  copyEntry();
  try {
    writeDossier();
  } catch (error) {
    if (!(error instanceof DossierError)) throw error;
    console.error(`main.ts: no dossier.json written: ${error.message}`);
    process.exitCode = 1;
  }
}
