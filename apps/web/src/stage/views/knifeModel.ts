import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type { KnifeSpec } from '@pocketknives/core';
import {
  axisAngle,
  bladeQuaternion,
  compose,
  leanedBladeQuaternion,
  PLAYFIELD_TILT,
  toWorld,
} from '../math/coords.js';
import { knifeShape, type Finish } from '../math/knifeShape.js';
import type { Placement } from '../math/knifePlacement.js';
import { meshFromData } from './meshFromData.js';
import { metal, paint, repaint } from './materials.js';

/** Each finish as it is, and as it looks on a knife that does not count. `polish` is for metal; the rest is paint. */
const FINISHES: Readonly<Record<Finish, { bright: string; dull: string; polish?: number; shine?: number }>> = {
  steel: { bright: '#dfe3e8', dull: '#8a8d92', polish: 0.72 },
  edge: { bright: '#ffffff', dull: '#a0a2a6', polish: 0.95 },
  brass: { bright: '#d9a75a', dull: '#7a6a4e', polish: 0.6 },
  wood: { bright: '#8a5632', dull: '#54412f', shine: 0.16 },
  dark: { bright: '#2a2320', dull: '#2b2826', shine: 0.12 },
  cord: { bright: '#3d4a45', dull: '#383b39', shine: 0.03 },
};

export type KnifeModel = {
  readonly root: TransformNode;
  /** Greys it out — a knife that failed to stick. */
  readonly setDimmed: (dimmed: boolean) => void;
  readonly dispose: () => void;
};

/**
 * A knife, built from its spec around its balance point, nose along local `+x`.
 *
 * Crisp facets on the blade rather than anything rounder: the whole throw is
 * read by watching the knife turn, and a flat of steel flashes as it comes round.
 */
export const createKnifeModel = (
  scene: Scene,
  name: string,
  spec: KnifeSpec,
  shadows: ShadowGenerator,
): KnifeModel => {
  const root = new TransformNode(name, scene);
  root.rotationQuaternion = Quaternion.Identity();

  const parts = knifeShape(spec).map(({ name: part, finish, mesh: data }) => {
    const { bright, dull, polish, shine } = FINISHES[finish];
    const label = `${name}-${part}`;
    const material = polish === undefined ? paint(scene, label, bright, { shine: shine ?? 0 }) : metal(scene, label, bright, polish);
    const mesh = meshFromData(scene, label, data, material, root);
    shadows.addShadowCaster(mesh);
    return { mesh, material, colors: { bright, dull } };
  });

  let dimmedNow = false;
  return {
    root,
    setDimmed: (dimmed) => {
      if (dimmed === dimmedNow) return;
      dimmedNow = dimmed;
      parts.forEach(({ material, colors }) => repaint(material, dimmed ? colors.dull : colors.bright));
    },
    dispose: () => {
      parts.forEach(({ mesh, material }) => {
        shadows.removeShadowCaster(mesh);
        material.dispose();
      });
      root.dispose();
    },
  };
};

/** Puts a node where a placement says, pointing the way it says. */
export const place = (node: TransformNode, { position, heading, bladeAngle, lean = 0 }: Placement): void => {
  node.position.set(...position);
  const [x, y, z, w] = lean === 0 ? bladeQuaternion(heading, bladeAngle) : leanedBladeQuaternion(heading, bladeAngle, lean);
  (node.rotationQuaternion ??= Quaternion.Identity()).set(x, y, z, w);
};

const STAND_UP = axisAngle([1, 0, 0], PLAYFIELD_TILT);

/**
 * The same, for a node that is not under the playfield: placed straight in the
 * world, with the playfield's tilt applied by hand. Physics bodies live here —
 * a body under a rotated parent is one more thing to get wrong.
 */
export const placeInWorld = (node: TransformNode, { position, heading, bladeAngle, lean = 0 }: Placement): void => {
  node.position.set(...toWorld(position));
  const turned = lean === 0 ? bladeQuaternion(heading, bladeAngle) : leanedBladeQuaternion(heading, bladeAngle, lean);
  const [x, y, z, w] = compose(STAND_UP, turned);
  (node.rotationQuaternion ??= Quaternion.Identity()).set(x, y, z, w);
};
