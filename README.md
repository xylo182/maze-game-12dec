# The Cartographer's Hedge — a maze game in five gardens

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/xylo182/maze-game-12dec/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/xylo182/maze-game-12dec/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A maze game for the make.fun bounty
[Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

## The game

You are the cartographer, and the atlas needs five hedge gardens charted by
lantern light. In each garden the maze is there to see — but only where your
lantern has been: the **parchment map fills in as you go**, the **way out**
glows with a beacon of light, and every run is **timed and counted** in the
run ledger (time against par, steps, moon-gems, hearts, score).

- **Five gardens** — The Seedling Rows, The Rosemary Turns, The Night
  Orchard, The Drowned Parterre and The Cartographer's Hedge itself, each
  larger, with more gems and more thorn sprites on patrol.
- **A brass key and an iron gate** — the gate blocks the true path part-way;
  the key always hides in a dead end on the entrance side.
- **Moon-gems and lantern oil** in the dead ends, so detours pay: gems are
  150 points, oil widens your light for 25 seconds.
- **Thorn sprites** that wander the paths and chase by shortest path when
  they can reach you. Three hearts; a prick sends you back to the entrance.
- **Drawn and sounded in code** — hedge walls with leaves and night flowers,
  gravel paths, footprint trails, fireflies, a swinging lantern, and a
  synthesised plucked-string theme with footsteps, chimes and the gate.
  No image or audio files, no network, no libraries.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
http://localhost:8080). Move with **WASD / arrow keys**, or **click any path**
to walk there by the shortest charted route. Find the brass key, open the
iron gate, reach the WAY OUT arch. **P** pauses, **R** restarts the garden,
**M** mutes, **H** shows help. Beat par, gather gems and keep your hearts
for the best score and the rank of Master Cartographer.

## Files

- `main.ts` — the entry program (Node 22, standard library only): copies
  `game/` and `screenshots/` to `$MAKEFUN_OUTPUT_DIR` and writes the dossier
- `serve.ts` — a tiny static server for local play-testing
- `game/` — the playable game as static files (no network, no build step)
- `game/src/` — one file per job: `config.js` the five gardens and palette,
  `maze.js` seeded generation and pathfinding, `render.js` all art in code,
  `audio.js` synthesised sound, `shots.js` screenshot beats, `main.js` the
  state, loop and input, `random.js` the seeded generator
- `screenshots/` — 4 real renders of the game (the first by name is the cover)
- `shots.json` — the `?shot=` beat behind each screenshot
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `LICENSE` — MIT
