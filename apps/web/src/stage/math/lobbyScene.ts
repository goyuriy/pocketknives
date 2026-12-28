import type { Stance, Vec3 } from '@pocketknives/core';
import { bar, box, type Solid } from './yard/solids.js';
import type { CameraPose } from './cameraPose.js';
import type { Placement } from './knifePlacement.js';
import { READY_SWING } from './bodyPose.js';

/**
 * The lobby: a corner of the same yard, with a frame of painted boards to
 * throw at. Each board is somewhere to go; the knife that hits it goes there.
 *
 * Pure: where everything stands, and what a throw at a board looks like at any
 * moment, from the clock.
 */
export const SIGN = { width: 2.3, height: 0.98, thickness: 0.07 } as const;

/** Middles of the boards, on the side facing the player: two by two, high enough to clear the thrower's head. */
export const SIGN_SPOTS: readonly Vec3[] = [
  [-1.24, 6, 3.62],
  [1.24, 6, 3.62],
  [-1.24, 6, 2.5],
  [1.24, 6, 2.5],
];

/** How tall a screen of this shape is, 0 for wide to 1 for a phone held upright. */
const tallness = (aspect: number): number => Math.min(1, Math.max(0, (1.25 - aspect) / 0.6));

/** Where the player stands to throw at the boards: closer in on a tall screen, whose camera is closer too. */
export const lobbyStance = (aspect: number): Stance => {
  const tall = tallness(aspect);
  return { feet: [-1.05 - 0.15 * tall, 2.5 + 1.5 * tall], facing: 1.32 - 0.1 * tall };
};

/** The frame the boards hang on. */
export const signFrame = (): readonly Solid[] => [
  ...[-2.52, 2.52].map((x) => bar([x, 6.12, 0], [x, 6.12, 4.42], 0.075, 0.065, '#6d5a49', 9)),
  ...[1.86, 4.24].map((z) => box([-2.75, 6.08, z], [2.75, 6.16, z + 0.09], '#7c6550')),
  ...[-2.52, 2.52].map((x) => bar([x, 7.3, 0], [x, 6.15, 2.6], 0.05, 0.045, '#6d5a49', 7)),
];

/** The planks behind a board's paint, about its middle. */
export const signPlanks = (): readonly Solid[] => {
  const [w, h] = [SIGN.width / 2, SIGN.height / 2];
  return [
    box([-w, 0, -h], [w, SIGN.thickness, h], '#8a6b4c'),
    ...[-0.8, 0.8].map((x) => box([x - 0.06, SIGN.thickness, -h - 0.05], [x + 0.06, SIGN.thickness + 0.03, h + 0.05], '#5f4a37')),
  ];
};

/** The camera for a screen of this shape, drifting a little so the yard is alive. */
export const lobbyCamera = (aspect: number, seconds: number): CameraPose => {
  const [sway, bob] = [Math.sin(seconds * 0.23) * 0.16, Math.sin(seconds * 0.31) * 0.05];
  // As close as the boards fit across it: a tall screen square on and right up to them, a wide one off to one side.
  const tall = tallness(aspect);
  return {
    eye: [0.55 * (1 - tall) + sway, -0.55 + 1.75 * tall, 1.75 + bob],
    focus: [0.1 * (1 - tall), 6, 2.42 - 0.35 * tall],
  };
};

/** The parts of a throw at a board, seconds from the choice being made. */
const DRAWN = 0.26;
const RELEASED = 0.38;
const HIT = 0.72;
/** When the boards have had their moment and the game goes where the knife said. */
export const LOBBY_THROW = 1.25;

export type LobbyThrow = {
  /** The arm, on the swing's own scale: `READY_SWING` at rest, −1 drawn, 0 letting go. */
  readonly swing: number;
  /** How far the knife has flown, 0 in the hand to 1 in the board. */
  readonly flown: number;
  /** Seconds since it hit; negative before. */
  readonly sinceHit: number;
};

const eased = (t: number): number => t * t * (3 - 2 * t);
const share = (t: number, from: number, to: number): number => Math.min(1, Math.max(0, (t - from) / (to - from)));

export const lobbyThrow = (into: number): LobbyThrow => {
  const drawing = READY_SWING + (-0.95 - READY_SWING) * eased(share(into, 0, DRAWN));
  const swing = into < DRAWN ? drawing : into < RELEASED ? -0.95 * (1 - share(into, DRAWN, RELEASED) ** 2) : 0;
  return { swing, flown: share(into, RELEASED, HIT), sinceHit: into - HIT };
};

/** The knife between the hand and the board, `flown` of the way: one whole turn, and in point first. */
export const lobbyKnifeAt = (from: Vec3, sign: Vec3, flown: number, tipAhead: number): Placement => {
  const to: Vec3 = [sign[0] + 0.55, sign[1] - tipAhead, sign[2] - 0.2];
  const heading = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const arc = Math.sin(flown * Math.PI) * 0.35;
  return {
    position: [from[0] + (to[0] - from[0]) * flown, from[1] + (to[1] - from[1]) * flown, from[2] + (to[2] - from[2]) * flown + arc],
    heading,
    bladeAngle: 0.12 + (1 - flown) * (Math.PI * 2 + 1.2),
  };
};

/** How a board swings after it is hit, radians. */
export const signKick = (sinceHit: number): number => (sinceHit < 0 ? 0 : Math.exp(-sinceHit * 5) * Math.sin(sinceHit * 34) * 0.09);
