# Playing blind

For someone who has never seen this game. You play it on a hidden phone, through pictures and touches, and you think out loud.

**Do not read** `src/`, `tests/`, `e2e/`, `docs/`, `DECISIONS.md`, `PUZZLES.md`, pull requests or project notes. They give everything away, and then the test is worth nothing. This file and `play.mjs` are all you need.

```
npm ci && npm run build && npx vite preview --port 4173 &   # once
node tools/playtest/play.mjs open new 4600 &                # the game from the first page; wait for "ready"
node tools/playtest/play.mjs look                           # prints the name of a picture: read it
node tools/playtest/play.mjs "turn 200 0, walk 0 -50 1.5"   # commands are in the top of play.mjs
```

Time only runs while a command runs, so you can think as long as you like. The game explains itself; if it doesn't, that is a finding.

## Rules

- Before each action, write down in one line what you see, what you believe, and what you expect to happen. Afterwards: was that right?
- Stuck means: 25 commands without a new idea. Then use the help the game itself offers, and note how much of it you needed. Still stuck 25 commands later: write down why, and open the next room with `open <room>` on another port.
- Rooms in order: `r1-wardrobe r1-joint-effort r1-umbrella r1-equilibrium r2-here-is-there r2-endless-fall r2-twins r2-ballast r3-seesaw r3-small-change r3-uneven-door r3-ceiling-exam finale`.

## What to report, for each room

1. Solved? With how many commands, how much chalk, and how much help?
2. What did you think the rules were, and where did the game prove you wrong?
3. Where were you confused, and was that the puzzle, the controls or the picture?
4. Did the solution feel earned, lucky or forced? Did you find another way?
5. Anything ugly, unreadable, broken, or red that isn't yours, with the name of the picture.
