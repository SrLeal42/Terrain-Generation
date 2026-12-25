import { computeMathSelfTestDigest } from '@core/math';

const isolated = window.crossOriginIsolated === true;
const probeCanvas = document.createElement('canvas');
const webgl2 = probeCanvas.getContext('webgl2') !== null;
const mathDigest = computeMathSelfTestDigest();

document.documentElement.dataset.crossOriginIsolated = String(isolated);
document.documentElement.dataset.webgl2 = String(webgl2);
document.documentElement.dataset.mathDigest = mathDigest;

const statusEl = document.getElementById('status');
if (statusEl) {
  statusEl.textContent = [
    'Terrain Generation — Fase 0 (Setup)',
    `crossOriginIsolated: ${isolated}`,
    `webgl2: ${webgl2}`,
    `mathDigest: ${mathDigest}`,
  ].join('\n');
  statusEl.style.whiteSpace = 'pre';
}