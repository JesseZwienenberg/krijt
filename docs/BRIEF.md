# Build KRIJT

You are building **Krijt**, a first-person 3D puzzle game for my Android phone. This file is the complete brief. Build the whole thing in one go: when you finish, I want to open a link on my phone, install it, and play a game that feels designed, not generated.

Everything the player sees is in **English**. "Krijt" is Dutch for chalk, and it stays the title.

Next to this brief: `docs/ink-reference.js`, working code for the art style I want. Section 8 says how to use it.

---

## 1. How to work

**You are the coordinator of a project with parallel threads and one GitHub repository.** Use the threads, but build a shared foundation first. Parallel work on an undefined core produces six games that don't fit together.

- Don't ask me questions. When this brief leaves something open, choose what makes the better game and record it in one line in `DECISIONS.md`.
- Threads may merge their own pull request into `main` once CI is green. This applies to this repository only. Never force-push `main`.
- This brief (`docs/BRIEF.md`) and the reference code (`docs/ink-reference.js`) are already in the repository. First action: one thread writes a short `CLAUDE.md` with the build commands, the file ownership below and the non-negotiables from section 2. Also save those non-negotiables as the project instructions, so that every thread starts with them.

**Phase 0: foundation (one thread).** Scaffold, CI, GitHub Pages deploy, and the contracts: the TypeScript types for world state, level data, player intents and simulation events. Then a vertical slice: puzzle 1 playable by touch, in the real ink style, with sound, and with the watercolour flooding in at the end. Do not go wide until this slice is beautiful and feels good. It is the quality bar for everything after it.

**Phase 1: four threads in parallel, each owning its own folders.**

| Thread | Owns | Job |
|---|---|---|
| Laws | `src/sim`, `tools/solver` | Deterministic simulation, all sign rules, solver |
| Ink | `src/render` | Ink and watercolour rendering, doorway rendering, performance |
| Hand | `src/input`, `src/ui`, `src/audio` | Touch controls, sign drawing, HUD, menus, sound, haptics, saves, offline |
| School | `src/content` | Levels, room dressing, story, teacher lines, hints |

Changes to the shared contracts go through a small separate pull request that everyone rebases on.

**Phase 2: integration.** Connect everything, then play the game from start to finish by touch in a phone-sized browser. Fix what is broken.

**Phase 3: blind playtests.** For each puzzle, start a fresh thread that has *not* seen the solutions or the level data. It gets screenshots and touch input only, and it thinks out loud. Record where it is confused, what it believed the rules were, and whether the solution felt earned. Redesign weak puzzles and test again, for at least two rounds.

**Phase 4: polish.** Take 20 screenshots across the game, criticise them harshly against section 8 and fix the five worst. Do that twice.

If you run short on budget, cut in this order: extra credit puzzles, margin notes, decorative props. Never cut the finale, the feel of drawing, or the playtests.

---

## 2. Non-negotiables

1. **One rule per sign, no exceptions.** A sign means the same thing on every target. If a puzzle needs a special case, change the puzzle.
2. **Thinking, not reflexes.** No puzzle requires fast reactions. The player can freeze time at any moment.
3. **Red belongs to the player.** Nothing else in the game is red: not a book, not a button, not a UI element.
4. **The simulation is pure and deterministic.** It never touches the DOM or Three.js. The same state and the same input give the same result.
5. **Every puzzle ships with a solver report and a recorded solution that runs in CI.**
6. **Readable on a 6-inch screen.** Beauty never hides the thing you need to see.
7. **Free and offline.** No accounts, no server, no tracking, no runtime downloads. All fonts, textures and sounds are bundled or generated.

---

## 3. The game in one paragraph

You are locked inside an old school. With a piece of chalk you write mathematical signs on walls and objects, and the signs become laws of nature. Write **=** on two walls and they become one opening. Write **−** on a wardrobe and it falls upward. Write **×2** on a crate and it is twice as big and eight times as heavy. The signs combine, and the best solutions come from realising that a rule you already know also applies *there*. The joy we are after is the moment of "oh, of course", followed by something spectacular happening because of you.

**Pillars, in order of importance:** clever puzzles, story and atmosphere, spectacle.

This version contains the three signs **=**, **−** and **×2**, a central corridor, three classrooms with four puzzles each, and a finale in the front hall. It must feel complete: a beginning, an escalation and a real ending.

---

## 4. The laws

Use g = 10 m/s² so the numbers stay clean. Sizes are in metres, and mass is in "crates": a standard crate is a 0.8 m cube with mass 1.

### The signs

| | On an object | On a doorway mouth |
|---|---|---|
| **=** (needs two targets) | Two objects always make exactly the same movement | Two surfaces become one opening, speed preserved |
| **−** | Its gravity is reversed | Whatever passes through comes out with its gravity reversed |
| **×2** | Twice the size, eight times the mass | That mouth is twice the size, so whatever leaves through it is twice as big and twice as fast. Whatever enters through it leaves half as big and half as fast |

The key principle, which the player must be able to discover: **a sign on a doorway applies to everything that passes through it, and going back undoes it.**

### Precise rules

- **= on surfaces.** Two writable, static, axis-aligned surfaces (wall, floor or ceiling, in any mix). A normal mouth is 1.3 × 2.2 m; one with ×2 is 2.6 × 4.4 m. Treat the doorway as a similarity transform: rotation, translation and scale. Position, velocity, held objects and the view through it all follow from that single transform, so the doubling of size and speed is not a separate effect.
- **= on objects.** Both make the same displacement in world directions. They act as one body: total force divided by total mass. If one is blocked, both are blocked. A crate and a crate with − cancel out exactly and hover.
- **Forces add.** A held object and its carrier are one body too. This must produce real results: the player (mass 2) holding a crate with − falls at one third of normal gravity.
- **Passing through a doorway is permanent** until you pass back or a sign changes it. Signs written *on* an object end when erased.
- Size is limited to ½, 1 and 2 for the player, and ¼ to 4 for objects. If something would exceed the limit or doesn't fit, the mouth is simply solid for it, and the paper there visibly refuses.
- Speed is capped at 30 m/s. A balanced linked pair, pulley or seesaw comes gently to rest instead of drifting forever.
- One of each sign per target. = connects two surfaces or two objects, never one of each.

### The player

- Mass 2, height 1.7 m, walking speed 3.2 m/s. Steps up ledges of 0.45 m. All of this scales with size.
- Can lift mass 1 and push mass 2 at normal size. Strength scales like mass: 8 times when big, ⅛ when small.
- **There is no jump button.** Height comes only from the laws. This keeps the controls simple and the puzzles tight.
- With reversed gravity you walk on the ceiling, and the view rolls smoothly to match. Falling never hurts.
- Each puzzle ends at a door frame with pencilled height marks. Stepping through it returns you to normal size and gravity.

### Physics approach

Write a small custom simulation, not a general physics engine. Puzzle objects are upright boxes that only translate and turn in steps of 90° when a doorway requires it. Seesaws and pulleys are special one-dimensional mechanisms. Use a fixed time step.

Objects that are halfway through a doorway exist on both sides, collide on both sides, and are drawn on both sides. Tumbling, wobble, debris and paper are purely visual and never affect the simulation. This is what makes rewinding, the preview line and the solver possible.

---

## 5. Chalk, time and controls

Design for landscape, held in two hands, and make sure it doesn't break in portrait.

- **Left stick**, bottom left: walks. **Right stick**, bottom right: looks around, and keeps turning while held aside, with adjustable sensitivity. A drag beside the sticks looks around too. (Changed after Jesse played; it was a floating stick and drag to look.)
- **Tap a surface or object to write.** Time freezes at once, the world goes quiet and slightly desaturated, and the target tilts towards you like a page.
- **Draw the sign with your finger.** One straight stroke is −. Two parallel strokes are =. A cross, a 2, or a cross followed by a 2 is ×2. Wait about half a second for a possible second stroke, and show what you recognised while waiting. Be very forgiving. Three small buttons at the edge do the same for anyone who prefers tapping.
- **The player's own strokes become the sign.** Their real handwriting stays on the wall in red chalk, with grain, dust and scratch. This is the emotional centre of the interface, so make it feel wonderful.
- While frozen: drag a sign to move it, tap it to erase it, and tap elsewhere to write another. Moving is free. A dotted line shows where affected objects and you will go over the next 2.5 seconds, calculated by really running the simulation ahead.
- After the first half of an =, the game clearly waits for the second target, which may be seen *through* another doorway.
- **Chalk:** each sign costs one piece, and a complete = counts as one sign. Erasing returns it in full. The chalk left is shown as actual sticks of chalk.
- **Context button** near the right thumb, visible only when useful: pick up, put down, use. Walking while you let go of an object gives it your speed.
- **Rewind:** hold the button and everything runs backwards smoothly, including signs being un-drawn. At least 5 minutes, without a cost or a limit.
- **Freeze button:** stop time without writing, to look around.

Writable surfaces must be obvious without explanation: smooth, clean paper with a thin double frame. Tiles, glass, wood panelling and heavily hatched surfaces do not take chalk.

---

## 6. The puzzles

Each puzzle has one idea, a clear view of the goal from the entrance, and a moment where the obvious attempt fails *in an informative way*. Teach through layout, never through tutorial text. More than one solution is welcome, but never one that skips the idea.

I checked the arithmetic below on paper. Treat the idea and the numbers as fixed, and the geometry as a starting point. If the solver or a playtest proves something wrong, change the room and keep the "of course" moment.

### Room 1: Negative Numbers (−)

1. **The Wardrobe** *(1 chalk).* A wardrobe with mass 8 blocks the exit, and the button that opens it is on the ceiling above. Too heavy to push. Write −: it falls up, clears the door and hits the button. One stroke, two problems solved.
2. **Joint Effort** *(2 chalk).* A ledge at 3 m. A table with mass 1.5 stands in a shallow well with its top just above the floor, and a crate stands underneath it, reachable by sight. With − on the table and you on it, nothing happens: 1.5 up against your 2. Put − on the crate as well, and it pushes the table from below: 2.5 up against 2, and you slowly rise.
3. **The Umbrella** *(1 chalk).* A gap of 3 m, with the far side 2.4 m lower. You can walk off the edge and get 2.2 m across. Holding a crate with −, you fall at one third of gravity and drift 3.8 m.
4. **Equilibrium** *(1 chalk).* You ride one pan of a large pulley. Your pan holds you (2) and a trunk (3). The other holds 4 + 1. It balances at the bottom, and the exit is halfway up. A − on your trunk sends you up, but all the way past the exit. Erase it on the way and the pans balance again, so you come to rest. Balance doesn't mean "at the bottom". It means "no reason to change". The pan moves at 1.2 m/s at most, so freezing in time is easy.

### Room 2: Equations (=, with −)

5. **Here Is There** *(1 chalk).* An unreachable platform behind glass, whose only writable surface is its ceiling. Write = on the wall beside you and on that ceiling, take the crate, step through the wall and fall out of the ceiling. The crate holds down the button.
6. **The Endless Fall** *(1 chalk).* = on floor and ceiling, and a crate falls faster and faster past you. Freeze, move the ceiling sign to the wall facing the barricade, and the crate comes out at 20 m/s and smashes it. It needs about 20 m of falling, so a few loops. Make the acceleration thrilling: pitch, speed lines, papers sucked along.
7. **Twins** *(1 chalk).* Your crate and a crate behind glass. Link them and pushing yours moves the other. The target is 4 m away, but your side has only 2 m of space. Erase, pull your crate back, link again and continue. An equation fixes the change, not the starting point.
8. **Ballast** *(3 chalk).* A platform (1) in a shaft and a caged trunk (3) in a parallel shaft. Link them and write − on the trunk: the platform rises to you. Step on and it hovers, because 3 up equals 1 + your 2 down. Pick up a crate and you sink. At the bottom you unlock the door, which is *halfway* up. Write − on the crate you are holding, rise, and let go of it as you reach the door. You are the control system.

### Room 3: Powers (×2, with = and −)

9. **The Seesaw** *(1 chalk).* On the far side lies one bound stack of 16 crates at distance 2. You have a single crate and free notches at distances 1 to 4. At distance 4 with ×2 it counts as 8 × 4 = 16 × 2. Order matters: once doubled, you can't lift it. When balanced, the plank locks and becomes the bridge.
10. **Small Change** *(3 chalk, record 2).* A hole in the skirting board, 0.6 × 1 m, and behind it a button that needs mass 1. Go through a ×2 doorway *backwards*, carrying the crate: both half size, and at ⅛ strength you can just lift ⅛ of a crate. Behind the hole, write ×2 on the tiny crate: ⅛ × 8 = 1. For the record, reuse the ×2 from the doorway.
11. **The Uneven Door** *(2 chalk).* Step off a 1.25 m platform into a floor mouth, and come out of a ×2 floor mouth: 5 m/s becomes 10 m/s, and you fly to 5 m instead of 1.25 m. You land on the ledge at 4.2 m, but now you're 3.4 m tall and the exit door isn't. Move the mouths up to the ledge and walk back through the same law. The ceiling is a glass skylight, so an endless fall is not an alternative.
12. **The Ceiling Exam** *(3 chalk).* A chasm, an unbroken ceiling 8 m up, and a ceiling button above the middle that needs mass 4. Write − on a doorway, carry the crate through, and you are both walking on the ceiling. You (2) plus the crate (1) are not enough. Put the crate down and write ×2: 8. On the far side, move the doorway and walk back through it to come down. Nobody ever told you that − works on a doorway. You already knew.

### Finale: The Front Hall

See section 7.

### Extra credit, only when everything above is excellent

One optional, truly hard puzzle per room, behind a door with a chalk ∗. Invent them with the solver: search small rooms for solutions that need a surprising combination, then keep only the ones with an elegant explanation.

### Records

Every solved puzzle shows chalk used against the best known number, plus "your own way" when the solution differs from the reference. No stars, no timers, no pressure.

### The solver

A headless tool searches each level over sign placements and high-level actions: write, erase, move, walk to, push, pick up, put down, wait. Per level it reports:

- whether it is solvable, and the minimum chalk;
- the clearly different solutions, and whether any of them skips the key idea;
- whether it can be solved without the intended sign or object (it must not be);
- whether chalk or objects could be removed without consequences.

Write the results to `PUZZLES.md`. When the search finds a clever unintended solution that still needs insight, keep it and give the teacher a line about it.

---

## 7. Story and atmosphere

The tone is dry, warm and slightly eerie. Think of a school on a Sunday where the building is paying attention. No horror and no lore dumps.

**What happened.** Mathematics teacher Mr. Kwast was working on one last proof. It starts with *"Suppose: inside = outside."* He wrote it on the front door, and it became true. Now the front door leads back into the school. It was meant as a proof by contradiction, but from the inside he could never find the contradiction. **You are the contradiction.** If somebody leaves, the assumption is false and the proof is complete.

Let the player piece this together. Never explain it outright.

- **The proof** is on a large board in the front hall. Each finished room adds one line, written by an invisible hand while you watch:
  - after room 1: *"Let up = −down."*
  - after room 2: *"If here = there, then leaving is arriving."*
  - after room 3: *"But half of a way in is still a way out."*
- **Mr. Kwast** is only a shadow, always on a wall where nobody is standing, and handwriting on blackboards. He grades you. Solved with extra chalk: *"Sloppy. But correct."* With the record: *"Elegant."* An unintended solution: *"That is not what I meant. Full marks."* Write at least 50 short reactions to what players really do: writing on the cat, falling for a long time, trying to link a wall to a crate (*"Apples and walls."*), standing still, rewinding far. He is never cruel and never wacky.
- **The cat** is black and called Lemma. She ignores every law, and sits on the ceiling when you first see her. She often sits near what matters, without ever pointing. She can't be written on.
- **The blackboard in each puzzle** gives hints only when you tap it, in three steps: a question, a nudge, nearly the answer.
- **The corridor** connects everything. It grows longer when you walk towards the last door while looking at it, and shrinks when you walk backwards. Lemma is seen walking backwards there. If a player is stuck, a board eventually reads: *"It is shy."*
- **Three more doors** are locked, with →, ( ) and ≠ above them, and light under one of them.
- **Margin notes:** six small hidden drawings in the margins of the world, which together show Mr. Kwast's last day.

**The finale.** From the very first minute, the front hall contains three pieces of furniture stuck to the ceiling by Mr. Kwast's own white − signs: a bench (0.4 m), a cabinet (0.8 m) and a bookcase (1.2 m). Each has mass 2 or less, so you can push it. You have walked underneath them all game. The front door is 1.6 m up, and the stairs are gone. His = is on the door.

If you erase his sign, *every* law disappears: his and yours, all sizes and all gravity. So the staircase has to exist afterwards, and there will be no chalk to help. The insight is to go up to the ceiling through a − doorway, push the furniture into a row above the missing stairs, come down, and then erase the sign. Everything falls. The bench, cabinet and bookcase land as 0.4, 0.8 and 1.2 m steps up to the door.

Make this the moment people remember. All through the school you hear things coming down, one by one. The colour drains until only pen on paper is left. Silence. You climb the stairs you planned. You open the door, and outside is the only fully painted world in the game, spilling over the torn edge of the paper. Lemma walks out first. Behind you, chalk on a board: *"Contradiction. ∎"* A pause. *"Sloppy. But correct."* Credits, while your own handwriting from all the puzzles drifts past.

If the furniture lands wrong, rewind works here too.

---

## 8. Art: ink and watercolour

Everything looks drawn by hand on warm cream paper with a frayed edge.

**Use `docs/ink-reference.js`.** It contains three styles; I want the second one, "Ink" (`uInk = 1`, and the second entry in `STY`). Take over its line ribbons, hatching, paper, wash and doorway edge, then remove the other two styles and everything only they need. It is a style proof of one static room, so restructure it, make it cheaper, and improve on it. Match its look first, then surpass it.

- **Lines:** black pen of varying width, slightly crooked, doubled, overshooting at corners. They "boil" gently, as if redrawn a few times per second. This can be switched off, and is off by default when the phone asks for reduced motion.
- **Shadow** is hatching and cross-hatching, never a dark area.
- **Colour** is transparent watercolour with blooms and hard drying edges: ochre wood, sea-green tiles, salmon-pink curtains.
- **Unsolved rooms are pen on paper only.** On solving, watercolour flows from *your signs* into the room: an uneven wet front that creeps over surfaces, pools in corners and dries with an edge. Three to five seconds, and beautiful every time. Solved rooms stay painted, so the school slowly comes alive.
- **Legibility:** important objects have a heavier outline and a calm, almost unhatched area around them. Hatching gets lighter with distance and never crawls. Test on 360 × 800 and 412 × 915 screens, in landscape.
- **Dressing:** tall windows, herringbone floors, wooden desks, books, coats, a globe, wall maps, radiators, papers on the floor. Each classroom has its own character: room 1 is a tidy arithmetic classroom, room 2 a library and physics lab with glass and pulleys, room 3 a gym and workshop where scale goes wrong. The front hall is large and unfinished, with ink blots, curling paper and parts that were never drawn.

**Spectacle.** Give every room one image worth a screenshot. For example: looking down into an endless fall that turns lighter with every repetition; standing 3.4 m tall in a corridor built for children; walking on the ceiling while Lemma walks beside you.

---

## 9. Sound and touch

Generate everything with Web Audio, with no sample downloads.

- **Chalk** follows your finger: speed controls pitch and roughness, with a tick when you touch down and dust when you stop. Erasing is a soft felt sweep.
- **Laws have voices:** − is a low note bending upward, = is two notes meeting in unison, ×2 is an octave. Combining signs makes a chord, and a solved puzzle resolves it.
- **Music** is sparse prepared piano. Unsolved rooms have single notes and room tone. When the watercolour comes in, so does the harmony.
- **Space:** you hear the other side of a doorway through it. Frozen time muffles everything but the chalk.
- Short vibrations for writing, heavy landings and passing through a doorway, with a setting to switch them off.

---

## 10. Technology

- TypeScript, Vite and Three.js. An installable web app that works fully offline, hosted on GitHub Pages under the repository name. Handle the base path correctly.
- **Doorways are real:** the world is drawn again for each visible mouth, with correct clipping, scale and recursion. At most two pairs per level. Limit recursion to about three levels and let the deepest one fade to blank paper. Skip mouths that are outside the view.
- **Performance target:** 60 fps on a recent mid-range Android phone, never below 30. Resolution adapts automatically, then hatching detail, then recursion depth. Merge static geometry, bake what never changes, and avoid allocations during play. Stay under 150 draw calls and 200,000 triangles per drawn view.
- Levels are typed data, not code, so adding a room later is easy. Structure the signs so that →, ( ) and ≠ can be added without rewriting the core.
- Save automatically: progress, chalk records, handwriting, settings. Resume exactly where I was, also when Android closes the app.
- Settings: look sensitivity, inverted look, left-handed layout, line boil, view-roll comfort mode, field of view, music, sound, vibration, text size, reset progress.
- `?debug` shows frame time, draw calls and resolution, and allows jumping to a level.

**Tests in CI:** the laws, each with exact numbers from section 4; determinism; rewinding to an identical state; doorway passage from every orientation and at every size; sign recognition on varied, messy drawings; every reference solution; a complete playthrough by touch in Playwright; offline start.

Your environment has no phone and probably no graphics card, so you can't measure real frame rates. Use the draw call and triangle limits, and say honestly in the final report that speed on a real phone is untested.

---

## 11. Done means

- A new player understands moving, writing and erasing within one minute, without tutorial text.
- All 12 puzzles and the finale can be completed by touch, from start to end, without a reload.
- The solver confirms each puzzle needs its key idea, and blind playtesters solved most puzzles without the last hint.
- Nothing red on screen belongs to anyone but the player.
- No placeholder art, text or sound. No console errors. No way to get permanently stuck.
- Every room has one image I would want to show a friend.

**Finish with a short report:** the link to play, how to install it, what you changed from this brief and why, which puzzles you trust least, what is untested, and the three things you would improve next. Be honest about weak spots. I'd rather hear them from you than find them myself.
