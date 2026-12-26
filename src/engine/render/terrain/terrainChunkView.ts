import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { CHUNK_SIZE } from '@core/generation/terrain';
import type { TerrainChunkData } from '@core/generation/terrain';
import { SCENE_RENDER_CONFIG, TERRAIN_SHADER_CONFIG } from '@engine/config';
import { createTerrainGridVertexData } from './terrainGridMesh';
import { createHeightMapTexture, updateHeightMapTexture } from './terrainHeightTexture';
import { applyTerrainShaderConfig, createTerrainChunkMaterial } from './terrainShader';

const DEFAULT_LIGHT_DIR = Vector3.FromArray(SCENE_RENDER_CONFIG.lightDirection).normalize();

export class TerrainChunkView {
  readonly mesh: Mesh;
  readonly texture: RawTexture;
  readonly material: ShaderMaterial;

  constructor(
    name: string,
    chunk: TerrainChunkData,
    scene: Scene,
    sharedVertexData?: VertexData,
  ) {
    this.mesh = new Mesh(`${name}-mesh`, scene);
    const vertexData = sharedVertexData ?? createTerrainGridVertexData(chunk.samplesPerSide);
    vertexData.applyToMesh(this.mesh, false);
    
    this.texture = createHeightMapTexture(`${name}-r32f`, chunk, scene);
    this.material = createTerrainChunkMaterial(`${name}-mat`, scene);
    this.material.setTexture('uHeightMap', this.texture);
    this.material.setVector3('uLightDir', DEFAULT_LIGHT_DIR);
    applyTerrainShaderConfig(this.material, TERRAIN_SHADER_CONFIG);

    this.mesh.material = this.material;
    this.applyChunkMetadata(chunk);
  }

  update(chunk: TerrainChunkData): void {
    updateHeightMapTexture(this.texture, chunk);
    this.applyChunkMetadata(chunk);
  }

  private applyChunkMetadata(chunk: TerrainChunkData): void {
    const worldSize = CHUNK_SIZE * chunk.spacing;
    this.mesh.position.set(chunk.chunkX * worldSize, 0, chunk.chunkZ * worldSize);
    this.material.setFloat('uSpacing', chunk.spacing);
    this.mesh.setBoundingInfo(
      new BoundingInfo(
        new Vector3(0, chunk.minHeight, 0),
        new Vector3(worldSize, chunk.maxHeight, worldSize),
      ),
    );
  }

  dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}