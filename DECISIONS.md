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
- Phase 1: the handwriting of an = stays where it was written and hangs in the opening, so you can still move or erase it there. It fades when you walk through it.
- Phase 1: doorways are drawn three deep, and at most nine views per picture. Every repetition is a little paler and the last one is blank paper.
- Phase 1: half an = on a wall shows a dashed outline of the opening to come.
- Phase 1: you do not see yourself through a doorway. A drawn player would block small openings and spoil the view.
- Phase 1: a table that takes chalk wears a cloth, a cage has a slate on its bars and a bookcase has a sheet pinned over it, so that writable always means clean paper.
- Phase 1: a button that needs more than one crate shows that number as small squares.
- Phase 1: when frames are slow, doorways lose levels after hatching has been thinned.
- Phase 1: the last door of the corridor is on a wall that moves (`shy` in the contracts). Players and wall jump back together by a whole number of bays, so the corridor can grow forever in a small world.
- Phase 1: Mr. Kwast's assumption is a mechanism (`proof`). Erasing it ends every law, his signs included, so the finale needs no special code in the signs.
- Phase 1: when a doorway turns the player, the simulation is upright at once and only the eyes swing after it, so that a turn never changes what a law does.
- Phase 1: the corridor stops growing at a length that fits its small world: the first distance to the door plus `far` minus one bay.
- Phase 1: the solver explores situations instead of planning towards a goal, and it is not told the idea. It proves what is possible; what it does not find is only very unlikely, and PUZZLES.md says how far it looked.
