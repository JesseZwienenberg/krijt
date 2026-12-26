# Puzzles

What the solver says about every room. It is written by `npm run solve -- --report`; do not edit it by hand.

The solver explores a room without knowing the idea. A way out that it finds is real: it is replayed from the start, and shortened. "No way out" means that it did not find one in the number of situations given, which makes one very unlikely and does not prove that there is none. It starts at the entrance, and also at every point along our own solutions. A situation is a different combination of places (to 0.8 m), signs, sizes and mechanisms.

## The Wardrobe

`r1-wardrobe`. 1 chalk, record 1. − lifts what you cannot push, and what falls up can press a button on the ceiling.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 3,851 |
| Can you get out with 0 chalk? | No way out found | 176 |
| Can you get out without a sign on the wardrobe? | No way out found | 352 |

Ways out:

- 1 chalk, about 3 s of walking and waiting: − wardrobe

## Joint Effort

`r1-joint-effort`. 2 chalk, record 2. Forces add: 1.5 up does not lift 2 down, but 1.5 + 1 does.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 2 chalk? | Yes | 151,871 |
| Can you get out with 1 chalk? | No way out found | 136,160 |
| Can you get out without a − on the crate? | No way out found | 75,143 |
| Can you get out without a − on the table? | No way out found | 60,506 |

Ways out:

- 2 chalk, about 8 s of walking and waiting: − crate, then − crate + − table
- 2 chalk, about 15 s of walking and waiting: − crate, then − table, then − crate + − table

## The Umbrella

`r1-umbrella`. 1 chalk, record 1. What you carry counts too: 2 down and 1 up on a mass of 3 is a third of gravity.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 132,690 |
| Can you get out with 0 chalk? | No way out found | 39,257 |
| Can you get out without a − on the crate? | No way out found | 39,473 |
| Can you get out without the crate? | No way out found | 650 |

Ways out:

- 1 chalk, about 5 s of walking and waiting: − crate

## Equilibrium

`r1-equilibrium`. 1 chalk, record 1. Balance means "no reason to change", not "at the bottom".

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 18,836 |
| Can you get out with 0 chalk? | No way out found | 42 |
| Can you get out without a − on the trunk? | No way out found | 84 |

Ways out:

- 1 chalk, about 5 s of walking and waiting: − trunk
- 1 chalk, about 8 s of walking and waiting: − trunk, then − one
- 1 chalk, about 12 s of walking and waiting: − trunk, then − four, then − one

After the − on your own trunk, a − on the other pan also brings you back. That is the same thought about balance.

## Here Is There

`r2-here-is-there`. 1 chalk, record 1. A wall and a ceiling are both just surfaces.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 125,748 |
| Can you get out with 0 chalk? | No way out found | 6,474 |
| Can you get out without a doorway? | No way out found | 78,029 |
| Can you get out without the crate? | No way out found | 2,303 |

Ways out:

- 1 chalk, about 4 s of walking and waiting: = ceiling~wall

## The Endless Fall

`r2-endless-fall`. 1 chalk, record 1. Speed survives a doorway, so falling can be saved up and aimed.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 163,157 |
| Can you get out with 0 chalk? | No way out found | 16,909 |
| Can you get out without a doorway in the ceiling? | No way out found | 211,471 |

Ways out:

- 1 chalk, about 5 s of walking and waiting: = ceiling~floor, then = floor~wall

The crate is not needed: you can fall through the floor yourself, move the sign, and break the planks in person. That is the same idea, and a better story, so it stays.

## Twins

`r2-twins`. 1 chalk, record 1. An equation fixes the change, not the starting point.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 160,838 |
| Can you get out with 0 chalk? | No way out found | 36,374 |
| Can you get out without an = on the twin? | No way out found | 136,000 |
| Can you get out without the mine? | No way out found | 23,031 |

Ways out:

- 1 chalk, about 5 s of walking and waiting: = mine~twin

## Ballast

`r2-ballast`. 3 chalk, record 3. With everything in balance, what you hold decides where you go.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 3 chalk? | Yes | 188,596 |
| Can you get out with 2 chalk? | No way out found | 172,669 |
| Can you get out without an =? | No way out found | 149,146 |
| Can you get out without the crate? | No way out found | 78,746 |

Ways out:

- 3 chalk, about 10 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − platform + − trunk
- 3 chalk, about 11 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − crate + − trunk
- 3 chalk, about 12 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − platform + − trunk, then − crate + − trunk
- 3 chalk, about 12 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − crate + − trunk, then = platform~trunk + − platform + − trunk
- 3 chalk, about 14 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − platform + − trunk, then = platform~trunk + − crate + − trunk, then − crate + − trunk

A − on the platform instead of on the crate also takes you up, but then you ride past the door and have to step off on the way. It still turns on the balance of weights, so it stays.

## The Seesaw

`r3-seesaw`. 1 chalk, record 1. Twice the size is eight times the mass, and distance multiplies again.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 156,458 |
| Can you get out with 0 chalk? | No way out found | 61,261 |
| Can you get out without a ×2 on the crate? | No way out found | 141,230 |
| Can you get out without the crate? | No way out found | 789 |

Ways out:

- 1 chalk, about 12 s of walking and waiting: ×2 crate

## Small Change

`r3-small-change`. 3 chalk, record 2. A doorway with ×2 halves what goes through it backwards, and one eighth times eight is one.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 3 chalk? | Yes | 221,179 |
| Can you get out with 2 chalk? | Yes | 196,316 |
| Can you get out with 1 chalk? | No way out found | 187,608 |
| Can you get out without a doorway? | No way out found | 190,305 |
| Can you get out without a ×2 on the crate? | No way out found | 217,246 |
| Can you get out without the crate? | No way out found | 62,840 |

Ways out:

- 2 chalk, about 12 s of walking and waiting: = left~right + ×2 left, then = left~right + ×2 crate
- 2 chalk, about 13 s of walking and waiting: = left~right + ×2 left, then ×2 left, then ×2 crate + ×2 left
- 3 chalk, about 16 s of walking and waiting: = left~right + ×2 left, then = left~right + ×2 crate + ×2 left

## The Uneven Door

`r3-uneven-door`. 2 chalk, record 2. A doorway with ×2 doubles speed as well as size, and going back undoes it.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 2 chalk? | Yes | 119,484 |
| Can you get out with 1 chalk? | No way out found | 4,205 |
| Can you get out without a ×2 on a doorway? | No way out found | 55,150 |
| Can you get out without moving to the papers on the ledge? | No way out found | 85,529 |

Ways out:

- 2 chalk, about 7 s of walking and waiting: = middle~step + ×2 middle, then = big~small + ×2 big
- 2 chalk, about 7 s of walking and waiting: = middle~step + ×2 middle, then = middle~small + ×2 middle
- 2 chalk, about 8 s of walking and waiting: = middle~step + ×2 middle, then = big~small + ×2 big, then = big~small
- 2 chalk, about 8 s of walking and waiting: = middle~step + ×2 middle, then = big~step + ×2 middle, then ×2 middle, then = big~middle + ×2 middle
- 2 chalk, about 8 s of walking and waiting: = middle~step + ×2 middle, then = big~middle + ×2 middle

## The Ceiling Exam

`r3-ceiling-exam`. 3 chalk, record 3. A sign on a doorway holds for everything that goes through, so − turns you over.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 3 chalk? | Yes | 208,113 |
| Can you get out with 2 chalk? | No way out found | 204,829 |
| Can you get out without a − on a doorway? | No way out found | 187,536 |
| Can you get out without a ×2 on the crate? | No way out found | 209,680 |
| Can you get out without the crate? | No way out found | 130,060 |

Ways out:

- 3 chalk, about 14 s of walking and waiting: = east~west + − west, then = east~west + ×2 crate + − west, then = back-east~back-west + ×2 crate + − back-west

## The Front Hall

`finale`. 2 chalk, record 2. He wrote the assumption, so he holds up everything. Move the furniture first, and take back the = last.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 2 chalk? | Yes | 222,153 |
| Can you get out with 1 chalk? | No way out found | 194,520 |
| Can you get out without walking on the ceiling? | No way out found | 214,066 |

Ways out:

- 2 chalk, about 11 s of walking and waiting: = tall-east~tall-south + − tall-south

Taking back the − of the bookcase first, and then falling on top of it, also works. It needs the same insight about what he wrote, so it stays.
