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
