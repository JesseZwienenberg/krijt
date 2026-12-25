# Krijt

First-person puzzle game in the browser. The full brief is `docs/BRIEF.md`; read the sections you touch. Choices that the brief leaves open go in `DECISIONS.md`, one line each.

## Commands

- `npm run dev`: local server. `npm run build`: production build in `dist/`.
- `npm run typecheck`, `npm test` (vitest), `npm run e2e` (Playwright by touch, needs a build first).
- `npm run solve -- <level>` searches a room for solutions and shortcuts, `npm run solve -- --report` writes `PUZZLES.md`. After changing a room, do both.
- `e2e/school.spec.ts` plays the whole game with real touches, `e2e/rooms.spec.ts` one room at a time. They follow `src/content/solutions.ts`, and `e2e/hands.ts` turns that into thumbs.
- `npx playwright test -g "<name>"` for one touch test.
- `?debug` shows frame time, draw calls and a level list, and puts the game on `window.krijt`. `?debug&level=<id>` jumps, `&r=0.4` sets the resolution. `krijt.held = true` stops the clock, and `krijt.advance(ms)` moves it by hand: use that for screenshots.
- `/tools/gallery/` on the local server shows rooms with every body, mechanism, prop and kind of doorway. From a script: `gallery.open(id)` (any level too), `gallery.write(kind, target)`, `gallery.shot(eye, yaw, pitch)`.
- `tools/playtest/play.mjs` plays with pictures and touches only, for blind playtests: see the README next to it. `SHOTS=<folder> npx playwright test rooms` saves a picture after every step of every solution.
- `node tools/icon.mjs` draws the app icons again.

## Non-negotiables

1. One rule per sign, no exceptions. If a puzzle needs a special case, change the puzzle.
2. Thinking, not reflexes. The player can freeze time at any moment.
3. Red belongs to the player. Nothing else is red (`tests/render/palette.test.ts` checks this).
4. The simulation is pure and deterministic. It never touches the DOM or Three.js.
5. Every puzzle ships with a solver report and a recorded solution that runs in CI.
6. Readable on a 6-inch screen. Beauty never hides what you need to see.
7. Free and offline. No accounts, server, tracking or runtime downloads.

## Who owns what

| Thread | Folders |
|---|---|
| Laws | `src/sim`, `tools/solver` |
| Ink | `src/render` |
| Hand | `src/input`, `src/ui`, `src/audio` |
| School | `src/content` |

`src/contracts` belongs to everyone: change it in a small pull request of its own. `src/app` connects the parts.

## How it fits together

- `src/contracts`: types for level data, world state, intents and events. A level is typed data (`src/content/r1-wardrobe.ts` is the example).
- `src/sim`: `step(world, state, intent)` runs one tick of 1/60 s and returns events. `laws.ts` holds what each sign means; ask it for mass, size and gravity instead of reading signs elsewhere. `vertical.ts` puts everything that must move together in one group: total force / total mass. `Timeline` records inputs and rewinds exactly. `predict` runs ahead for the dotted line.
- `src/render`: `View` reads the state and draws. `materials.ts` has the ink shader; `room.ts` turns solids into walls with only their real edges, and bakes a 3D grid used for corner shade and for the flow of paint. `props.ts` has the furniture. Use colours from `palette.ts` only. `doorways.ts` draws the world again through each mouth, counting depth in the stencil: solid things are on layer 0, and lines, chalk, glass and dust on layer 1. Give a new world material to `keep()`, or it ignores the stencil. `bodies.ts`, `mechanisms.ts` and the `props*.ts` files hold the looks; a prop is one function in a table. `lemma.ts` is the cat, `outside.ts` the painted world behind the front door.
- `src/audio`: `sound.ts` makes every sound, `space.ts` finds the ways a sound reaches the ear (also through doorways), `ears.ts` turns simulation events into sound. The finale calls `undone`, `comingDown`, `silence`, `outside` and `scribble`.
- An exit with `to: 'credits'` ends the game with the credits (`src/ui/credits.ts`).
- `src/app/game.ts`: the loop, writing on a page, taps, saving.

## Rules of the repository

- Pull requests to `main` are merged by their thread once CI is green. Never force-push `main`.
- Limits per drawn view: 150 draw calls and 200,000 triangles.
- Everything the player reads is in English.
