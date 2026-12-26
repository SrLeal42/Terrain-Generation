import '@babylonjs/core/Engines/Extensions/engine.rawTexture.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import type { Engine } from '@babylonjs/core/Engines/engine.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { CHUNK_PADDED_SAMPLES } from '@core/generation/terrain';
import type { TerrainChunkData } from '@core/generation/terrain';

export interface TerrainWebGL2Caps {
  isWebGL2: boolean;
  hasFloatTextureLinear: boolean;
  hasColorBufferFloat: boolean;
  maxTextureSize: number;
  maxVertexTextureImageUnits: number;
}

export function probeWebGL2TerrainCapabilities(engine: Engine): TerrainWebGL2Caps {
  const caps = engine.getCaps();
  return {
    isWebGL2: engine.webGLVersion >= 2,
    hasFloatTextureLinear: caps.textureFloatLinearFiltering,
    hasColorBufferFloat: caps.colorBufferFloat,
    maxTextureSize: caps.maxTextureSize,
    maxVertexTextureImageUnits: caps.maxVertexTextureImageUnits,
  };
}

export function createHeightMapTexture(
  name: string,
  chunk: TerrainChunkData,
  scene: Scene,
): RawTexture {
  const expectedSide = chunk.samplesPerSide + chunk.margin * 2;
  if (expectedSide !== CHUNK_PADDED_SAMPLES) {
    throw new Error(`Tamanho de altura com margem inválido: ${expectedSide}`);
  }

  const texture = RawTexture.CreateRTexture(
    chunk.paddedHeights,
    expectedSide,
    expectedSide,
    scene,
    false,
    false,
    Constants.TEXTURE_NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  );
  texture.name = name;
  texture.wrapU = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  return texture;
}

export function updateHeightMapTexture(
  texture: RawTexture,
  chunk: TerrainChunkData,
): void {
  texture.update(chunk.paddedHeights);
}