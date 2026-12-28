import type { Scene } from '@babylonjs/core/scene';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { seededRandom } from '@pocketknives/core';

/**
 * The grain of things, painted on a canvas once and tiled. Near-white, so the
 * colour is whatever it is laid over: one earth does for every player's ground.
 */
const TILE = 512;
/** Metres one tile covers. */
export const EARTH_TILE = 3.4;

type Painter = (pen: CanvasRenderingContext2D, random: () => number) => void;

/** Draws a mark nine times over, so what runs off one edge of the tile comes back in at the other. */
const wrapped = (pen: CanvasRenderingContext2D, x: number, y: number, reach: number, mark: (x: number, y: number) => void): void => {
  for (const dx of [-TILE, 0, TILE])
    for (const dy of [-TILE, 0, TILE])
      if (x + dx > -reach && x + dx < TILE + reach && y + dy > -reach && y + dy < TILE + reach) mark(x + dx, y + dy);
};

const earth: Painter = (pen, random) => {
  pen.fillStyle = '#e9e4dd';
  pen.fillRect(0, 0, TILE, TILE);
  // Broad damp and dusty patches.
  for (let i = 0; i < 46; i++) {
    const radius = 30 + random() * 80;
    const dark = random() < 0.5;
    wrapped(pen, random() * TILE, random() * TILE, radius, (x, y) => {
      const patch = pen.createRadialGradient(x, y, 0, x, y, radius);
      patch.addColorStop(0, dark ? 'rgba(120,96,74,0.06)' : 'rgba(255,252,244,0.12)');
      patch.addColorStop(1, 'rgba(200,180,160,0)');
      pen.fillStyle = patch;
      pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    });
  }
  // Grit, then the odd pebble with its own small shadow.
  for (let i = 0; i < 5200; i++) {
    pen.fillStyle = random() < 0.55 ? `rgba(84,62,44,${0.08 + random() * 0.16})` : `rgba(255,250,238,${0.12 + random() * 0.25})`;
    const size = 0.6 + random() * 1.7;
    pen.fillRect(random() * TILE, random() * TILE, size, size);
  }
  for (let i = 0; i < 60; i++) {
    const size = 1.6 + random() * 3.2;
    const flat = 0.6 + random() * 0.3;
    const turn = random() * 3;
    wrapped(pen, random() * TILE, random() * TILE, 10, (x, y) => {
      pen.fillStyle = 'rgba(70,50,36,0.32)';
      pen.beginPath();
      pen.ellipse(x + 1.4, y + 1.6, size, size * flat, turn, 0, 7);
      pen.fill();
      pen.fillStyle = 'rgba(248,240,226,0.75)';
      pen.beginPath();
      pen.ellipse(x, y, size, size * flat, turn, 0, 7);
      pen.fill();
    });
  }
  // Scuffs, where somebody turned on a heel.
  for (let i = 0; i < 16; i++) {
    const [turn, length] = [random() * 6, 14 + random() * 34];
    pen.strokeStyle = `rgba(96,72,52,${0.05 + random() * 0.08})`;
    pen.lineWidth = 2 + random() * 4;
    wrapped(pen, random() * TILE, random() * TILE, 60, (x, y) => {
      pen.beginPath();
      pen.arc(x, y, length, turn, turn + 0.7);
      pen.stroke();
    });
  }
};

/** Chalk on dirt: solid where it was pressed, gone where the ground was rough. Only its alpha is used. */
const chalk: Painter = (pen, random) => {
  pen.fillStyle = 'rgba(255,255,255,0.93)';
  pen.fillRect(0, 0, TILE, TILE);
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600; i++) {
    pen.fillStyle = `rgba(0,0,0,${0.2 + random() * 0.65})`;
    pen.beginPath();
    pen.ellipse(random() * TILE, random() * TILE, 1 + random() * 4.5, 1 + random() * 3, random() * 3, 0, 7);
    pen.fill();
  }
  pen.globalCompositeOperation = 'source-over';
};
/** Metres one tile of chalk covers. */
export const CHALK_TILE = 1.6;

/** A texture painted once per scene and shared by everything that asks for it. */
const paintedOnce = (name: string, painter: Painter, seed: number, alpha: boolean) => {
  const painted = new WeakMap<Scene, DynamicTexture>();
  return (scene: Scene): DynamicTexture => {
    const known = painted.get(scene);
    if (known) return known;
    const texture = new DynamicTexture(name, { width: TILE, height: TILE }, scene, true);
    painter(texture.getContext() as unknown as CanvasRenderingContext2D, seededRandom(seed));
    // A canvas texture is clamped at its edges unless told to tile.
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.hasAlpha = alpha;
    texture.update();
    texture.anisotropicFilteringLevel = 8;
    painted.set(scene, texture);
    return texture;
  };
};

/** Trodden earth, tiling. Effectful: paints a canvas the first time. */
export const earthTexture = paintedOnce('earth', earth, 19, false);
/** Chalk, tiling. Effectful: paints a canvas the first time. */
export const chalkTexture = paintedOnce('chalk', chalk, 7, true);
