import type { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { fieldOfView, type CameraPose } from '../math/cameraPose.js';
import { toWorld } from '../math/coords.js';
import { STILL, type ShakeAngles } from '../math/shake.js';

export type CameraRig = {
  /**
   * Eases towards `pose` over `seconds` at `rate` — or locks straight on when
   * `lockOn` says so for the remaining distance — then turns it by `shake`
   * for this frame only. The first call places it outright. A new `shot` — the
   * camera cutting to another view or player — swings what it looks at across
   * rather than jumping; within a shot the look is always exact.
   */
  readonly follow: (
    pose: CameraPose,
    rate: number,
    seconds: number,
    lockOn: (distance: number) => boolean,
    shake?: ShakeAngles,
    shot?: string,
  ) => void;
  /** Widens or narrows the view, as a share of the designed one — the player's comfort setting. */
  readonly setViewScale: (scale: number) => void;
  readonly dispose: () => void;
};

/** How quickly the look swings across to a new shot, per second. */
const SWING_RATE = 5;

/**
 * The player's eye. Nobody steers it directly; it goes where the moment wants.
 *
 * The first frame places it rather than easing: swooping in from whatever pose
 * the camera was constructed with is a transition nobody asked for, and on a
 * slow first frame it is just a lurch.
 */
export const createCameraRig = (scene: Scene): CameraRig => {
  const camera = new FreeCamera('eye', new Vector3(0, 20, 34), scene);
  // Driven by the director alone; keyboard and mouse must not nudge it.
  camera.inputs.clear();
  // Left alone, Babylon works out which way is up only on frames where the roll
  // changes. After a shake it would keep the up of the last view, and the next
  // one, turned another way, would come out tilted.
  camera.updateUpVectorFromRotation = true;
  camera.minZ = 0.05;
  camera.maxZ = 420;
  scene.activeCamera = camera;

  let placed = false;
  let widen = 1;
  const eye = new Vector3();
  const focus = new Vector3();
  // Where the camera is, eased. A shake turns the camera and never moves it,
  // so it can never drift into this.
  const steady = new Vector3();
  // What the camera is looking at, less what it should be: the last of a swing between shots.
  const swing = new Vector3();
  const looked = new Vector3();
  let lastShot = '';

  return {
    follow: (pose, rate, seconds, lockOn, shake = STILL, shot = '') => {
      // Wide enough to see your own hands and the circle beyond them at once,
      // whichever way up the screen is.
      const view = fieldOfView(scene.getEngine().getAspectRatio(camera), widen);
      camera.fovMode = view.held === 'vertical' ? Camera.FOVMODE_VERTICAL_FIXED : Camera.FOVMODE_HORIZONTAL_FIXED;
      camera.fov = view.radians;

      eye.set(...toWorld(pose.eye));
      focus.set(...toWorld(pose.focus));
      if (placed && !lockOn(Vector3.Distance(steady, eye))) {
        Vector3.LerpToRef(steady, eye, 1 - Math.exp(-seconds * rate), steady);
      } else {
        steady.copyFrom(eye);
        placed = true;
      }
      camera.position.copyFrom(steady);
      if (shot !== lastShot && lastShot !== '') looked.subtractToRef(focus, swing);
      lastShot = shot;
      swing.scaleInPlace(Math.exp(-seconds * SWING_RATE));
      focus.addToRef(swing, looked);
      camera.setTarget(looked);
      // Turned after aiming: the head takes the blow and comes back.
      const [yaw, pitch, roll] = shake;
      camera.rotation.x += pitch;
      camera.rotation.y += yaw;
      camera.rotation.z += roll;
    },
    setViewScale: (scale) => {
      widen = scale;
    },
    dispose: () => camera.dispose(),
  };
};
