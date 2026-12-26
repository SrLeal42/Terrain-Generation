import { ArcRotateCamera, Color4, Constants, Engine, Scene, Vector3 } from '@babylonjs/core';
import type { Seed } from '@core/math';
import { deriveWorldSeeds } from '@core/math';
import {
  CHUNK_PADDED_SAMPLES,
  CHUNK_SIZE,
  generateTerrainChunk,
  hashFloat32Array,
} from '@core/generation/terrain';
import {
  TerrainChunkView,
  createTerrainGridVertexData,
  probeWebGL2TerrainCapabilities,
} from '@engine/render/terrain';
import {
  CAMERA_RENDER_CONFIG,
  PHASE0A_PREVIEW_CHUNKS,
  SCENE_RENDER_CONFIG,
} from '@engine/config';
import type { TerrainWebGL2Caps } from '@engine/render/terrain';


export interface Phase0aResult {
  webgl2: boolean;
  r32fOk: boolean;
  chunk00Hash: string;
  caps: TerrainWebGL2Caps | null;
  dispose(): void;
}

export function startPhase0aPreview(
  canvas: HTMLCanvasElement,
  masterSeed: Seed,
): Phase0aResult {
  const terrainSeed = deriveWorldSeeds(masterSeed).terrain;
  const chunk00 = generateTerrainChunk(terrainSeed, 0, 0, 0);
  const chunk00Hash = hashFloat32Array(chunk00.heights).toString(16).padStart(8, '0');

  let engine: Engine;
  try {
    engine = new Engine(canvas, true, {
      useLargeWorldRendering: true,
      antialias: true,
      preserveDrawingBuffer: false,
    });
  } catch {
    return {
      webgl2: false,
      r32fOk: false,
      chunk00Hash,
      caps: null,
      dispose: () => undefined,
    };
  }

  const caps = probeWebGL2TerrainCapabilities(engine);
  if (!caps.isWebGL2) {
    engine.dispose();
    return {
      webgl2: false,
      r32fOk: false,
      chunk00Hash,
      caps,
      dispose: () => undefined,
    };
  }

const scene = new Scene(engine);
  scene.clearColor = Color4.FromArray(SCENE_RENDER_CONFIG.clearColor);

  const camera = new ArcRotateCamera(
    'phase0a-camera',
    CAMERA_RENDER_CONFIG.alpha,
    CAMERA_RENDER_CONFIG.beta,
    CAMERA_RENDER_CONFIG.radius,
    new Vector3(CHUNK_SIZE, 0, CHUNK_SIZE * 0.5),
    scene,
  );
  camera.minZ = CAMERA_RENDER_CONFIG.minZ;
  camera.maxZ = CAMERA_RENDER_CONFIG.maxZ;
  camera.wheelPrecision = CAMERA_RENDER_CONFIG.wheelPrecision;
  camera.lowerRadiusLimit = CAMERA_RENDER_CONFIG.lowerRadiusLimit;
  camera.upperRadiusLimit = CAMERA_RENDER_CONFIG.upperRadiusLimit;
  camera.upperBetaLimit = CAMERA_RENDER_CONFIG.upperBetaLimit;
  camera.attachControl(canvas, true);

  const sharedGrid = createTerrainGridVertexData(chunk00.samplesPerSide);
  const views: TerrainChunkView[] = PHASE0A_PREVIEW_CHUNKS.map(([cx, cz]) => {
    const data = cx === 0 && cz === 0 ? chunk00 : generateTerrainChunk(terrainSeed, cx, cz, 0);
    return new TerrainChunkView(`chunk-${cx}-${cz}`, data, scene, sharedGrid);
  });

  const primaryView = views[0];
  const internalTex = primaryView?.texture.getInternalTexture() ?? null;
  const r32fOk =
    caps.isWebGL2 &&
    caps.maxVertexTextureImageUnits >= 1 &&
    primaryView !== undefined &&
    primaryView.texture.isReady() &&
    internalTex !== null &&
    internalTex.width === CHUNK_PADDED_SAMPLES &&
    internalTex.type === Constants.TEXTURETYPE_FLOAT;

  engine.runRenderLoop(() => {
    scene.render();
  });

  const resizeObserver = new ResizeObserver(() => {
    engine.resize();
  });
  resizeObserver.observe(canvas);

  return {
    webgl2: true,
    r32fOk,
    chunk00Hash,
    caps,
    dispose: () => {
      resizeObserver.disconnect();
      engine.stopRenderLoop();
      for (const view of views) {
        view.dispose();
      }
      scene.dispose();
      engine.dispose();
    },
  };
}