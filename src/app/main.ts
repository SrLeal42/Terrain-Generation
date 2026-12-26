import { computeMathSelfTestDigest, fnv1a32 } from '@core/math';
import { DEFAULT_WORLD_SEED_TEXT } from '@core/params';
import { PHASE0A_NAV_CONFIG } from '@engine/config';
import { startPhase0aPreview } from '@engine/phase0aBootstrap';
import type { Phase0aTelemetry } from '@engine/phase0aBootstrap';

const HOLD_DELAY_MS = 150;

interface Phase0aDebugApi {
  setBaseChunk(chunkX: number, chunkZ: number): Phase0aTelemetry;
  moveFocusBy(deltaMetersX: number, deltaMetersZ?: number): Phase0aTelemetry;
  setFocusMeters(worldX: number, worldZ?: number): Phase0aTelemetry;
}

declare global {
  interface Window {
    __PHASE0A__?: Phase0aDebugApi;
  }
}

const isolated = window.crossOriginIsolated === true;
const mathDigest = computeMathSelfTestDigest();
const masterSeed = fnv1a32(DEFAULT_WORLD_SEED_TEXT);

const canvasEl = document.getElementById('render-canvas');
if (!(canvasEl instanceof HTMLCanvasElement)) {
  throw new Error('Elemento #render-canvas não encontrado.');
}
const canvas: HTMLCanvasElement = canvasEl;

const result = startPhase0aPreview(canvas, masterSeed);
const statusEl = document.getElementById('status');

function syncTelemetryToDom(t: Phase0aTelemetry): void {
  const ds = document.documentElement.dataset;
  ds.crossOriginIsolated = String(isolated);
  ds.webgl2 = String(result.webgl2);
  ds.mathDigest = mathDigest;
  ds.chunkHash = t.primaryChunkHash;
  ds.r32fOk = String(result.r32fOk && t.r32fReadbackOk);
  ds.r32fReadbackOk = String(t.r32fReadbackOk);
  ds.floatingOriginMode = String(t.floatingOriginMode);
  ds.floatingOriginOffsetX = String(Math.round(t.floatingOriginOffsetX));
  ds.focusX = t.focusX.toFixed(2);
  ds.focusZ = t.focusZ.toFixed(2);
  ds.baseChunkX = String(t.baseChunkX);
  ds.baseChunkZ = String(t.baseChunkZ);
  ds.updateCount = String(t.updateCount);

  if (statusEl) {
    const caps = result.caps;
    const capsLine = caps
      ? `caps: float=${caps.hasFloatTexture} | floatLinear=${caps.hasFloatTextureLinear} | colorBufFloat=${caps.hasColorBufferFloat} | maxTex=${caps.maxTextureSize}`
      : 'caps: indisponível';

    statusEl.textContent = [
      'Terrain Generation — Fase 0a',
      `crossOriginIsolated: ${isolated} | webgl2: ${result.webgl2}`,
      `r32fOk: ${result.r32fOk} | readbackGPU==CPU: ${t.r32fReadbackOk} (err=${t.r32fMaxAbsError})`,
      capsLine,
      `floatingOrigin: ${t.floatingOriginMode} | offset=(${Math.round(t.floatingOriginOffsetX)} m, ${Math.round(t.floatingOriginOffsetZ)} m)`,
      `focus: (${t.focusX.toFixed(1)} m, ${t.focusZ.toFixed(1)} m) | chunkBase: (${t.baseChunkX}, ${t.baseChunkZ}) | updates: ${t.updateCount}`,
      `nav: nudge=${PHASE0A_NAV_CONFIG.nudgeMeters} m | hold=${PHASE0A_NAV_CONFIG.holdSpeedMetersPerSec} m/s | hash: ${t.primaryChunkHash}`,
    ].join('\n');
  }
}

const unsubscribeTelemetry = result.onTelemetry(syncTelemetryToDom);

// Estado combinado de movimento contínuo (teclado + botão pressionado na HUD)
const pressedKeys = new Set<string>();
let keyHoldTimer: number | null = null;
let keyHoldActive = false;
let buttonDirX = 0;
let buttonDirZ = 0;

function computeKeyDirection(): [number, number] {
  const x = (pressedKeys.has('ArrowRight') ? 1 : 0) - (pressedKeys.has('ArrowLeft') ? 1 : 0);
  const z = (pressedKeys.has('ArrowUp') ? 1 : 0) - (pressedKeys.has('ArrowDown') ? 1 : 0);
  return [x, z];
}

function refreshMoveDirection(): void {
  const [kx, kz] = keyHoldActive ? computeKeyDirection() : [0, 0];
  result.setMoveDirection(kx + buttonDirX, kz + buttonDirZ);
}

function clearHoldState(): void {
  pressedKeys.clear();
  keyHoldActive = false;
  if (keyHoldTimer !== null) {
    window.clearTimeout(keyHoldTimer);
    keyHoldTimer = null;
  }
  buttonDirX = 0;
  buttonDirZ = 0;
  result.setMoveDirection(0, 0);
}

function makeHoldStepButton(
  id: string,
  label: string,
  dirX: number,
  dirZ: number,
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.id = id;
  btn.type = 'button';
  btn.className = 'hud-btn';
  btn.textContent = label;

  let holdTimer: number | null = null;
  let held = false;
  let suppressNextClick = false;

  const stopButtonHold = (): void => {
    if (holdTimer !== null) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
    if (held) {
      held = false;
      buttonDirX = 0;
      buttonDirZ = 0;
      refreshMoveDirection();
    }
  };

  btn.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    held = false;
    suppressNextClick = false;
    holdTimer = window.setTimeout(() => {
      held = true;
      suppressNextClick = true;
      buttonDirX = dirX;
      buttonDirZ = dirZ;
      refreshMoveDirection();
    }, HOLD_DELAY_MS);
  });

  btn.addEventListener('pointerup', stopButtonHold);
  btn.addEventListener('pointerleave', stopButtonHold);
  btn.addEventListener('pointercancel', stopButtonHold);

  btn.addEventListener('click', () => {
    if (suppressNextClick) {
      suppressNextClick = false;
    } else {
      const nudge = PHASE0A_NAV_CONFIG.nudgeMeters;
      result.moveFocusBy(dirX * nudge, dirZ * nudge);
    }
    canvas.focus();
  });

  return btn;
}

function makeActionButton(id: string, label: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.id = id;
  btn.type = 'button';
  btn.className = 'hud-btn';
  btn.textContent = label;
  btn.addEventListener('click', () => {
    onClick();
    canvas.focus();
  });
  return btn;
}

const stepContainer = document.getElementById('step-controls');
const nudge = PHASE0A_NAV_CONFIG.nudgeMeters;
if (stepContainer) {
  stepContainer.append(
    makeHoldStepButton('btn-step-west', `← (−${nudge} m)`, -1, 0),
    makeHoldStepButton('btn-step-east', `→ (+${nudge} m)`, 1, 0),
    makeHoldStepButton('btn-step-north', `↑ (+${nudge} m Z)`, 0, 1),
    makeHoldStepButton('btn-step-south', `↓ (−${nudge} m Z)`, 0, -1),
  );
}

const jumpContainer = document.getElementById('jump-controls');
if (jumpContainer) {
  PHASE0A_NAV_CONFIG.jumpPresets.forEach((preset, idx) => {
    jumpContainer.append(
      makeActionButton(`btn-jump-${idx}`, preset.label, () => {
        if (preset.mode === 'add') {
          result.moveFocusBy(preset.metersX, preset.metersZ ?? 0);
        } else {
          result.setFocusMeters(preset.metersX, preset.metersZ ?? 0);
        }
      }),
    );
  });
}

const ARROW_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

window.addEventListener('keydown', (ev) => {
  if (!ARROW_KEYS.has(ev.key)) return;
  ev.preventDefault();
  if (ev.repeat) return;

  const firstKey = pressedKeys.size === 0;
  pressedKeys.add(ev.key);

  // Toque imediato de nudgeMeters (ex.: 1 m)
  const [dx, dz] = computeKeyDirection();
  result.moveFocusBy(dx * PHASE0A_NAV_CONFIG.nudgeMeters, dz * PHASE0A_NAV_CONFIG.nudgeMeters);

  if (firstKey) {
    keyHoldTimer = window.setTimeout(() => {
      keyHoldActive = true;
      refreshMoveDirection();
    }, HOLD_DELAY_MS);
  } else if (keyHoldActive) {
    refreshMoveDirection();
  }
});

window.addEventListener('keyup', (ev) => {
  if (!ARROW_KEYS.has(ev.key)) return;
  pressedKeys.delete(ev.key);
  if (pressedKeys.size === 0) {
    keyHoldActive = false;
    if (keyHoldTimer !== null) {
      window.clearTimeout(keyHoldTimer);
      keyHoldTimer = null;
    }
  }
  refreshMoveDirection();
});

window.addEventListener('blur', clearHoldState);

window.__PHASE0A__ = {
  setBaseChunk: (cx, cz) => result.setBaseChunk(cx, cz),
  moveFocusBy: (dx, dz = 0) => result.moveFocusBy(dx, dz),
  setFocusMeters: (wx, wz = 0) => result.setFocusMeters(wx, wz),
};

syncTelemetryToDom(result.getTelemetry());

window.addEventListener('beforeunload', () => {
  clearHoldState();
  unsubscribeTelemetry();
  delete window.__PHASE0A__;
  result.dispose();
});
