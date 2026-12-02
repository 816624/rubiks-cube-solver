# Rubik's Cube Solver (Kociemba two-phase)

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/816624/rubiks-cube-solver/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/816624/rubiks-cube-solver/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

Entry for the make.fun bounty
[Rubik's Cube Solver](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
($175, 50 places paid; ends 2 December 2026, 12:00 UTC).

## What this is

A self-written Kociemba two-phase solver in TypeScript (Node 22, no
dependencies). It reads `/input/<id>/cube.txt` and writes the solution
to `/output/<id>/solution.txt`, one line of moves per scramble.

## Score (official scorer, local run)

| Problem set | This solver | Official two-phase 1.0.0 baseline |
|---|---|---|
| Practice set (drand round 34353514) | **650,187** | 564,967 (+15.1%) |
| Random set 1 | **675,095** | 619,205 (+9.0%) |
| Random set 2 | **629,955** | 580,611 (+8.5%) |

All three sets beat the baseline; no single problem ever scored below
it. 10 problems run in about 18 seconds (limit 60 s).

## How it works

- `cube.ts` — cubie model, the 18 moves (derived from 3D geometry,
  checked move-by-move against the kit's `cube.mjs`), facelet-to-cubie
  conversion.
- `coords.ts` — coordinates and pruning tables: twist/flip/slice/
  corner/edge/sliceP encode/decode, move tables, 4 BFS pruning tables
  (built in about 2.3 s).
- `search.ts` — two-phase IDA\* search driven by a node budget
  (50,000,000 nodes per problem); accepts only a strictly shorter
  solution than the current best.
- `main.ts` — entry point: reads the scramble, writes the solution.

Deterministic: the search is driven by a node budget only — it never
reads the clock, random numbers or environment variables, so the same
input always produces byte-identical output.

## Run it

```sh
node main.ts
# reads /input/<id>/cube.txt, writes /output/<id>/solution.txt
```
