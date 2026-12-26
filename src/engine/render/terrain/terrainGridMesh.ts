import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { CHUNK_SAMPLES } from '@core/generation/terrain';

export function createTerrainGridVertexData(samplesPerSide = CHUNK_SAMPLES): VertexData {
  const vertexCount = samplesPerSide * samplesPerSide;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const cells = samplesPerSide - 1;
  const indices = new Uint32Array(cells * cells * 6);

  for (let iz = 0; iz < samplesPerSide; iz++) {
    for (let ix = 0; ix < samplesPerSide; ix++) {
      const pIdx = (iz * samplesPerSide + ix) * 3;
      positions[pIdx] = ix;
      positions[pIdx + 1] = 0;
      positions[pIdx + 2] = iz;

      normals[pIdx] = 0;
      normals[pIdx + 1] = 1;
      normals[pIdx + 2] = 0;
    }
  }

  let idx = 0;
  for (let iz = 0; iz < cells; iz++) {
    for (let ix = 0; ix < cells; ix++) {
      const v00 = iz * samplesPerSide + ix;
      const v10 = v00 + 1;
      const v01 = v00 + samplesPerSide;
      const v11 = v01 + 1;

      // Triângulo 1 (fx >= fz): v00 -> v10 -> v11 (normal +Y no BabylonJS LH)
      indices[idx++] = v00;
      indices[idx++] = v10;
      indices[idx++] = v11;

      // Triângulo 2 (fz > fx): v00 -> v11 -> v01
      indices[idx++] = v00;
      indices[idx++] = v11;
      indices[idx++] = v01;
    }
  }

  const vertexData = new VertexData();
  vertexData.positions = positions;
  vertexData.normals = normals;
  vertexData.indices = indices;
  return vertexData;
}

export function createTerrainGridMesh(
  name: string,
  scene: Scene,
  samplesPerSide = CHUNK_SAMPLES,
): Mesh {
  const mesh = new Mesh(name, scene);
  createTerrainGridVertexData(samplesPerSide).applyToMesh(mesh, false);
  return mesh;
}