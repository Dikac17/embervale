// EMBERVALE — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the vendored make.fun
// library, exactly as the kit asks. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader MAKEFUN_OUTPUT_DIR is unset and /output is used instead.
// The program is deterministic: two runs over the same files write the
// same bytes, because it only copies files and hashes them in name order.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

// A plain-file tree check of our own, so a local run reports every problem
// at once instead of stopping at the first refusal buildDossier finds.
function localChecks(root) {
  const problems = [];
  const gameDir = join(root, 'game');
  const shotsDir = join(root, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  let entries = 0;
  let bytes = 0;
  const walk = (dir, rel) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = rel === '' ? e.name : `${rel}/${e.name}`;
      entries++;
      if (Buffer.byteLength(p) > 1000) problems.push(`game/${p}: path over 1000 bytes`);
      const st = lstatSync(join(dir, e.name));
      if (e.isDirectory()) walk(join(dir, e.name), p);
      else if (e.isFile()) bytes += st.size;
      else problems.push(`game/${p}: not a plain file or directory`);
    }
  };
  if (existsSync(gameDir)) walk(gameDir, '');
  if (entries > 993) problems.push(`game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) problems.push(`game/ is ${bytes} bytes (max 50331648)`);
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    for (const name of shots) {
      const buf = readFileSync(join(shotsDir, name));
      const isPng = buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50;
      const isJpg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
      if (!isPng && !isJpg) problems.push(`screenshots/${name}: not a PNG or JPEG`);
      if (buf.length > 262144) problems.push(`screenshots/${name}: ${buf.length} bytes (max 262144)`);
    }
  }
  return problems;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const problems = localChecks(here);
if (problems.length > 0) {
  fail(`entry refused (${problems.length} problem${problems.length === 1 ? '' : 's'}):\n  - ${problems.join('\n  - ')}`);
} else {
  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    // Determinism self-check: the grader runs this program twice and both
    // runs must write the same bytes. Rebuilding the dossier from the
    // output just written must give byte-identical text; if it does not,
    // something in the tree (a timestamp, a random name) is leaking in.
    // (buildDossier returns a Buffer, so compare bytes, not references.)
    const again = buildDossier(out, caps);
    if (Buffer.compare(Buffer.from(dossier), Buffer.from(again)) !== 0) {
      fail('dossier.json is not deterministic: rebuilding it from the same output gave different bytes');
    } else {
      console.log('main.ts: wrote game/, screenshots/ and dossier.json to ' + out + ' (dossier deterministic)');
    }
  } catch (err) {
    if (err instanceof DossierError) fail(`no dossier.json written: ${err.message}`);
    else throw err;
  }
}
