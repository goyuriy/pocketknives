import type { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';

export type Paint = {
  /** 0 matte, 1 polished steel. */
  readonly shine?: number;
  readonly alpha?: number;
  /** Ignore the lights entirely — for chalk lines and markers that must always read. */
  readonly unlit?: boolean;
};

/**
 * A flat-coloured material in the chunky cartoon look: soft and matte unless
 * asked to shine.
 *
 * Both faces are drawn. The game's own meshes are built from outlines that may
 * wind either way, and a ground piece that vanishes when seen from one side is
 * a far worse bug than the few extra pixels this costs.
 */
export const paint = (scene: Scene, name: string, hex: string, finish: Paint = {}): StandardMaterial => {
  const material = new StandardMaterial(name, scene);
  const color = Color3.FromHexString(hex);
  const shine = finish.shine ?? 0;
  material.backFaceCulling = false;
  material.diffuseColor = color;
  material.specularColor = new Color3(shine, shine, shine);
  material.specularPower = 16 + shine * 80;
  if (finish.alpha !== undefined) material.alpha = finish.alpha;
  if (finish.unlit) {
    material.disableLighting = true;
    material.emissiveColor = color;
  }
  return material;
};

/** Changes a material's colour in place — cheaper than rebuilding it every time a player changes. */
export const repaint = (material: StandardMaterial, hex: string): void => {
  const color = Color3.FromHexString(hex);
  material.diffuseColor = color;
  if (material.disableLighting) material.emissiveColor = color;
};

/** What polished metal shows: the sky over it, a dark line of rooftops, the warm ground under it. Light to dark, top to bottom. */
const SURROUNDINGS: readonly (readonly [number, string])[] = [
  [0, '#fff3df'],
  [0.3, '#f3d9bd'],
  [0.46, '#c9c6cc'],
  [0.5, '#4c4a52'],
  [0.56, '#5d4c43'],
  [0.78, '#a98563'],
  [1, '#5a4535'],
];

const reflections = new WeakMap<Scene, DynamicTexture>();

/** The reflection every blade in a scene shares, painted once. Effectful. */
const reflectionOf = (scene: Scene): DynamicTexture => {
  const known = reflections.get(scene);
  if (known) return known;
  const size = 128;
  const texture = new DynamicTexture('reflection', { width: size, height: size }, scene, true);
  const pen = texture.getContext() as CanvasRenderingContext2D;
  const sky = pen.createLinearGradient(0, 0, size * 0.18, size);
  SURROUNDINGS.forEach(([at, color]) => sky.addColorStop(at, color));
  pen.fillStyle = sky;
  pen.fillRect(0, 0, size, size);
  texture.update();
  texture.coordinatesMode = Texture.SPHERICAL_MODE;
  reflections.set(scene, texture);
  return texture;
};

/** Metal: mostly what it reflects, tinted by `hex`, `polish` 0 (dull) to 1 (a mirror). */
export const metal = (scene: Scene, name: string, hex: string, polish: number): StandardMaterial => {
  const material = paint(scene, name, hex, { shine: polish });
  const color = Color3.FromHexString(hex);
  material.diffuseColor = color.scale(1 - polish * 0.7);
  material.reflectionTexture = reflectionOf(scene);
  material.specularPower = 90;
  return material;
};
