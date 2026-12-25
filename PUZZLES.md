# Puzzles

What the solver says about every room. It is written by `npm run solve -- --report`; do not edit it by hand.

The solver explores a room without knowing the idea. A way out that it finds is real: it is replayed from the start, and shortened. "No way out" means that it did not find one in the number of situations given, which makes one very unlikely and does not prove that there is none. It starts at the entrance, and also at every point along our own solutions. A situation is a different combination of places (to 0.8 m), signs, sizes and mechanisms.

## The Wardrobe

`r1-wardrobe`. 1 chalk, record 1. − lifts what you cannot push, and what falls up can press a button on the ceiling.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 1,680 |
| Can you get out with 0 chalk? | No way out found | 88 |
| Can you get out without a sign on the wardrobe? | No way out found | 176 |

Ways out:

- 1 chalk, about 3 s of walking and waiting: − wardrobe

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
| Can you get out with all 1 chalk? | Yes | 123,919 |
| Can you get out with 0 chalk? | No way out found | 35,431 |
| Can you get out without a − on the crate? | No way out found | 35,656 |
| Can you get out without the crate? | No way out found | 582 |

Ways out:

- 1 chalk, about 5 s of walking and waiting: − crate

## Equilibrium

`r1-equilibrium`. 1 chalk, record 1. Balance means "no reason to change", not "at the bottom".

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 18,632 |
| Can you get out with 0 chalk? | No way out found | 42 |
| Can you get out without a − on the trunk? | No way out found | 84 |

Ways out:

- 1 chalk, about 4 s of walking and waiting: − trunk, then − four
- 1 chalk, about 4 s of walking and waiting: − trunk
- 1 chalk, about 6 s of walking and waiting: − trunk, then − one

After the − on your own trunk, a − on the other pan also brings you back. That is the same thought about balance.

## Here Is There

`r2-here-is-there`. 1 chalk, record 1. A wall and a ceiling are both just surfaces.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 26,673 |
| Can you get out with 0 chalk? | No way out found | 3,229 |
| Can you get out without a doorway? | No way out found | 18,824 |
| Can you get out without the crate? | No way out found | 1,064 |

Ways out:

- 1 chalk, about 5 s of walking and waiting: = ceiling~wall

## The Endless Fall

`r2-endless-fall`. 1 chalk, record 1. Speed survives a doorway, so falling can be saved up and aimed.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 352,513 |
| Can you get out with 0 chalk? | No way out found | 16,905 |
| Can you get out without a doorway in the ceiling? | No way out found | 134,166 |

Ways out:

- 1 chalk, about 5 s of walking and waiting: = ceiling~floor, then = floor~wall
- 1 chalk, about 8 s of walking and waiting: = ceiling~floor, then = floor~wall, then − crate

The crate is not needed: you can fall through the floor yourself, move the sign, and break the planks in person. That is the same idea, and a better story, so it stays.

## Twins

`r2-twins`. 1 chalk, record 1. An equation fixes the change, not the starting point.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 29,608 |
| Can you get out with 0 chalk? | No way out found | 11,443 |
| Can you get out without an = on the twin? | No way out found | 26,792 |
| Can you get out without the mine? | No way out found | 6,584 |

Ways out:

- 1 chalk, about 5 s of walking and waiting: = mine~twin

## Ballast

`r2-ballast`. 3 chalk, record 3. With everything in balance, what you hold decides where you go.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 3 chalk? | Yes | 188,650 |
| Can you get out with 2 chalk? | No way out found | 169,866 |
| Can you get out without an =? | No way out found | 146,352 |
| Can you get out without the crate? | No way out found | 79,307 |

Ways out:

- 3 chalk, about 10 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − platform + − trunk
- 3 chalk, about 11 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − crate + − trunk
- 3 chalk, about 12 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − platform + − trunk, then = platform~trunk + − crate + − platform
- 3 chalk, about 14 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − platform + − trunk, then = crate~platform + − trunk
- 3 chalk, about 15 s of walking and waiting: = platform~trunk + − trunk, then = platform~trunk + − platform + − trunk, then = crate~platform + − platform + − trunk

A − on the platform instead of on the crate also takes you up, but then you ride past the door and have to step off on the way. It still turns on the balance of weights, so it stays.

## The Seesaw

`r3-seesaw`. 1 chalk, record 1. Twice the size is eight times the mass, and distance multiplies again.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 1 chalk? | Yes | 153,383 |
| Can you get out with 0 chalk? | No way out found | 61,866 |
| Can you get out without a ×2 on the crate? | No way out found | 139,442 |
| Can you get out without the crate? | No way out found | 787 |

Ways out:

- 1 chalk, about 12 s of walking and waiting: ×2 crate

## Small Change

`r3-small-change`. 3 chalk, record 2. A doorway with ×2 halves what goes through it backwards, and one eighth times eight is one.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 3 chalk? | Yes | 220,534 |
| Can you get out with 2 chalk? | Yes | 198,119 |
| Can you get out with 1 chalk? | No way out found | 139,912 |
| Can you get out without a doorway? | No way out found | 190,240 |
| Can you get out without a ×2 on the crate? | No way out found | 236,003 |
| Can you get out without the crate? | No way out found | 62,941 |

Ways out:

- 2 chalk, about 13 s of walking and waiting: = left~right + ×2 left, then = left~right + ×2 crate

## The Uneven Door

`r3-uneven-door`. 2 chalk, record 2. A doorway with ×2 doubles speed as well as size, and going back undoes it.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 2 chalk? | Yes | 117,217 |
| Can you get out with 1 chalk? | No way out found | 4,009 |
| Can you get out without a ×2 on a doorway? | No way out found | 55,009 |
| Can you get out without moving to the papers on the ledge? | No way out found | 83,416 |

Ways out:

- 2 chalk, about 7 s of walking and waiting: = middle~step + ×2 middle, then = big~small + ×2 big
- 2 chalk, about 7 s of walking and waiting: = middle~step + ×2 middle, then = big~step + ×2 middle, then = big~middle + ×2 middle
- 2 chalk, about 9 s of walking and waiting: = middle~step + ×2 middle, then = small~step, then = big~middle + ×2 middle
- 2 chalk, about 9 s of walking and waiting: = middle~step + ×2 middle, then = big~middle + ×2 middle
- 2 chalk, about 9 s of walking and waiting: = middle~step + ×2 middle, then = small~step + ×2 middle, then = small~step, then = big~middle + ×2 middle, then = big~middle + ×2 big

## The Ceiling Exam

`r3-ceiling-exam`. 3 chalk, record 3. A sign on a doorway holds for everything that goes through, so − turns you over.

| Question | Answer | Situations |
|---|---|---|
| Can you get out with all 3 chalk? | Yes | 208,910 |
| Can you get out with 2 chalk? | No way out found | 204,310 |
| Can you get out without a − on a doorway? | No way out found | 188,149 |
| Can you get out without a ×2 on the crate? | No way out found | 210,076 |
| Can you get out without the crate? | No way out found | 127,466 |

Ways out:

- 3 chalk, about 15 s of walking and waiting: = east~west + − west, then = east~west + ×2 crate + − west, then = back-east~back-west + ×2 crate + − back-west
- 3 chalk, about 18 s of walking and waiting: = east~west + − west, then = east~west + ×2 crate + − west, then = back-east~back-west + ×2 crate + − back-west, then ×2 crate, then = back-east~back-west + ×2 crate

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
