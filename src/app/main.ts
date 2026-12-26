import { computeMathSelfTestDigest, fnv1a32 } from '@core/math';
import { DEFAULT_WORLD_SEED_TEXT } from '@core/params';
import { startPhase0aPreview } from '@engine/phase0aBootstrap';

const isolated = window.crossOriginIsolated === true;
const mathDigest = computeMathSelfTestDigest();
const masterSeed = fnv1a32(DEFAULT_WORLD_SEED_TEXT);

const canvas = document.getElementById('render-canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Elemento #render-canvas não encontrado.');
}

const result = startPhase0aPreview(canvas, masterSeed);

document.documentElement.dataset.crossOriginIsolated = String(isolated);
document.documentElement.dataset.webgl2 = String(result.webgl2);
document.documentElement.dataset.mathDigest = mathDigest;
document.documentElement.dataset.chunkHash = result.chunk00Hash;
document.documentElement.dataset.r32fOk = String(result.r32fOk);

const statusEl = document.getElementById('status');
if (statusEl) {
  statusEl.textContent = [
    'Terrain Generation — Fase 0a',
    `crossOriginIsolated: ${isolated}`,
    `webgl2: ${result.webgl2} | r32fOk: ${result.r32fOk}`,
    `mathDigest: ${mathDigest}`,
    `chunk(0,0): ${result.chunk00Hash}`,
  ].join('\n');
}

window.addEventListener('beforeunload', () => {
  result.dispose();
});