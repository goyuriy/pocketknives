import type { Stance } from '@pocketknives/core';
import type { WalkInput } from '../input/walk.js';
import type { ImpactSound } from '../audio/impactSound.js';
import type { Stage } from './engine/createStage.js';
import { frameOf, frameSeconds } from './frame.js';
import { hitstopFor } from './math/shake.js';
import { holdWorld, tickWorld, WORLD_START } from './math/worldClock.js';
import type { HandInput, Live, Places, StageSnapshot, Whereabouts } from './snapshot.js';
import { createArenaSystem } from './systems/arenaSystem.js';
import { createBystandersSystem } from './systems/bystandersSystem.js';
import { createCameraSystem } from './systems/cameraSystem.js';
import { createKnivesSystem } from './systems/knivesSystem.js';
import { createThrowerSystem } from './systems/throwerSystem.js';
import { createYardSystem } from './systems/yardSystem.js';
import { createCast } from './views/cast.js';

export type Director = { readonly dispose: () => void };

export type DirectorInputs = {
  /** The latest game state; called once per frame. */
  readonly read: () => StageSnapshot;
  /** Where the pointer has put the hand right now. */
  readonly hand: () => HandInput;
  /** Which way the player is asking to walk right now. */
  readonly walk: () => WalkInput;
  /** How hard the player is asking to turn right now, -1 to 1, positive right. */
  readonly turn: () => number;
  /** Where the thrower stands and faces. The thrower system moves the feet; the controls turn the facing. */
  readonly stance: Live<Stance>;
  /** Where the players on other screens are, and the bots. */
  readonly whereabouts: Whereabouts;
  /** Where impacts are heard. */
  readonly sound: ImpactSound;
};

/**
 * Turns the game's state into what is on screen, once a frame.
 *
 * The game is resolved the instant the hand lets go — flight, stick and cut are
 * pure functions — so nothing here decides anything. Each frame it works out
 * the frame's facts once (`frameOf`: where the playback is, whether the knife
 * has left the hand, where the camera is), then runs the systems in order,
 * each posing the views it owns and handing on what the next needs. That is
 * what lets the scene be a plain function of state and time: drop a frame, or
 * reload mid-throw, and the next frame is simply correct.
 *
 * It keeps the one clock the systems share besides real time: the world's,
 * which stands still for a hitstop when a knife hits (`worldClock.ts`).
 *
 * Effectful: owns the systems and registers itself on the render loop.
 */
export const createDirector = (stage: Stage, { read, hand, walk, turn, stance, whereabouts, sound }: DirectorInputs): Director => {
  const { scene, playfield, shadows, engine } = stage;
  const first = read();

  const places: Places = new Map();
  const cast = createCast(scene, shadows);
  const yard = createYardSystem(stage);
  const arena = createArenaSystem(scene, playfield, first.arenaRadius);
  const knives = createKnivesSystem(scene, playfield, shadows, sound);
  const thrower = createThrowerSystem(stage, first.config.flight.gravity, { hand, walk, turn, stance, whereabouts, places, cast });
  const bystanders = createBystandersSystem(cast, places);
  const camera = createCameraSystem(scene, engine);
  let world = WORLD_START;

  const observer = scene.onBeforeRenderObservable.add(() => {
    const now = performance.now();
    const seconds = engine.getDeltaTime() / 1000;
    const ticked = tickWorld(world, now, frameSeconds(seconds));
    const frame = frameOf(read(), now, seconds, ticked.time);
    arena.update(frame);
    const impact = knives.update(frame);
    // The blow lands: the world holds still for a few frames, then the view shakes.
    world = impact ? holdWorld(ticked.clock, now, hitstopFor(impact.kind, impact.weight)) : ticked.clock;
    const where = thrower.update(frame);
    bystanders.update(frame, { thrower: where });
    camera.update(frame, { thrower: where, impact });
  });

  return {
    dispose: () => {
      scene.onBeforeRenderObservable.remove(observer);
      [yard, arena, knives, thrower, bystanders, camera].forEach((system) => system.dispose());
      cast.dispose();
    },
  };
};
