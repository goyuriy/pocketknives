import type { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { yardGround } from '../math/yard/ground.js';
import { skyDome } from '../math/yard/sky.js';
import type { PaintedMesh } from '../math/yard/solids.js';
import { createYard } from '../math/yard/yard.js';
import { meshFromData } from './meshFromData.js';
import { paint } from './materials.js';
import { EARTH_TILE, earthTexture } from './textures.js';

/** The grass goes on below the circle's own ground, which is drawn a finger's breadth above it. */
const BELOW = -0.004;

/**
 * The yard round the circle: ground, sky, and everything standing in it.
 * Built once, never moved: six meshes, whatever is in it.
 *
 * Effectful: adds the meshes to the scene.
 */
export const createYardView = (scene: Scene, playfield: TransformNode, shadows: ShadowGenerator): { readonly dispose: () => void } => {
  const yard = createYard();
  const lit = paint(scene, 'yard', '#ffffff');
  const own = paint(scene, 'yard-glow', '#ffffff', { unlit: true });
  // Neither the sky nor the clouds sink into the haze: they are what it fades to.
  const far = paint(scene, 'yard-sky', '#ffffff', { unlit: true });
  far.fogEnabled = false;
  const soil = paint(scene, 'yard-ground', '#ffffff');
  soil.diffuseTexture = earthTexture(scene);

  const stand = (name: string, data: PaintedMesh, material = lit, tile?: number) => {
    const mesh = meshFromData(scene, name, data, material, playfield, tile ? { tile } : {});
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    mesh.doNotSyncBoundingInfo = true;
    return mesh;
  };
  const ground = stand('yard-ground', yardGround(), soil, EARTH_TILE);
  ground.unfreezeWorldMatrix();
  ground.position.z = BELOW;
  ground.receiveShadows = true;
  const near = stand('yard-near', yard.near);
  near.receiveShadows = true;
  shadows.addShadowCaster(near);
  const grass = stand('yard-grass', yard.grass);
  grass.receiveShadows = true;
  const meshes = [ground, near, grass, stand('yard-far', yard.far), stand('yard-lights', yard.glowing, own), stand('yard-clouds', yard.clouds, far), stand('yard-sky', skyDome(), far)];

  return {
    dispose: () => {
      shadows.removeShadowCaster(near);
      meshes.forEach((mesh) => mesh.dispose());
      [lit, own, far, soil].forEach((material) => material.dispose());
    },
  };
};
