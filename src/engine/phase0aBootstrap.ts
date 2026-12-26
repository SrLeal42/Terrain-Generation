import { ArcRotateCamera, Color4, Constants, Engine, Scene, Vector3 } from '@babylonjs/core';
import type { Seed } from '@core/math';
import { deriveWorldSeeds } from '@core/math';
import {
  CHUNK_PADDED_SAMPLES,
  CHUNK_SIZE,
  allocateTerrainChunkData,
  generateTerrainChunk,
  hashFloat32Array,
} from '@core/generation/terrain';
import type { TerrainChunkData } from '@core/generation/terrain';
import {
  CAMERA_RENDER_CONFIG,
  PHASE0A_NAV_CONFIG,
  PHASE0A_PREVIEW_CHUNKS,
  SCENE_RENDER_CONFIG,
} from '@engine/config';
import {
  TerrainChunkView,
  createTerrainGridVertexData,
  disposeR32FProbeResources,
  probeWebGL2TerrainCapabilities,
  verifyR32FTexelFetchReadback,
} from '@engine/render/terrain';
import type { TerrainWebGL2Caps } from '@engine/render/terrain';

const INITIAL_FOCUS_OFFSET = CHUNK_SIZE * 0.5;
const TELEMETRY_THROTTLE_MS = 100;

export interface Phase0aTelemetry {
  focusX: number;
  focusZ: number;
  baseChunkX: number;
  baseChunkZ: number;
  worldOriginX: number;
  worldOriginZ: number;
  primaryChunkHash: string;
  updateCount: number;
  r32fReadbackOk: boolean;
  r32fMaxAbsError: number;
  floatingOriginMode: boolean;
  floatingOriginOffsetX: number;
  floatingOriginOffsetZ: number;
}

export interface Phase0aResult {
  webgl2: boolean;
  r32fOk: boolean;
  chunk00Hash: string;
  caps: TerrainWebGL2Caps | null;
  getTelemetry(): Phase0aTelemetry;
  onTelemetry(listener: (t: Phase0aTelemetry) => void): () => void;
  setMoveDirection(dirX: number, dirZ: number): void;
  moveFocusBy(deltaMetersX: number, deltaMetersZ: number): Phase0aTelemetry;
  setFocusMeters(worldX: number, worldZ?: number): Phase0aTelemetry;
  setBaseChunk(chunkX: number, chunkZ: number): Phase0aTelemetry;
  stepChunks(deltaChunkX: number, deltaChunkZ: number): Phase0aTelemetry;
  jumpToMeters(worldX: number, worldZ?: number): Phase0aTelemetry;
  dispose(): void;
}

export function startPhase0aPreview(
  canvas: HTMLCanvasElement,
  masterSeed: Seed,
): Phase0aResult {
  const terrainSeed = deriveWorldSeeds(masterSeed).terrain;
  const chunkBuffers: TerrainChunkData[] = PHASE0A_PREVIEW_CHUNKS.map(([relX, relZ]) =>
    generateTerrainChunk(
      terrainSeed,
      relX,
      relZ,
      0,
      undefined,
      allocateTerrainChunkData(relX, relZ, 0),
    ),
  );

  const primaryBuffer = chunkBuffers[0] ?? generateTerrainChunk(terrainSeed, 0, 0, 0);
  const chunk00Hash = hashFloat32Array(primaryBuffer.heights).toString(16).padStart(8, '0');

  const fallbackTelemetry: Phase0aTelemetry = {
    focusX: INITIAL_FOCUS_OFFSET,
    focusZ: INITIAL_FOCUS_OFFSET,
    baseChunkX: 0,
    baseChunkZ: 0,
    worldOriginX: 0,
    worldOriginZ: 0,
    primaryChunkHash: chunk00Hash,
    updateCount: 0,
    r32fReadbackOk: false,
    r32fMaxAbsError: Infinity,
    floatingOriginMode: false,
    floatingOriginOffsetX: 0,
    floatingOriginOffsetZ: 0,
  };

  const makeFallbackResult = (caps: TerrainWebGL2Caps | null): Phase0aResult => ({
    webgl2: false,
    r32fOk: false,
    chunk00Hash,
    caps,
    getTelemetry: () => fallbackTelemetry,
    onTelemetry: () => () => undefined,
    setMoveDirection: () => undefined,
    moveFocusBy: () => fallbackTelemetry,
    setFocusMeters: () => fallbackTelemetry,
    setBaseChunk: () => fallbackTelemetry,
    stepChunks: () => fallbackTelemetry,
    jumpToMeters: () => fallbackTelemetry,
    dispose: () => undefined,
  });

  let engine: Engine;
  try {
    engine = new Engine(canvas, true, {
      useLargeWorldRendering: true,
      antialias: true,
      preserveDrawingBuffer: false,
    });
  } catch {
    return makeFallbackResult(null);
  }

  const caps = probeWebGL2TerrainCapabilities(engine);
  if (!caps.isWebGL2) {
    engine.dispose();
    return makeFallbackResult(caps);
  }

  const scene = new Scene(engine);
  scene.clearColor = Color4.FromArray(SCENE_RENDER_CONFIG.clearColor);

  let focusX = INITIAL_FOCUS_OFFSET;
  let focusZ = INITIAL_FOCUS_OFFSET;
  let baseChunkX = 0;
  let baseChunkZ = 0;
  let updateCount = 0;
  let currentHash = chunk00Hash;
  let moveDirX = 0;
  let moveDirZ = 0;
  let lastTelemetryNotifyMs = 0;

  const tmpTarget = new Vector3(focusX, 0, focusZ);
  const listeners = new Set<(t: Phase0aTelemetry) => void>();

  const camera = new ArcRotateCamera(
    'phase0a-camera',
    CAMERA_RENDER_CONFIG.alpha,
    CAMERA_RENDER_CONFIG.beta,
    CAMERA_RENDER_CONFIG.radius,
    tmpTarget.clone(),
    scene,
  );
  camera.minZ = CAMERA_RENDER_CONFIG.minZ;
  camera.maxZ = CAMERA_RENDER_CONFIG.maxZ;
  camera.wheelPrecision = CAMERA_RENDER_CONFIG.wheelPrecision;
  camera.lowerRadiusLimit = CAMERA_RENDER_CONFIG.lowerRadiusLimit;
  camera.upperRadiusLimit = CAMERA_RENDER_CONFIG.upperRadiusLimit;
  camera.upperBetaLimit = CAMERA_RENDER_CONFIG.upperBetaLimit;
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
  camera.attachControl(canvas, true);

  const sharedGrid = createTerrainGridVertexData(primaryBuffer.samplesPerSide);
  const views: TerrainChunkView[] = chunkBuffers.map(
    (buf, idx) => new TerrainChunkView(`chunk-slot-${idx}`, buf, scene, sharedGrid),
  );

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

  scene.render();
  let readback =
    primaryView !== undefined
      ? verifyR32FTexelFetchReadback(engine, primaryView.texture, primaryBuffer.paddedHeights)
      : { ok: false, samplesTested: 0, maxAbsError: Infinity };

  const buildTelemetry = (): Phase0aTelemetry => ({
    focusX,
    focusZ,
    baseChunkX,
    baseChunkZ,
    worldOriginX: baseChunkX * CHUNK_SIZE,
    worldOriginZ: baseChunkZ * CHUNK_SIZE,
    primaryChunkHash: currentHash,
    updateCount,
    r32fReadbackOk: readback.ok,
    r32fMaxAbsError: readback.maxAbsError,
    floatingOriginMode: scene.floatingOriginMode,
    floatingOriginOffsetX: scene.floatingOriginOffset.x,
    floatingOriginOffsetZ: scene.floatingOriginOffset.z,
  });

  const notifyListeners = (telemetry: Phase0aTelemetry): void => {
    for (const listener of listeners) {
      listener(telemetry);
    }
  };

  const applyFocus = (
    nextFocusX: number,
    nextFocusZ: number,
    forceImmediateRender: boolean,
  ): Phase0aTelemetry => {
    focusX = nextFocusX;
    focusZ = nextFocusZ;

    const nextBaseX = Math.floor(focusX / CHUNK_SIZE);
    const nextBaseZ = Math.floor(focusZ / CHUNK_SIZE);
    const chunkChanged = nextBaseX !== baseChunkX || nextBaseZ !== baseChunkZ;

    if (chunkChanged) {
      baseChunkX = nextBaseX;
      baseChunkZ = nextBaseZ;

      for (let i = 0; i < PHASE0A_PREVIEW_CHUNKS.length; i++) {
        const [relX, relZ] = PHASE0A_PREVIEW_CHUNKS[i]!;
        const buf = chunkBuffers[i]!;
        generateTerrainChunk(terrainSeed, baseChunkX + relX, baseChunkZ + relZ, 0, undefined, buf);
        views[i]!.update(buf);
      }

      updateCount += 1;
      currentHash = hashFloat32Array(primaryBuffer.heights).toString(16).padStart(8, '0');
    }

    tmpTarget.set(focusX, 0, focusZ);
    camera.setTarget(tmpTarget, false, false, true);

    if (forceImmediateRender) {
      scene.render();
    }

    if (chunkChanged && primaryView !== undefined) {
      readback = verifyR32FTexelFetchReadback(
        engine,
        primaryView.texture,
        primaryBuffer.paddedHeights,
      );
    }

    const telemetry = buildTelemetry();
    if (forceImmediateRender || chunkChanged) {
      lastTelemetryNotifyMs = performance.now();
      notifyListeners(telemetry);
    }
    return telemetry;
  };

  const moveFocusBy = (deltaMetersX: number, deltaMetersZ: number): Phase0aTelemetry =>
    applyFocus(focusX + deltaMetersX, focusZ + deltaMetersZ, true);

  const setFocusMeters = (worldX: number, worldZ = INITIAL_FOCUS_OFFSET): Phase0aTelemetry =>
    applyFocus(worldX, worldZ, true);

  const setBaseChunk = (chunkX: number, chunkZ: number): Phase0aTelemetry => {
    const cx = Math.trunc(chunkX);
    const cz = Math.trunc(chunkZ);
    return applyFocus(
      cx * CHUNK_SIZE + INITIAL_FOCUS_OFFSET,
      cz * CHUNK_SIZE + INITIAL_FOCUS_OFFSET,
      true,
    );
  };

  const stepChunks = (deltaChunkX: number, deltaChunkZ: number): Phase0aTelemetry =>
    setBaseChunk(baseChunkX + deltaChunkX, baseChunkZ + deltaChunkZ);

  const setMoveDirection = (dirX: number, dirZ: number): void => {
    moveDirX = Math.sign(dirX);
    moveDirZ = Math.sign(dirZ);
  };

  engine.runRenderLoop(() => {
    if (moveDirX !== 0 || moveDirZ !== 0) {
      const dtSec = Math.min(engine.getDeltaTime() * 0.001, 0.1);
      const speed = PHASE0A_NAV_CONFIG.holdSpeedMetersPerSec;
      applyFocus(focusX + moveDirX * speed * dtSec, focusZ + moveDirZ * speed * dtSec, false);
    }

    scene.render();

    if (moveDirX !== 0 || moveDirZ !== 0) {
      const now = performance.now();
      if (now - lastTelemetryNotifyMs >= TELEMETRY_THROTTLE_MS) {
        lastTelemetryNotifyMs = now;
        notifyListeners(buildTelemetry());
      }
    }
  });

  const resizeObserver = new ResizeObserver(() => {
    engine.resize();
  });
  resizeObserver.observe(canvas);

  return {
    webgl2: true,
    r32fOk: r32fOk && readback.ok,
    chunk00Hash,
    caps,
    getTelemetry: buildTelemetry,
    onTelemetry: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setMoveDirection,
    moveFocusBy,
    setFocusMeters,
    setBaseChunk,
    stepChunks,
    jumpToMeters: setFocusMeters,
    dispose: () => {
      resizeObserver.disconnect();
      engine.stopRenderLoop();
      listeners.clear();
      disposeR32FProbeResources(engine);
      for (const view of views) {
        view.dispose();
      }
      scene.dispose();
      engine.dispose();
    },
  };
}
