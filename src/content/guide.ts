/** What the guide says. Plain words, no riddles: Mr. Kwast has those. */
export const GUIDE = {
  walk: 'Slide your left thumb to walk.',
  look: 'Slide your right thumb to look around.',
  hall: 'You are locked in, and the stairs to the front door are gone. Take the open doorway.',
  corridor: 'Start in the first classroom: the door with the − on it.',
  next: 'The next classroom is the open door.',
  last: 'The last classroom is at the end. It is shy: turn round and walk backwards.',
  wardrobe: 'The way out is behind this wardrobe. You have one piece of red chalk: tap the paper on its doors.',
  stroke: 'Draw one line with your finger, from left to right. That is a − (minus).',
  button: 'One straight line, or press the − button.',
  play: 'Time stands still while you write. Press play.',
  open: 'A − makes things fall up. The door is open: walk out.',
  wall: 'A wall cannot fall up. Tap your − to wipe it off, and write on the wardrobe.',
  pick: 'You can carry this. Press to pick it up.',
  drop: 'Press again to put it down.',
  edit: 'While time stands still: drag a sign to move it, tap it to wipe it off and get the chalk back.',
  rewind: 'Went wrong? Hold this button to turn back time.',
  half: 'Now write the other = on a second paper or thing.',
  paper: 'Chalk only holds on blank white paper, not here.',
  stuck: 'Stuck? Tap the blackboard for a hint.',
} as const;

/** Said once, on entering a room: where you want to go, and what is new. */
export const GOALS: Record<string, string> = {
  'r1-joint-effort': 'The way out is up on the ledge. You have two pieces of chalk. What could lift you?',
  'r1-umbrella': 'The way out is across the gap, too wide to jump. What could hold you up in the air a little longer?',
  'r1-equilibrium': 'You stand in a lift. The door is higher up, and only opens when the lift hangs still in front of it.',
  'r2-here-is-there': 'New sign: = (equals). Write it on two sheets of paper, and they become one doorway.',
  'r2-endless-fall': 'The way out is behind the planks. Something fast enough would break them.',
  'r2-twins': 'New use: write = on two things, and they make exactly the same moves.',
  'r2-ballast': 'First the platform has to go all the way down, then up to the door.',
  'r3-seesaw': 'New sign: × 2. Twice as wide, high and deep. That makes a thing eight times as heavy.',
  'r3-small-change': 'The button is behind the small hole. You are too big for it, and so is the crate.',
  'r3-uneven-door': 'The way out is on the high ledge. A × 2 also works on a doorway.',
  'r3-ceiling-exam': 'The way out is across the gap. Every rule you know also holds here.',
  finale: 'Three rooms done. Now your chalk works here too, and you can wipe off what Mr. Kwast wrote. Leave by the front door.',
};
