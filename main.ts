// Rubik's cube solver entry point.
//
// Usage (as the bounty runs it): node /bot/main.ts
//   Reads  /input/<cube-id>/cube.txt  (54 facelets, URFDLB order)
//   Writes /output/<cube-id>/solution.txt  (blank-separated moves, e.g. "U R2 F' ...")
//
// The solver is a two-phase (Kociemba) search implemented in this repo
// (cube.ts, coords.ts, search.ts). It is fully deterministic: the search
// is driven by a node budget, never by the wall clock, so two runs on the
// same input write byte-identical outputs. The node budget is chosen so
// ten cubes finish in ~20 seconds on one CPU, inside the 60 second limit.

import { readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { faceletsToCubie, MOVE_NAME } from './cube.ts';
import { buildMoveTables, buildPruningTables } from './coords.ts';
import { TwoPhaseSolver } from './search.ts';

// Nodes spent per cube: the whole search (first solution, then shorter
// ones while budget remains) is bounded by this. ~30M nodes run in about
// a second on one CPU, so 50M per cube is ~1.6s; ten cubes ~16s plus
// ~2s to build the move and pruning tables.
const NODES_PER_CUBE = 50_000_000;

// A plain 22-move ceiling is the fallback if the node budget is somehow
// spent before any solution (not observed); the solver escalates to 24
// moves on its own in that case.
const INPUT_DIR = '/input';
const OUTPUT_DIR = '/output';

function main(): void {
  buildMoveTables();
  buildPruningTables();
  const ids = readdirSync(INPUT_DIR).filter((name) => existsSync(join(INPUT_DIR, name, 'cube.txt'))).sort();
  for (const id of ids) {
    const facelets = readFileSync(join(INPUT_DIR, id, 'cube.txt'), 'utf8').trim();
    const solver = new TwoPhaseSolver(faceletsToCubie(facelets));
    const moves = solver.solve(NODES_PER_CUBE);
    if (moves === null) {
      throw new Error(`no solution found for ${id} within the node budget`);
    }
    const outDir = join(OUTPUT_DIR, id);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'solution.txt'), moves.map((m) => MOVE_NAME[m]).join(' ') + '\n');
  }
}

main();
