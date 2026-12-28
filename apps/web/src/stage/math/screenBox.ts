import type { Vec3 } from '@pocketknives/core';
import { fieldOfView, type CameraPose } from './cameraPose.js';

export type ScreenBox = { readonly left: number; readonly top: number; readonly width: number; readonly height: number };

/** Where a point is on a screen of this size, in pixels from its top left, seen from `camera` — the camera rig's own projection. */
export const onScreen = ({ eye, focus }: CameraPose, point: Vec3, width: number, height: number): readonly [number, number] => {
  const unit = ([x, y, z]: Vec3): Vec3 => {
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
  };
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const forward = unit([focus[0] - eye[0], focus[1] - eye[1], focus[2] - eye[2]]);
  const right = unit(cross(forward, [0, 0, 1]));
  const up = cross(right, forward);
  const to: Vec3 = [point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]];
  const view = fieldOfView(width / Math.max(1, height));
  const scale = (view.held === 'vertical' ? height : width) / 2 / Math.tan(view.radians / 2);
  const depth = Math.max(1e-6, dot(to, forward));
  return [width / 2 + (dot(to, right) / depth) * scale, height / 2 - (dot(to, up) / depth) * scale];
};

/** The upright box on screen round everything between two opposite corners. */
export const boxOnScreen = (camera: CameraPose, low: Vec3, high: Vec3, width: number, height: number): ScreenBox => {
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i): Vec3 => [i & 1 ? high[0] : low[0], i & 2 ? high[1] : low[1], i & 4 ? high[2] : low[2]]);
  const points = corners.map((corner) => onScreen(camera, corner, width, height));
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
};
