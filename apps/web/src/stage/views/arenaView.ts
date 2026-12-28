import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { FieldOutline, PlayerId, Vec2 } from '@pocketknives/core';
import { colorOf } from '../../ui/theme.js';
import { flatPolygon, merge, ribbon, sod, type MeshData } from '../math/meshData.js';
import { mixHex } from '../math/color.js';
import type { Claim, LiftedClaim } from '../math/claimLift.js';
import type { LinePiece } from '../math/reachLine.js';
import { meshFromData } from './meshFromData.js';
import { paint, repaint } from './materials.js';
import { CHALK_TILE, chalkTexture, EARTH_TILE, earthTexture } from './textures.js';

const EARTH = '#a07a55';
const CHALK = '#fbf3e2';
/** How much earth shows through a player's colour — nearly all of it once they are out. */
const EARTH_SHOWING = { alive: 0.2, out: 0.82 };
/** How much of the holder's colour is in the chalk round their ground. */
const CHALK_TINT = 0.22;

/** Heights are in game units and tiny — this is chalk on dirt, not terrain. */
const TERRITORY = 0.012;
const REACH = 0.02;
const RIM = 0.024;
const BORDER = 0.03;
const CUT = 0.045;
const [BORDER_WIDTH, RIM_WIDTH, REACH_WIDTH, CUT_WIDTH] = [0.1, 0.16, 0.09, 0.13];
/** How thick a piece of ground is when it comes up. */
const SOD_DEPTH = 0.22;

/** The colour of ground `playerId` holds. */
const groundColor = (playerId: PlayerId, alive: boolean): string =>
  mixHex(colorOf(playerId), EARTH, alive ? EARTH_SHOWING.alive : EARTH_SHOWING.out);

export type ArenaView = {
  /** The chalk circle itself, `radius` metres. Cheap to call every frame: it only redraws for a new size. */
  readonly showRim: (radius: number) => void;
  /** Redraws who holds what. Cheap to call every frame: it only rebuilds when `fields` is a new value. */
  readonly showFields: (fields: readonly FieldOutline[], alive: readonly PlayerId[]) => void;
  /** The line the blade laid down, grown to `progress` (0–1) from its middle. Null hides it. */
  readonly showCut: (cut: readonly [Vec2, Vec2] | null, progress: number) => void;
  /** Ground on its way from one player to another, up out of the circle. Null once it is back in. */
  readonly showClaim: (claim: Claim | null, lifted: LiftedClaim | null) => void;
  /**
   * Chalks the edge of how far the thrower can reach from their ground — a
   * line round their border, in their colour. Cheap to call every frame: it
   * only rebuilds when `line` is a new value. Null hides it.
   */
  readonly showReach: (line: readonly LinePiece[] | null, color: string) => void;
  readonly dispose: () => void;
};

/** A mesh swapped for another, or for nothing, whenever what it shows changes. */
const slot = () => {
  let shown: Mesh | null = null;
  const show = (next: Mesh | null) => {
    shown?.material?.dispose();
    shown?.dispose();
    shown = next;
  };
  return { show, clear: () => show(null) };
};

/**
 * The circle, and the ground each player holds within it.
 *
 * A field is drawn as one mesh however many pieces it is made of — a field is
 * what the player sees, and drawing its parts separately would show seams across
 * ground that is in fact whole. Borders are drawn only where they are real
 * frontiers, so the opening wedge lines vanish once one player holds both sides.
 */
export const createArenaView = (scene: Scene, playfield: TransformNode): ArenaView => {
  const soil = (name: string, hex: string): StandardMaterial => {
    const material = paint(scene, name, hex);
    material.diffuseTexture = earthTexture(scene);
    return material;
  };
  const chalkOf = (name: string, hex: string): StandardMaterial => {
    const material = paint(scene, name, hex);
    material.opacityTexture = chalkTexture(scene);
    return material;
  };
  // Kept for as long as the circle is: a material thrown away takes its
  // compiled shader with it, and ground that changes hands would vanish for
  // the frames it takes to compile the same one again.
  const kept = new Map<string, StandardMaterial>();
  const keep = (key: string, make: () => StandardMaterial): StandardMaterial => {
    const material = kept.get(key) ?? make();
    kept.set(key, material);
    return material;
  };
  const chalk = (name: string, material: StandardMaterial, data: MeshData): Mesh => {
    const mesh = meshFromData(scene, name, data, material, playfield, { tile: CHALK_TILE });
    mesh.receiveShadows = true;
    return mesh;
  };

  const around = 120;
  let rim: { readonly radius: number; readonly mesh: Mesh } | null = null;
  const showRim = (radius: number) => {
    if (rim?.radius === radius) return;
    rim?.mesh.dispose();
    const at = (i: number): Vec2 => [Math.cos((i / around) * Math.PI * 2) * radius, Math.sin((i / around) * Math.PI * 2) * radius];
    const line = merge(Array.from({ length: around }, (_, i) => ribbon(at(i), at(i + 1), RIM_WIDTH, RIM)));
    rim = { radius, mesh: chalk('rim', keep('rim', () => chalkOf('rim', CHALK)), line) };
  };

  let shownFields: readonly FieldOutline[] | null = null;
  let shownAlive: readonly PlayerId[] | null = null;
  let fieldMeshes: Mesh[] = [];
  let shownCut: string | null = null;
  let shownReach: readonly LinePiece[] | null = null;
  const [cutLine, reachLine] = [slot(), slot()];
  let lifted: { readonly claim: Claim; readonly node: TransformNode; readonly top: StandardMaterial; readonly meshes: readonly Mesh[] } | null = null;

  const clearFields = () => {
    fieldMeshes.forEach((mesh) => mesh.dispose());
    fieldMeshes = [];
  };

  const showFields = (fields: readonly FieldOutline[], alive: readonly PlayerId[]) => {
    if (fields === shownFields && alive === shownAlive) return;
    shownFields = fields;
    shownAlive = alive;
    clearFields();

    fields.forEach((field, index) => {
      const standing = alive.includes(field.ownerId);
      const ground = meshFromData(
        scene,
        `field-${index}`,
        merge(field.rings.map((ring) => flatPolygon(ring, TERRITORY))),
        keep(`ground-${field.ownerId}-${standing}`, () => soil(`ground-${field.ownerId}`, groundColor(field.ownerId, standing))),
        playfield,
        { tile: EARTH_TILE },
      );
      ground.receiveShadows = true;
      const border = merge(field.segments.map(([a, b]) => ribbon(a, b, BORDER_WIDTH, BORDER)));
      fieldMeshes.push(ground, chalk(`border-${index}`, keep(`chalk-${field.ownerId}`, () => chalkOf(`chalk-${field.ownerId}`, mixHex(CHALK, colorOf(field.ownerId), CHALK_TINT))), border));
    });
  };

  const showCut = (cut: readonly [Vec2, Vec2] | null, progress: number) => {
    const key = cut ? `${cut.flat().join(',')}@${progress.toFixed(3)}` : null;
    if (key === shownCut) return;
    shownCut = key;
    if (!cut || progress <= 0) return cutLine.clear();

    // Grows outward from the middle, the way a crack runs from where it started.
    const [from, to] = cut;
    const middle: Vec2 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const reach = (end: Vec2): Vec2 => [
      middle[0] + (end[0] - middle[0]) * progress,
      middle[1] + (end[1] - middle[1]) * progress,
    ];
    cutLine.show(
      meshFromData(scene, 'cut', ribbon(reach(from), reach(to), CUT_WIDTH, CUT), paint(scene, 'cut', '#fffaf0', { unlit: true }), playfield),
    );
  };

  const dropClaim = () => {
    lifted?.meshes.forEach((mesh) => {
      mesh.material?.dispose();
      mesh.dispose();
    });
    lifted?.node.dispose();
    lifted = null;
  };

  const showClaim = (claim: Claim | null, at: LiftedClaim | null) => {
    if (!claim || !at) return dropClaim();
    if (lifted?.claim !== claim) {
      dropClaim();
      const node = new TransformNode('claim', scene);
      node.parent = playfield;
      const blocks = claim.rings.map((ring) => sod(ring, TERRITORY, SOD_DEPTH));
      const top = soil('claim-top', colorOf(claim.from));
      const meshes = [
        meshFromData(scene, 'claim-top', merge(blocks.map((block) => block.top)), top, node, { tile: EARTH_TILE }),
        meshFromData(scene, 'claim-sides', merge(blocks.map((block) => block.sides)), paint(scene, 'claim-sides', '#6f4f36'), node),
      ];
      lifted = { claim, node, top, meshes };
    }
    lifted.node.position.z = at.height;
    repaint(lifted.top, mixHex(groundColor(claim.from, true), mixHex(colorOf(claim.to), '#ffffff', 0.12), at.turned));
  };

  const showReach = (line: readonly LinePiece[] | null, color: string) => {
    if (line === shownReach) return;
    shownReach = line;
    if (!line || line.length === 0) return reachLine.clear();
    reachLine.show(chalk('reach', chalkOf('reach', mixHex(color, CHALK, 0.5)), merge(line.map(([from, to]) => ribbon(from, to, REACH_WIDTH, REACH)))));
  };

  return {
    showRim,
    showFields,
    showCut,
    showClaim,
    showReach,
    dispose: () => {
      clearFields();
      dropClaim();
      cutLine.clear();
      reachLine.clear();
      kept.forEach((material) => material.dispose());
      rim?.mesh.dispose();
    },
  };
};
