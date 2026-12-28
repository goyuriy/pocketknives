import type {
  Board,
  FieldOutline,
  KnifeSpec,
  PlayerId,
  Presence,
  Stance,
  Stand,
  ThrowConfig,
} from '@pocketknives/core';
import type { Attempt } from '../playback/attempts.js';
import type { Playing } from '../playback/throwPlayback.js';
import type { Comfort } from '../state/useComfort.js';
import type { CameraView } from './math/cameraPose.js';

/**
 * Everything the stage needs to know about the game, and nothing else.
 *
 * The seam between the React side, which owns the state, and the engine side,
 * which draws it. The stage reads one of these every frame and never reaches
 * back into React — so the game state can change shape without the scene
 * noticing, and the scene can be rebuilt on another engine without the game
 * noticing either.
 */
export type StageSnapshot = {
  /** How much the view may move, for the player's comfort. */
  readonly comfort: Comfort;
  readonly board: Board;
  readonly fields: readonly FieldOutline[];
  /** Everyone in the match, out of it or not, in the order they throw. */
  readonly players: readonly PlayerId[];
  readonly alive: readonly PlayerId[];
  /**
   * The throw being played back, if any. The stage works out from this and the
   * clock, every frame, where in the playback it is.
   */
  readonly playing: Playing | null;
  readonly lastAttempt: Attempt | null;
  /** True while the finger is down and the hand is moving. */
  readonly swinging: boolean;
  /** Whose turn it is — whose ground the thrower may walk. */
  readonly playerId: PlayerId;
  /** Whether that player plays at this screen. Someone else's thrower is not this screen's to walk or turn. */
  readonly yourTurn: boolean;
  /** The match is over and this is its winner: seen from the front, having their moment. */
  readonly celebrating: boolean;
  /** How far past their own ground the thrower can reach to draw a line. */
  readonly reach: number;
  /** Whether that reach is chalked on the ground. */
  readonly showReach: boolean;
  /** Where the camera is: the thrower's eyes, or a debug view. */
  readonly cameraView: CameraView;
  /** Every knife thrown this match that is still lying out, oldest first. */
  readonly thrown: readonly Attempt[];
  readonly config: ThrowConfig;
  readonly knife: KnifeSpec;
  readonly hands: 1 | 2;
  readonly playerColor: string;
  readonly arenaRadius: number;
  /** Where this match has players stand. */
  readonly stand: Stand;
};

/**
 * A value the controls change between frames and the stage reads every frame
 * — where the thrower stands, say. The shape of a React ref, so the controls
 * can hand one straight over, without the engine side knowing React.
 */
export type Live<T> = { current: T };

/** Where each player was last seen standing, remembered between turns by the systems that walk them. */
export type Places = Map<PlayerId, Stance>;

/** Where a player on another screen — or a bot — says they are; null when nothing has been heard. */
export type Whereabouts = (playerId: PlayerId) => Presence | null;

/**
 * The player's hand as the pointer has it right now — read every frame, and
 * changed far more often than React renders, so it travels by ref instead.
 */
export type HandInput = {
  /** Where the hand points, radians from straight ahead, positive right. */
  readonly aim: number;
  /** How steeply it is set to throw, radians above level. */
  readonly pitch: number;
  /** How far the arm is drawn, as a fraction of a full draw; null when not gripping. */
  readonly draw: number | null;
  /**
   * How hard the hand is pulling the body round, -1 to 1, positive right: a
   * free cursor held out at the edge of the screen. Absent is zero.
   */
  readonly turn?: number;
  /**
   * Where the eyes look, radians above level, when the player has a free look
   * (the captured mouse, the gamepad) — see `look.ts`. `pitch` is then the
   * throw's share of it. Absent when the view simply follows the throw.
   */
  readonly look?: number;
  /**
   * Whether aiming turns the view too: yes for a captured mouse, a finger and
   * a gamepad, which turn the thrower as they aim; no for a free cursor, which
   * only points the hand within a view that stays put. Absent is no.
   */
  readonly viewFollowsAim?: boolean;
};
