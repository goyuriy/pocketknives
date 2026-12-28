import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Node } from '@babylonjs/core/node';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MeshData } from '../math/meshData.js';
import type { PaintedMesh } from '../math/yard/solids.js';

export type MeshOptions = {
  /** Metres of ground one tile of the material's texture covers, laid flat in `x`–`y`. Left out, the mesh has no texture coordinates. */
  readonly tile?: number;
  /** Texture coordinates outright, two a corner. */
  readonly uvs?: readonly number[];
};

/** Hands engine-free triangles to the GPU as a mesh, with the corners' own colours when they have them. */
export const meshFromData = (
  scene: Scene,
  name: string,
  data: MeshData | PaintedMesh,
  material: Material,
  parent: Node | null = null,
  { tile, uvs }: MeshOptions = {},
): Mesh => {
  const mesh = new Mesh(name, scene);
  const vertices = new VertexData();
  vertices.positions = new Float32Array(data.positions);
  vertices.normals = new Float32Array(data.normals);
  vertices.indices = new Uint32Array(data.indices);
  if ('colors' in data) vertices.colors = new Float32Array(data.colors);
  if (tile) vertices.uvs = flatUvs(data.positions, tile);
  if (uvs) vertices.uvs = new Float32Array(uvs);
  vertices.applyToMesh(mesh);
  mesh.material = material;
  mesh.parent = parent;
  return mesh;
};

const flatUvs = (positions: readonly number[], tile: number): Float32Array => {
  const uvs = new Float32Array((positions.length / 3) * 2);
  for (let i = 0; i < uvs.length / 2; i++) {
    uvs[i * 2] = positions[i * 3]! / tile;
    uvs[i * 2 + 1] = positions[i * 3 + 1]! / tile;
  }
  return uvs;
};
