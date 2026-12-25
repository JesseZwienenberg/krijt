# Decisions

One line per choice that the brief left open.

- Phase 0: levels are separate small worlds joined by a page turn, not one large map. This keeps draw calls low and every room testable on its own.
- Phase 0: after writing, time stays frozen until you press the triangle or move the stick, so that there is always time to see the dotted line and to change your mind.
- Phase 0: tapping an existing sign while time runs only stops time. A second tap erases it, so nobody erases by accident.
- Phase 0: the sticks of chalk in the corner are red. They are the player's chalk, so they fall under "red belongs to the player". Buttons and icons are pen-coloured.
- Phase 0: pushing goes before stepping up. You push a low bench when you can, and climb it when it is stuck. The finale relies on this.
- Phase 0: a − on a wall without a doorway is allowed and does nothing yet. It is a true statement about whatever will pass there.
- Phase 0: The Wardrobe stands in a niche of its own width, because an open wall would let you squeeze past it. The room counts as solved when the button goes down.
- Phase 0: a brass tube runs from every button to its door, so that what belongs together can be seen without text.
- Phase 0: blackboards are thinned black ink in unsolved rooms. Pure hatching made the text on them unreadable on a phone.
- Phase 0: noise comes from one small tiling texture and not from calculations per pixel as in the reference, because that is much cheaper on a phone.
- Phase 0: the paint flows along a distance field through the open space of the room, so it goes around corners and furniture instead of growing as a ball.
- Phase 1: the last door of the corridor is on a wall that moves (`shy` in the contracts). Players and wall jump back together by a whole number of bays, so the corridor can grow forever in a small world.
- Phase 1: Mr. Kwast's assumption is a mechanism (`proof`). Erasing it ends every law, his signs included, so the finale needs no special code in the signs.
- Phase 1: something passes a doorway when its middle passes the paper. For the player falling into a floor mouth this counts from the middle of the body (0.85 m), so with ×2 the feet reach 4h + 1.7 m after a step from a height h.
- Phase 1: the player stays upright when a doorway turns the world, so passing also needs room to stand on the other side. Without it the mouth refuses.
- Phase 1: the edge of a mouth steers gently towards its middle, so that nobody has to aim a fall.
- Phase 1: two objects joined by = are one body, so lifting one lifts both weights. What becomes too heavy while you carry it slips out of your hands.
- Phase 1: a mouth that would not fit on its paper is refused, also when ×2 is written later.
- Phase 1: when a doorway closes or moves, whoever stood in it is put back in front of it.
- Phase 1: the seesaw is a plank with trays beside it, so that a crate twice as big does not block the bridge.
- School: each room only offers the signs it teaches (− in room 1, − and = in room 2, all three in room 3).
- School: puzzle 4 puts you on the pan from the start, in a lift shaft. Its door needs the pan to stay at its height for half a second, so riding past does not count and timing never matters.
- School: puzzle 8 has its key under the platform, and it wants 4 crates of weight: the platform, you and one crate. Jumping down with the crate also works and costs the same chalk.
- School: puzzle 9 hangs the 16 crates under the plank, because on top of it they would block the bridge.
- School: puzzle 11 starts from 0.8 m and not 1.25 m. A body goes through a mouth at its middle, so 0.8 m already brings the feet to 4.9 m.
- School: in puzzles 11 and 12 the papers for the second half face away from the room. Visible from the start, they would allow a doorway straight to the end.
- School: in the hall, a hollow of 0.4 m lies under the hanging furniture. Dropped there it cannot be pushed out, so the stairs have to be laid out on the ceiling, without a special rule.
- School: until all rooms are done Mr. Kwast's signs in the hall cannot be erased. The two mouths of his doorway hang opposite each other at 1.6 m: looking out of the front door shows the hall itself.
- School: the last door of the corridor leads to room 3. After each room you come back through the hall, where the next line of the proof is written.
- School: a solution counts as "your own way" when you never did something that the reference solution does.
- Phase 1: the last door of the corridor is on a wall that moves (`shy` in the contracts). Players and wall jump back together by a whole number of bays, so the corridor can grow forever in a small world.
- Phase 1: Mr. Kwast's assumption is a mechanism (`proof`). Erasing it ends every law, his signs included, so the finale needs no special code in the signs.
- Phase 1: when a doorway turns the player, the simulation is upright at once and only the eyes swing after it, so that a turn never changes what a law does.
- Phase 1: the corridor stops growing at a length that fits its small world: the first distance to the door plus `far` minus one bay.
- Phase 1: the solver explores situations instead of planning towards a goal, and it is not told the idea. It proves what is possible; what it does not find is only very unlikely, and PUZZLES.md says how far it looked.
- School: in the finale you can also bring down only the bookcase and then fall on top of it. It needs the same insight, so it stays, as "your own way".
