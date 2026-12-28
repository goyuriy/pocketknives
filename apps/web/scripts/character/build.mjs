/**
 * Builds the character the game ships: `pnpm --filter @pocketknives/web character`.
 *
 * Takes the skeleton and the walking clips from `rig.glb`, sculpts a body
 * round the bones (`sculpt.mjs`), and writes `public/characters/yardkid.glb`.
 * Run it after changing the sculpt; the output is committed, so nobody else
 * needs to.
 *
 * Effectful: reads the rig and writes the model.
 */
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { dedup, prune, resample, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { surfaceOf, weightsFor } from './sdf.mjs';
import { parts } from './sculpt.mjs';

const RIG = fileURLToPath(new URL('./rig.glb', import.meta.url));
const OUT = fileURLToPath(new URL('../../public/characters/yardkid.glb', import.meta.url));
/** Sculpted fine, then thinned: flat stretches lose most of their triangles, fingers and faces keep theirs. */
const THINNED = { ratio: 0.3, error: 0.0012 };
const CLIPS = ['idle', 'walk', 'run'];

/** Colours as made; the game repaints `shirt`, `cap`, `skin` and `hair` for each seat. */
const MATERIALS = {
  skin: ['#e8b48f', 0.75],
  shirt: ['#e2564a', 0.9],
  cap: ['#b8433a', 0.9],
  trousers: ['#2c3448', 0.85],
  trim: ['#f4efe4', 0.8],
  shoe: ['#d9d4c8', 0.7],
  hair: ['#4a2f20', 0.85],
  ink: ['#1d1613', 0.35],
};

const io = new NodeIO();
const document = await io.read(RIG);
const root = document.getRoot();
const boneName = (node) => node.getName().replace(/^mixamorig:?/, '');
const skin = root.listSkins()[0];
const bones = skin.listJoints();
const boneAt = new Map(bones.map((bone, i) => [boneName(bone), i]));
const joint = (name) => {
  const bone = bones[boneAt.get(name) ?? -1];
  if (!bone) throw new Error(`the rig has no ${name} bone`);
  return bone.getWorldMatrix().slice(12, 15);
};

// Only the clips the game plays, and in them only what moves: every bone turns, the hips also travel.
for (const clip of root.listAnimations()) {
  if (!CLIPS.includes(clip.getName())) {
    clip.dispose();
    continue;
  }
  for (const channel of clip.listChannels()) {
    const travels = channel.getTargetPath() === 'translation' && boneName(channel.getTargetNode()) === 'Hips';
    if (channel.getTargetPath() !== 'rotation' && !travels) channel.dispose();
  }
}

const holder = root.listNodes().find((node) => node.getMesh());
const parent = holder.getParentNode();
root.listNodes().filter((node) => node.getMesh()).forEach((node) => node.dispose());
root.listMeshes().forEach((mesh) => mesh.dispose());
root.listMaterials().forEach((material) => material.dispose());

const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const materials = Object.fromEntries(
  Object.entries(MATERIALS).map(([name, [hex, rough]]) => [
    name,
    document.createMaterial(name).setBaseColorFactor([...linear(hex), 1]).setMetallicFactor(0).setRoughnessFactor(rough).setDoubleSided(name === 'shirt'),
  ]),
);
const buffer = root.listBuffers()[0];
const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);

let triangles = 0;
for (const { name, material, melt, cell, crease, shapes, trimTo } of parts(joint)) {
  const surface = surfaceOf(shapes, melt, cell);
  if (trimTo) {
    // A sleeve's round end, pressed flat.
    for (let i = 0; i < surface.positions.length; i += 3) {
      const x = surface.positions[i];
      if (Math.abs(x) > trimTo.x) surface.positions[i] = Math.sign(x) * (trimTo.x + (Math.abs(x) - trimTo.x) * 0.12);
    }
  }
  const { joints, weights } = weightsFor(surface.positions, shapes, crease);
  const primitive = document
    .createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', new Float32Array(surface.positions)))
    .setAttribute('NORMAL', accessor('VEC3', new Float32Array(surface.normals)))
    .setAttribute('JOINTS_0', accessor('VEC4', new Uint8Array(joints.flat().map((bone) => boneAt.get(bone)))))
    .setAttribute('WEIGHTS_0', accessor('VEC4', new Float32Array(weights)))
    .setIndices(accessor('SCALAR', new Uint16Array(surface.indices)))
    .setMaterial(materials[material]);
  const node = document.createNode(name).setMesh(document.createMesh(name).addPrimitive(primitive)).setSkin(skin);
  parent ? parent.addChild(node) : root.listScenes()[0].addChild(node);
  triangles += surface.indices.length / 3;
  console.log(name.padEnd(20), String(surface.indices.length / 3).padStart(6), 'triangles');
}

await MeshoptSimplifier.ready;
await document.transform(simplify({ simplifier: MeshoptSimplifier, ...THINNED }), resample(), dedup(), prune({ keepLeaves: true }));
const thinned = root.listMeshes().reduce((sum, mesh) => sum + mesh.listPrimitives()[0].getIndices().getCount() / 3, 0);
await io.write(OUT, document);
const { size } = await import('node:fs').then((fs) => fs.promises.stat(OUT));
console.log(`${triangles} triangles thinned to ${thinned}, ${(size / 1024).toFixed(0)} KB → ${OUT}`);
