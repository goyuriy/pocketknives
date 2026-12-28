import type { KnifeSpec, PlayerId, Vec3 } from '@pocketknives/core';
import type { ImpactSound } from '../audio/impactSound.js';
import { colorOf } from '../ui/theme.js';
import type { Stage } from './engine/createStage.js';
import { bodyPose, gripOffset, READY_SWING, releasePointFor, STANDING } from './math/bodyPose.js';
import { bladeDirection } from './math/coords.js';
import { knifeWeight } from './math/impactFeel.js';
import { lobbyStance, lobbyCamera, lobbyKnifeAt, lobbyThrow, SIGN_SPOTS, signKick } from './math/lobbyScene.js';
import { lookOf } from './math/looks.js';
import { easeToward } from './math/armMotion.js';
import { createYardSystem } from './systems/yardSystem.js';
import { createCameraRig } from './views/cameraRig.js';
import { createCharacterView } from './views/characterView.js';
import { createKnifeModel, place, type KnifeModel } from './views/knifeModel.js';
import { createSignsView, type SignText } from './views/signsView.js';

/** What the lobby's stage needs to know, read every frame. */
export type LobbySnapshot = {
  readonly playerId: PlayerId;
  readonly knife: KnifeSpec;
  readonly hands: 1 | 2;
  /** The board being pointed at, if any. */
  readonly pointedAt: number | null;
  /** The board that has been chosen, and when (`performance.now`). */
  readonly thrown: { readonly at: number; readonly sign: number } | null;
};

/** The hand's height at the release, and the angle the blade leaves it at: the game's own, as thrown at a wall. */
const RELEASE_HEIGHT = 1.5;
const RELEASE_ANGLE = Math.PI / 2;

/**
 * The lobby, once a frame: the player's character by the boards with their
 * knife in hand, throwing it at the one they choose.
 *
 * Effectful: owns the lobby's views and registers itself on the render loop.
 */
export const createLobbyDirector = (
  stage: Stage,
  { read, signs, sound }: { readonly read: () => LobbySnapshot; readonly signs: readonly SignText[]; readonly sound: ImpactSound },
): { readonly dispose: () => void } => {
  const { scene, playfield, shadows, engine } = stage;
  const yard = createYardSystem(stage);
  const boards = createSignsView(scene, playfield, shadows, signs);
  const character = createCharacterView(scene, shadows);
  const camera = createCameraRig(scene);
  let held: { readonly spec: KnifeSpec; readonly model: KnifeModel } | null = null;
  const knifeFor = (spec: KnifeSpec): KnifeModel => {
    if (held?.spec === spec) return held.model;
    held?.model.dispose();
    const model = createKnifeModel(scene, 'lobby-knife', spec, shadows);
    model.root.parent = playfield;
    held = { spec, model };
    return model;
  };
  const lit = signs.map(() => 0);
  let sounded: number | null = null;
  let letGoAt: Vec3 | null = null;

  const observer = scene.onBeforeRenderObservable.add(() => {
    const now = performance.now();
    const seconds = Math.min(0.1, engine.getDeltaTime() / 1000);
    const { playerId, knife, hands, pointedAt, thrown } = read();
    const throwing = thrown ? lobbyThrow((now - thrown.at) / 1000) : null;
    const target = thrown?.sign ?? pointedAt;

    signs.forEach((_, i) => {
      lit[i] = easeToward(lit[i]!, i === target ? 1 : 0, 14, seconds);
      boards.pose(i, thrown?.sign === i && throwing ? signKick(throwing.sinceHit) : 0, lit[i]!);
    });

    const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
    const { feet, facing } = lobbyStance(aspect);
    const pose = bodyPose(
      {
        release: [...releasePointFor(feet, facing), RELEASE_HEIGHT],
        heading: facing,
        releaseBladeAngle: RELEASE_ANGLE,
        loft: 0.1,
        raised: 0,
        spec: knife,
        hands,
        stride: STANDING,
        ...(throwing ? { throwFrom: -0.95 } : {}),
      },
      throwing?.swing ?? READY_SWING,
    );
    const inHand = character.show({
      feet, heading: facing, speed: 0, backwards: false, pose, hands,
      color: colorOf(playerId), look: lookOf(playerId), visible: true, firstPerson: false,
    });
    const model = knifeFor(knife);
    model.root.setEnabled(inHand !== null);
    if (inHand) {
      const along = bladeDirection(facing, pose.bladeAngle);
      const toGrip = gripOffset(knife);
      const inFist: Vec3 = [inHand[0] - along[0] * toGrip, inHand[1] - along[1] * toGrip, inHand[2] - along[2] * toGrip];
      if (!throwing || throwing.flown === 0) {
        letGoAt = inFist;
        place(model.root, { position: inFist, heading: facing, bladeAngle: pose.bladeAngle });
      } else {
        const tip = (1 - knife.balance) * (knife.bladeLength + knife.handleLength);
        place(model.root, lobbyKnifeAt(letGoAt ?? inFist, SIGN_SPOTS[thrown!.sign]!, throwing.flown, tip * 0.72));
      }
    }
    if (throwing && throwing.sinceHit >= 0 && sounded !== thrown!.at) {
      sounded = thrown!.at;
      sound.play({ kind: 'stick', weight: knifeWeight(knife.mass), pace: 0.6, strength: 0.6, clean: 1 });
    }

    camera.follow(lobbyCamera(aspect, now / 1000), 1, seconds, () => true);
  });

  return {
    dispose: () => {
      scene.onBeforeRenderObservable.remove(observer);
      held?.model.dispose();
      character.dispose();
      boards.dispose();
      yard.dispose();
      camera.dispose();
    },
  };
};
