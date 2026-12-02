// Two-phase IDA* search (Kociemba's algorithm, implemented here from the
// algorithm's description), with a node budget instead of a clock: the
// program never reads the wall clock, so two runs on the same input write
// the same bytes.
//
// Shape of the search: iterative deepening on the phase-1 depth d1
// (0, 1, 2, ...). At exactly depth d1, every cube in the subgroup G1
// (edges oriented, middle slice solved) gets a phase-2 search, itself by
// iterative deepening on d2 from its heuristic lower bound. A solution is
// only kept when it is strictly shorter than the best so far, so the
// search keeps improving while nodes remain. Phase-1 depth never needs
// to exceed 12 (every cube reaches G1 within 12 moves), and the loop
// stops once d1 reaches the best length found.
//
// Move pruning: never the same face twice running, and two opposite faces
// only in the canonical order (U before D, R before L, F before B), which
// removes duplicate sequences (those moves commute). A phase-1 path whose
// last move is itself a phase-2 move is skipped for phase 2: the state
// before that move is also in G1 and was already tried with one more
// move of phase-2 room.

import { MOVES, PHASE2_MOVES, MOVE_FACE, facesConflict, compose, type Cubie } from './cube.ts';
import {
  coordsOf, h1, h2,
  TWIST_MOVE, FLIP_MOVE, SLICE_MOVE,
  CORN_MOVE2, EDGE_MOVE2, SLICEP_MOVE2,
  type Coords,
} from './coords.ts';

// True for the moves that belong to the phase-2 set <U, D, R2, F2, L2, B2>.
const IS_PHASE2_MOVE: boolean[] = new Array<boolean>(18).fill(false);
for (const m of PHASE2_MOVES) IS_PHASE2_MOVE[m] = true;

export class TwoPhaseSolver {
  private nodes = 0;
  private budget = 0;
  private aborted = false;
  private path1: number[] = new Array<number>(24);
  private path2: number[] = new Array<number>(24);
  private d2len = 0;
  private best: number[] | null = null;
  private bestLen = 0;
  private root: Cubie;

  constructor(root: Cubie) { this.root = root; }

  /** Solve the root cube. Returns move indices (0..17), or null if no
   *  solution of length <= 22 was found within the budget. The first
   *  solution is secured quickly; the rest of the budget goes to finding
   *  shorter ones. */
  solve(budget: number): number[] | null {
    const c = coordsOf(this.root);
    if (c.twist === 0 && c.flip === 0 && c.slice === 0 &&
        c.corn === 0 && c.edge === 0 && c.sliceP === 0) return [];
    this.best = null;
    this.bestLen = 23; // anything <= 22 beats this
    this.nodes = 0;
    this.budget = budget;
    this.aborted = false;
    for (let d1 = 0; d1 < this.bestLen && !this.aborted; d1++) {
      this.dfs1(d1, 0, c.twist, c.flip, c.slice, -1);
    }
    if (this.best) return this.best;
    // Escalation: a solution longer than 22 (practically unreachable for
    // 16-18 move scrambles, but kept as a safety net).
    this.bestLen = 25;
    this.nodes = 0;
    this.budget = budget * 2;
    this.aborted = false;
    for (let d1 = 0; d1 < this.bestLen && !this.aborted; d1++) {
      this.dfs1(d1, 0, c.twist, c.flip, c.slice, -1);
    }
    return this.best;
  }

  /** Phase-1 DFS to exactly depth d1 (togo counts down). */
  private dfs1(d1: number, depth: number, twist: number, flip: number, slice: number, prevFace: number): void {
    if (this.aborted) return;
    if (++this.nodes > this.budget) { this.aborted = true; return; }
    const togo = d1 - depth;
    if (togo === 0) {
      if (h1(twist, flip, slice) === 0 && (depth === 0 || !IS_PHASE2_MOVE[this.path1[depth - 1]])) {
        this.tryPhase2(d1);
      }
      return;
    }
    if (h1(twist, flip, slice) > togo) return;
    for (let m = 0; m < 18; m++) {
      const face = MOVE_FACE[m];
      if (prevFace >= 0 && facesConflict(prevFace, face)) continue;
      this.path1[depth] = m;
      this.dfs1(d1, depth + 1, TWIST_MOVE[twist * 18 + m], FLIP_MOVE[flip * 18 + m], SLICE_MOVE[slice * 18 + m], face);
      if (this.aborted) return;
    }
  }

  /** The cube is in G1 after the phase-1 path of length d1: reconstruct
   *  its cubie state by replaying the path, then run the phase-2 search
   *  by iterative deepening on d2. */
  private tryPhase2(d1: number): void {
    let cub: Cubie = {
      cp: this.root.cp.slice(), co: this.root.co.slice(),
      ep: this.root.ep.slice(), eo: this.root.eo.slice(),
    };
    for (let i = 0; i < d1; i++) cub = compose(cub, MOVES[this.path1[i]]);
    const c = coordsOf(cub);
    const lastFace = d1 === 0 ? -1 : MOVE_FACE[this.path1[d1 - 1]];
    for (let d2 = h2(c.corn, c.edge, c.sliceP); d1 + d2 < this.bestLen; d2++) {
      if (this.dfs2(d2, 0, c.corn, c.edge, c.sliceP, lastFace)) {
        this.best = this.path1.slice(0, d1).concat(this.path2.slice(0, this.d2len));
        this.bestLen = d1 + this.d2len;
        return;
      }
      if (this.aborted) return;
    }
  }

  /** Phase-2 DFS to exactly depth d2 (togo counts down). Returns true on
   *  a solution, recording its length in d2len (may be shorter than d2
   *  when the cube is solved early). */
  private dfs2(d2: number, depth: number, corn: number, edge: number, sliceP: number, prevFace: number): boolean {
    if (this.aborted) return false;
    if (++this.nodes > this.budget) { this.aborted = true; return false; }
    const h = h2(corn, edge, sliceP);
    if (h === 0) { this.d2len = depth; return true; }
    const togo = d2 - depth;
    if (togo === 0) return false;
    if (h > togo) return false;
    for (let j = 0; j < 10; j++) {
      const m = PHASE2_MOVES[j];
      const face = MOVE_FACE[m];
      if (prevFace >= 0 && facesConflict(prevFace, face)) continue;
      this.path2[depth] = m;
      if (this.dfs2(d2, depth + 1, CORN_MOVE2[corn * 10 + j], EDGE_MOVE2[edge * 10 + j], SLICEP_MOVE2[sliceP * 10 + j], face)) return true;
      if (this.aborted) return false;
    }
    return false;
  }
}
