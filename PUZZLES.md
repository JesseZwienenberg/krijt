# Puzzles

What the solver says about every room. It is written by `npm run solve -- --report`; do not edit it by hand.

The solver explores a room without knowing the idea. A way out that it finds is real: it is replayed from the start, and shortened. "No way out" means that it did not find one in the number of situations given, which makes one very unlikely and does not prove that there is none. It starts at the entrance, and also at every point along our own solutions. A situation is a different combination of places (to 0.8 m), signs, sizes and mechanisms.

## The Wardrobe

`r1-wardrobe`. 1 chalk, record 1. − lifts what you cannot push, and what falls up can press a button on the ceiling.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | not asked | 0 |
| Can you get out with 0 chalk? | not asked | 0 |
| Can you get out without a sign on the wardrobe? | not asked | 0 |

## Joint Effort

`r1-joint-effort`. 2 chalk, record 2. Forces add: 1.5 up does not lift 2 down, but 1.5 + 1 does.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 2 chalk? | Yes | 149,434 |
| Can you get out with 1 chalk? | No way out found | 140,164 |
| Can you get out without a − on the crate? | No way out found | 78,253 |
| Can you get out without a − on the table? | No way out found | 65,042 |

Ways out:

- 2 chalk, about 6 s of walking and waiting: − crate, then − crate + − table

## The Umbrella

`r1-umbrella`. 1 chalk, record 1. What you carry counts too: 2 down and 1 up on a mass of 3 is a third of gravity.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | not asked | 0 |
| Can you get out with 0 chalk? | not asked | 0 |
| Can you get out without a − on the crate? | not asked | 0 |
| Can you get out without the crate? | not asked | 0 |

## Equilibrium

`r1-equilibrium`. 1 chalk, record 1. Balance means "no reason to change", not "at the bottom".

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | not asked | 0 |
| Can you get out with 0 chalk? | not asked | 0 |
| Can you get out without a − on the trunk? | not asked | 0 |

After the − on your own trunk, a − on the other pan also brings you back. That is the same thought about balance.

## Here Is There

`r2-here-is-there`. 1 chalk, record 1. A wall and a ceiling are both just surfaces.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | not asked | 0 |
| Can you get out with 0 chalk? | not asked | 0 |
| Can you get out without a doorway? | not asked | 0 |
| Can you get out without the crate? | not asked | 0 |

## The Endless Fall

`r2-endless-fall`. 1 chalk, record 1. Speed survives a doorway, so falling can be saved up and aimed.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | not asked | 0 |
| Can you get out with 0 chalk? | not asked | 0 |
| Can you get out without a doorway in the ceiling? | not asked | 0 |

The crate is not needed: you can fall through the floor yourself, move the sign, and break the planks in person. That is the same idea, and a better story, so it stays.

## Twins

`r2-twins`. 1 chalk, record 1. An equation fixes the change, not the starting point.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | not asked | 0 |
| Can you get out with 0 chalk? | not asked | 0 |
| Can you get out without an = on the twin? | not asked | 0 |
| Can you get out without the mine? | not asked | 0 |

## Ballast

`r2-ballast`. 3 chalk, record 3. With everything in balance, what you hold decides where you go.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 3 chalk? | not asked | 0 |
| Can you get out with 2 chalk? | not asked | 0 |
| Can you get out without an =? | not asked | 0 |
| Can you get out without the crate? | not asked | 0 |

A − on the platform instead of on the crate also takes you up, but then you ride past the door and have to step off on the way. It still turns on the balance of weights, so it stays.

## The Seesaw

`r3-seesaw`. 1 chalk, record 1. Twice the size is eight times the mass, and distance multiplies again.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | not asked | 0 |
| Can you get out with 0 chalk? | not asked | 0 |
| Can you get out without a ×2 on the crate? | not asked | 0 |
| Can you get out without the crate? | not asked | 0 |

## Small Change

`r3-small-change`. 3 chalk, record 2. A doorway with ×2 halves what goes through it backwards, and one eighth times eight is one.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 3 chalk? | not asked | 0 |
| Can you get out with 2 chalk? | not asked | 0 |
| Can you get out with 1 chalk? | not asked | 0 |
| Can you get out without a doorway? | not asked | 0 |
| Can you get out without a ×2 on the crate? | not asked | 0 |
| Can you get out without the crate? | not asked | 0 |

## The Uneven Door

`r3-uneven-door`. 2 chalk, record 2. A doorway with ×2 doubles speed as well as size, and going back undoes it.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 2 chalk? | not asked | 0 |
| Can you get out with 1 chalk? | not asked | 0 |
| Can you get out without a ×2 on a doorway? | not asked | 0 |
| Can you get out without moving to the papers on the ledge? | not asked | 0 |

## The Ceiling Exam

`r3-ceiling-exam`. 3 chalk, record 3. A sign on a doorway holds for everything that goes through, so − turns you over.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 3 chalk? | not asked | 0 |
| Can you get out with 2 chalk? | not asked | 0 |
| Can you get out without a − on a doorway? | not asked | 0 |
| Can you get out without a ×2 on the crate? | not asked | 0 |
| Can you get out without the crate? | not asked | 0 |

## The Front Hall

`finale`. 2 chalk, record 2. He wrote the assumption, so he holds up everything. Move the furniture first, and take back the = last.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 2 chalk? | Yes | 211,379 |
| Can you get out with 1 chalk? | No way out found | 178,855 |
| Can you get out without walking on the ceiling? | No way out found | 204,728 |

Ways out:

- 2 chalk, about 14 s of walking and waiting: = tall-east~tall-south + − tall-south

Taking back the − of the bookcase first, and then falling on top of it, also works. It needs the same insight about what he wrote, so it stays.
