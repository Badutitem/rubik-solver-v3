// Rubik's Cube solver v3 for make.fun rubiks-cube-solver-01-run-20261129.
// Engine: min2phase.js (cubing/min2phase.js, dual MIT/GPLv3, see MIN2PHASE-LICENSE.md),
// a Kociemba two-phase solver with stronger pruning tables and 6 symmetry
// conjugates + inverse built in. The JS port's cubie convention is the
// inverse of cube.mjs's, so we feed it the INVERSE cube and apply its
// solution directly to the original cube (verified on all practice cubes).
// Deterministic: node-count budgets only, no clock, no randomness.
// Strategy per cube: default solve (max 22, fast), then one improvement
// attempt at best-1 with a 2M node cap. No practice data embedded.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { Cube, moveName } from './cube.mjs';

const require = createRequire(import.meta.url);
const m2p = require('./min2phase.js');

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const IMPROVE_NODES = 2000000;

function invCube(c: Cube): Cube {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) { inv.cp[c.cp[i]] = i; inv.co[c.cp[i]] = (3 - c.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { inv.ep[c.ep[i]] = i; inv.eo[c.ep[i]] = (2 - c.eo[i]) % 2; }
  return inv;
}
function parseSolution(s: string): number[] | null {
  if (typeof s !== 'string' || s.startsWith('Error') || s.trim() === '') return null;
  const names = ['U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'", 'D', 'D2', "D'", 'L', 'L2', "L'", 'B', 'B2', "B'"];
  const out: number[] = [];
  for (const tok of s.trim().split(/\s+/)) {
    const idx = names.indexOf(tok);
    if (idx < 0) return null;
    out.push(idx);
  }
  return out;
}

m2p.initialize();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  let best: number[] | null = null;
  if (cube !== null) {
    const inv = invCube(cube);
    const cc = () => ({ cp: [...inv.cp], co: [...inv.co], ep: [...inv.ep], eo: [...inv.eo] });
    const r = m2p.solveMax(cc(), 22, Infinity);
    best = parseSolution(r.solution);
    if (best !== null && best.length > 17) {
      const r2 = m2p.solveMax(cc(), best.length - 1, IMPROVE_NODES);
      const cand = parseSolution(r2.solution);
      if (cand !== null && cand.length < best.length) {
        const test = cube.clone(); test.apply(cand);
        if (test.isSolved()) best = cand;
      }
    }
    if (best !== null) {
      const test = cube.clone(); test.apply(best);
      if (!test.isSolved()) best = null;
    }
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
