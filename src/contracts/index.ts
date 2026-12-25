/**
 * The shared contracts. Everything the simulation, renderer, interface and levels agree on lives here.
 * Change this file only in a small pull request of its own.
 *
 * World axes: +y is up, metres, seconds. Mass is in crates (a 0.8 m cube is 1).
 */

export type V3 = [number, number, number];
export type Dir = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

// ---------------------------------------------------------------- constants

export const TICK = 1 / 60;
export const G = 10;
export const MAX_SPEED = 30;
export const MOUTH: readonly [number, number] = [1.3, 2.2];
export const PLAYER = { mass: 2, height: 1.7, width: 0.5, eye: 1.57, walk: 3.2, step: 0.45, lift: 1, push: 2, reach: 2 } as const;

// ---------------------------------------------------------------- signs

/** Adding a sign (→, ( ), ≠) means: a kind here, an entry in SIGNS, a law in src/sim/laws, a voice and a shape. */
export type SignKind = 'minus' | 'equals' | 'double';
export const SIGNS: Record<SignKind, { targets: 1 | 2; glyph: string }> = {
  minus: { targets: 1, glyph: '−' },
  equals: { targets: 2, glyph: '=' },
  double: { targets: 1, glyph: '×2' },
};

/** u runs to the right and v runs up on the face as seen from the front, in metres from its centre. */
export type Target =
  | { on: 'surface'; id: string; u: number; v: number }
  /** face and u, v are in the object's own axes and unscaled size, so a sign turns and grows with it. */
  | { on: 'body'; id: string; face: Dir; u: number; v: number };

export interface SignState {
  id: number;
  kind: SignKind;
  a: Target;
  /** Second half of an =. null while the game waits for it. */
  b: Target | null;
  /** Handwriting ids, one per target. The strokes themselves live outside the simulation. */
  ink: [number, number];
  /** Mr. Kwast's signs are white, cost nothing and can be erased but not moved. */
  by: 'player' | 'kwast';
}

// ---------------------------------------------------------------- level data

export type SolidLook = 'floor' | 'wall' | 'plaster' | 'ceiling' | 'wood' | 'tiles' | 'glass' | 'stone' | 'none';
export interface Solid { id?: string; min: V3; max: V3; look: SolidLook }

/** A clean paper rectangle on static geometry that takes chalk. `up` is the direction of +v. */
export interface Surface { id: string; at: V3; normal: Dir; up: Dir; size: [number, number] }

export type BodyLook = 'crate' | 'wardrobe' | 'table' | 'trunk' | 'bench' | 'cabinet' | 'bookcase' | 'pan' | 'platform' | 'stack' | 'cage'
  /** The end of the corridor with the last door in it. It moves. */
  | 'endwall';
export interface BodyDef {
  id: string;
  look: BodyLook;
  /** Centre at the start. */
  at: V3;
  size: V3;
  mass: number;
  /** Takes chalk on every vertical face, unless this lists faces. */
  writable: boolean | Dir[];
  /** Strapped to another body (a trunk tied to a pan): they always move as one. */
  strappedTo?: string;
  /** Moves only up and down between these heights of its centre (lifts, pans). */
  rail?: { min: number; max: number; maxSpeed: number };
  /** Cannot be pushed by the player or by objects. */
  fixedXZ?: boolean;
}

export type Mechanism =
  /** Pressed when bodies lean on the pad with at least `mass`. `normal` points out of the surface it is on. */
  | { type: 'button'; id: string; at: V3; normal: Dir; size: [number, number]; mass: number }
  /** Opens while all `needs` are active, or stays open after once when `latch`. */
  | { type: 'door'; id: string; min: V3; max: V3; needs: string[]; latch?: boolean; swing: 'left' | 'right' }
  /** Breaks when something hits it at `speed` or more. */
  | { type: 'barricade'; id: string; min: V3; max: V3; speed: number }
  /** Two railed bodies on one rope: a goes up exactly as far as b goes down. */
  | { type: 'pulley'; id: string; a: string; b: string }
  /**
   * A plank on a pivot that is also the bridge. The player's side is the positive side of the axis; the preload hangs at
   * -preload.at. `pivot` is the middle of the top of the plank when level, `width` its width. The notches are trays beside
   * the plank, `side` metres from its middle line. `tilt` is the largest angle in radians. value goes from -1 to 1,
   * positive when the player's side is down. active means balanced, and locked for good.
   */
  | { type: 'seesaw'; id: string; pivot: V3; axis: 'x' | 'z'; notches: number[]; preload: { mass: number; at: number }; tilt: number; width: number; side: number }
  /** Active while the player, or a body, is inside. */
  /** With `fits`, a player larger than this does not count. With `needs`, it only counts while those are active. With `still`, a moving body does not count. */
  | { type: 'zone'; id: string; min: V3; max: V3; who: 'player' | 'body' | 'any'; fits?: number; needs?: string[]; still?: boolean }
  /** Active from the start when this level was solved before. Set by `start`, never changes while playing. */
  | { type: 'done'; id: string; level: string }
  /**
   * The shy end of the corridor. `body` (kinematic, only this moves it) and `exit` keep their offset to each other.
   * A step of the player along `toward` moves it `grow` times as far away while they look at it (within 60° of `toward`),
   * and `shrink` times as far back towards its start while they do not. It never goes further than `far` metres
   * from its start: there, player and body both jump back by a whole number of `period`, which the
   * repeating walls between start and far make invisible.
   */
  | { type: 'shy'; id: string; body: string; exit: string; toward: Dir; far: number; period: number; grow: number; shrink: number }
  /**
   * The assumption of the proof: an = by Mr. Kwast, as an index in `kwastSigns`. When it is erased this becomes active
   * for good and every law ends: all signs go, his and the player's, every scale and gravity is 1 again, and no more chalk is left.
   */
  | { type: 'proof'; id: string; sign: number };

/** `needs`: mechanisms that must be active before it lets anyone out. */
export interface Exit { id: string; min: V3; max: V3; to: string; needs?: string[] }

export interface PropDef { p: string; at: V3; ry?: number; rx?: number; s?: number; o?: Record<string, unknown> }

export interface LevelData {
  id: string;
  room: 1 | 2 | 3 | 0;
  title: string;
  chalk: number;
  record: number;
  /** Signs the player knows here, in the order of the small buttons. */
  signs: SignKind[];
  /** Position of the feet, and the angle looked at: 0 is −z, positive turns left. */
  spawn: { at: V3; yaw: number; pitch?: number };
  /** Inside of the room, for light, shade and the flow of paint. */
  bounds: { min: V3; max: V3 };
  solids: Solid[];
  surfaces: Surface[];
  bodies: BodyDef[];
  mechanisms: Mechanism[];
  /** `fixed`: cannot be erased yet, because the proof is not finished. Refused as 'not-yours'. */
  kwastSigns?: { kind: SignKind; a: Target; b?: Target; fixed?: boolean }[];
  exits: Exit[];
  /** The room counts as solved, and the paint starts, when this mechanism becomes active. */
  solvedBy: string;
  dressing: PropDef[];
  /** Direction the sunlight travels. */
  sun: V3;
  board: { at: V3; normal: Dir; size: [number, number]; text: string[]; hints: [string, string, string] };
  cat?: { at: V3; ry: number; ceiling?: boolean };
  /** The large board with the proof. The app writes the lines of the finished rooms on it. */
  proof?: { at: V3; normal: Dir; size: [number, number] };
  /** A small hidden drawing, found by tapping it. `note` is a key of NOTES in src/content/story. */
  notes?: { note: string; at: V3; normal: Dir; size: [number, number] }[];
}

// ---------------------------------------------------------------- state

export interface BodyState {
  pos: V3;
  vel: V3;
  /** From doorways only; ×2 written on it is added by the laws. */
  scale: number;
  /** From doorways only. 1 is normal, −1 is reversed. */
  grav: 1 | -1;
  /** One of the 24 upright rotations, as an index into ROT (src/sim/rot). */
  rot: number;
  broken: boolean;
}

export interface PlayerState {
  /** Centre of the body box. */
  pos: V3;
  vel: V3;
  scale: number;
  grav: 1 | -1;
  yaw: number;
  pitch: number;
  grounded: boolean;
  holding: string | null;
}

export interface MechState { active: boolean; value: number }

export interface WorldState {
  tick: number;
  player: PlayerState;
  bodies: Record<string, BodyState>;
  signs: SignState[];
  nextSign: number;
  mechs: Record<string, MechState>;
  frozen: boolean;
  solvedAt: number | null;
  exited: string | null;
}

// ---------------------------------------------------------------- player intents

export type Command =
  /** For an =, the first write leaves b null and a second `write` with the same kind completes it. */
  | { t: 'write'; kind: SignKind; target: Target; ink: number }
  | { t: 'erase'; sign: number }
  /** which: 0 moves target a, 1 moves target b. */
  | { t: 'move'; sign: number; which: 0 | 1; target: Target }
  /** Pick up, put down or use: whatever `contextAction` says. */
  | { t: 'context' }
  | { t: 'freeze'; on: boolean };

export interface Intent {
  /** Right and forward, length at most 1, relative to where the player looks. */
  move: [number, number];
  /** Turn right and look up in radians, as seen on screen. */
  look: [number, number];
  commands: Command[];
}

// ---------------------------------------------------------------- simulation events

export type Refusal = 'no-chalk' | 'same-sign' | 'mixed-pair' | 'same-target' | 'no-room' | 'too-big' | 'not-yours' | 'too-heavy' | 'pair-limit';

export type SimEvent =
  | { t: 'wrote'; sign: number; kind: SignKind; complete: boolean }
  | { t: 'erased'; sign: number; kind: SignKind }
  | { t: 'moved'; sign: number }
  | { t: 'refused'; why: Refusal; id?: string }
  | { t: 'landed'; who: string; speed: number; at: V3 }
  | { t: 'pushing'; id: string; moved: boolean }
  | { t: 'picked'; id: string }
  | { t: 'dropped'; id: string }
  /** who is 'player' or a body id. The renderer rolls the view from the old frame to the new one. */
  | { t: 'passed'; who: string; sign: number; from: 0 | 1; scale: number; flipped: boolean }
  /** The player and the end of the corridor went back by whole bays. Nobody may see this. */
  | { t: 'jumped'; by: V3; body: string }
  | { t: 'flipped'; grav: 1 | -1 }
  | { t: 'mech'; id: string; active: boolean }
  | { t: 'broke'; id: string; speed: number }
  | { t: 'solved' }
  | { t: 'exit'; id: string; to: string };

export type ContextAction = { do: 'pick' | 'drop' | 'use'; id: string } | null;

export type Pick =
  /** Something that takes chalk. `sign` is set when the tap is on a sign already there. */
  | { kind: 'target'; target: Target; at: V3; normal: V3; up: V3; dist: number; sign: number | null; which: 0 | 1; through: number }
  | { kind: 'board' | 'cat' | 'blocked'; at: V3; dist: number }
  | { kind: 'note'; note: string; at: V3; dist: number }
  | null;
