import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { seededRandom } from '@pocketknives/core';
import { SIGN, SIGN_SPOTS, signFrame, signPlanks } from '../math/lobbyScene.js';
import { panel, melded } from '../math/yard/solids.js';
import { meshFromData } from './meshFromData.js';
import { paint } from './materials.js';

/** What is painted on a board. */
export type SignText = { readonly title: string; readonly line: string; readonly color: string };

export type SignsView = {
  /** Poses board `index`: how far it is swung, radians, and how much it is picked out, 0 to 1. */
  readonly pose: (index: number, kick: number, lit: number) => void;
  readonly dispose: () => void;
};

const PIXELS = 380;
const DISPLAY_FONT = '"Caveat Brush"';

/** The boards of the lobby, painted with where each one leads. Effectful: adds them to the scene, and repaints once the lettering has loaded. */
export const createSignsView = (scene: Scene, playfield: TransformNode, shadows: ShadowGenerator, signs: readonly SignText[]): SignsView => {
  const wood = paint(scene, 'sign-wood', '#ffffff');
  const frame = meshFromData(scene, 'sign-frame', melded(signFrame()), wood, playfield);
  frame.receiveShadows = true;
  shadows.addShadowCaster(frame);

  const [w, h] = [SIGN.width / 2, SIGN.height / 2];
  const boards = signs.map((sign, index) => {
    const node = new TransformNode(`sign-${index}`, scene);
    node.parent = playfield;
    node.position.set(...SIGN_SPOTS[index]!);
    const planks = meshFromData(scene, `sign-planks-${index}`, melded(signPlanks()), wood, node);
    shadows.addShadowCaster(planks);

    const texture = new DynamicTexture(`sign-${index}`, { width: SIGN.width * PIXELS, height: SIGN.height * PIXELS }, scene, true);
    texture.anisotropicFilteringLevel = 8;
    const letter = () => {
      paintSign(texture.getContext() as unknown as CanvasRenderingContext2D, texture.getSize(), sign, index);
      texture.update();
    };
    letter();
    const face = paint(scene, `sign-face-${index}`, '#ffffff');
    face.diffuseTexture = texture;
    const { mesh } = panel([[-w, -0.006, -h], [w, -0.006, -h], [w, -0.006, h], [-w, -0.006, h]], '#ffffff');
    const front = meshFromData(scene, `sign-face-${index}`, mesh, face, node, { uvs: [0, 0, 1, 0, 1, 1, 0, 1] });
    front.receiveShadows = true;
    return { node, planks, face, letter };
  });

  let disposed = false;
  void document.fonts?.load(`100px ${DISPLAY_FONT}`).then(() => {
    if (!disposed) boards.forEach(({ letter }) => letter());
  });

  return {
    pose: (index, kick, lit) => {
      const board = boards[index]!;
      board.node.rotation.x = kick;
      board.node.position.y = SIGN_SPOTS[index]![1] - lit * 0.12;
      board.node.scaling.setAll(1 + lit * 0.035);
      board.face.emissiveColor.set(lit * 0.2, lit * 0.17, lit * 0.12);
    },
    dispose: () => {
      disposed = true;
      shadows.removeShadowCaster(frame);
      frame.dispose(false, true);
      boards.forEach(({ node, planks }) => {
        shadows.removeShadowCaster(planks);
        node.dispose(false, true);
      });
    },
  };
};

const paintSign = (pen: CanvasRenderingContext2D, { width, height }: { width: number; height: number }, { title, line, color }: SignText, seed: number) => {
  const random = seededRandom(seed + 40);
  pen.fillStyle = color;
  pen.fillRect(0, 0, width, height);
  // Three planks, their grain showing through, and the paint worn off at the edges.
  for (let i = 0; i < 90; i++) {
    pen.fillStyle = random() < 0.5 ? 'rgba(40,24,14,0.07)' : 'rgba(255,246,226,0.07)';
    pen.fillRect(random() * width - 80, random() * height, 80 + random() * 380, 1 + random() * 3);
  }
  pen.fillStyle = 'rgba(30,18,10,0.4)';
  [1 / 3, 2 / 3].forEach((at) => pen.fillRect(0, height * at - 2, width, 4));
  for (let i = 0; i < 130; i++) {
    const side = random() < 0.5;
    const [x, y] = side ? [random() < 0.5 ? random() * 16 : width - random() * 16, random() * height] : [random() * width, random() < 0.5 ? random() * 12 : height - random() * 12];
    pen.fillStyle = 'rgba(122,92,64,0.8)';
    pen.fillRect(x - 6, y - 2, 6 + random() * 22, 2 + random() * 5);
  }
  pen.fillStyle = 'rgba(60,44,32,0.85)';
  [[30, 30], [width - 30, 30], [30, height - 30], [width - 30, height - 30]].forEach(([x, y]) => {
    pen.beginPath();
    pen.arc(x!, y!, 6, 0, 7);
    pen.fill();
  });

  const lettered = (text: string, y: number, size: number, ink: string) => {
    pen.font = `${size}px ${DISPLAY_FONT}, cursive`;
    pen.fillStyle = 'rgba(30,18,10,0.35)';
    pen.fillText(text, width * 0.075 + 3, y + 4);
    pen.fillStyle = ink;
    pen.fillText(text, width * 0.075, y);
  };
  pen.textBaseline = 'alphabetic';
  lettered(title, height * 0.54, height * 0.4, '#fff8e8');
  lettered(line, height * 0.82, height * 0.185, 'rgba(255,246,226,0.92)');
};
