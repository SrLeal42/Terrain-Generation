import '@babylonjs/core/Engines/Extensions/engine.rawTexture.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import type { Engine } from '@babylonjs/core/Engines/engine.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { CHUNK_PADDED_SAMPLES } from '@core/generation/terrain';
import type { TerrainChunkData } from '@core/generation/terrain';

export interface TerrainWebGL2Caps {
  isWebGL2: boolean;
  hasFloatTexture: boolean;
  hasFloatTextureLinear: boolean;
  hasColorBufferFloat: boolean;
  hasTexelFetch: boolean;
  maxTextureSize: number;
  maxVertexTextureImageUnits: number;
}

export interface R32FReadbackReport {
  ok: boolean;
  samplesTested: number;
  maxAbsError: number;
}

interface R32FProbeGlResources {
  program: WebGLProgram;
  fbo: WebGLFramebuffer;
  colorTex: WebGLTexture;
  vao: WebGLVertexArrayObject;
  uHeightMapLoc: WebGLUniformLocation | null;
  uTexelLoc: WebGLUniformLocation | null;
}

const probeCache = new WeakMap<WebGL2RenderingContext, R32FProbeGlResources>();
const READBACK_PIXELS = new Uint8Array(4);
const READBACK_VIEW = new DataView(READBACK_PIXELS.buffer);

// Pontos estratégicos em 131 × 131 (inclui ponto assimétrico [18, 97] para detectar inversão X/Z ou invertY)
const PROBE_TEXELS: readonly (readonly [number, number])[] = [
  [0, 0],
  [1, 1],
  [65, 65],
  [18, 97],
  [129, 129],
  [130, 130],
];

const PROBE_VS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uHeightMap;
uniform ivec2 uTexel;
flat out uvec4 vBytes;
void main(void) {
  float h = texelFetch(uHeightMap, uTexel, 0).r;
  uint bits = floatBitsToUint(h);
  vBytes = uvec4(
    bits & 255u,
    (bits >> 8u) & 255u,
    (bits >> 16u) & 255u,
    (bits >> 24u) & 255u
  );
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}`;

const PROBE_FS = `#version 300 es
precision highp float;
precision highp int;
flat in uvec4 vBytes;
out vec4 fragColor;
void main(void) {
  fragColor = vec4(vBytes) / 255.0;
}`;

function compileGlShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function getOrCreateProbeResources(gl: WebGL2RenderingContext): R32FProbeGlResources | null {
  const existing = probeCache.get(gl);
  if (existing) return existing;

  const vs = compileGlShader(gl, gl.VERTEX_SHADER, PROBE_VS);
  const fs = compileGlShader(gl, gl.FRAGMENT_SHADER, PROBE_FS);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const colorTex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  const vao = gl.createVertexArray();
  if (!colorTex || !fbo || !vao) {
    gl.deleteProgram(program);
    if (colorTex) gl.deleteTexture(colorTex);
    if (fbo) gl.deleteFramebuffer(fbo);
    if (vao) gl.deleteVertexArray(vao);
    return null;
  }

  gl.bindTexture(gl.TEXTURE_2D, colorTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTex, 0);
  const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);

  if (!complete) {
    gl.deleteProgram(program);
    gl.deleteTexture(colorTex);
    gl.deleteFramebuffer(fbo);
    gl.deleteVertexArray(vao);
    return null;
  }

  const resources: R32FProbeGlResources = {
    program,
    fbo,
    colorTex,
    vao,
    uHeightMapLoc: gl.getUniformLocation(program, 'uHeightMap'),
    uTexelLoc: gl.getUniformLocation(program, 'uTexel'),
  };
  probeCache.set(gl, resources);
  return resources;
}

export function disposeR32FProbeResources(engine: Engine): void {
  if (engine.webGLVersion < 2) return;
  const gl = engine._gl;
  const res = probeCache.get(gl);
  if (!res) return;
  gl.deleteFramebuffer(res.fbo);
  gl.deleteTexture(res.colorTex);
  gl.deleteVertexArray(res.vao);
  gl.deleteProgram(res.program);
  probeCache.delete(gl);
}

/**
 * Executa `texelFetch` no vertex shader da GPU sobre a textura R32F real
 * e compara os floats IEEE 754 reconstruídos com o `Float32Array` da CPU.
 */
export function verifyR32FTexelFetchReadback(
  engine: Engine,
  texture: RawTexture,
  expectedPadded: Float32Array,
): R32FReadbackReport {
  if (engine.webGLVersion < 2) {
    return { ok: false, samplesTested: 0, maxAbsError: Infinity };
  }

  const gl = engine._gl;
  const glTex = texture.getInternalTexture()?._hardwareTexture?.underlyingResource as
    | WebGLTexture
    | null
    | undefined;
  if (!gl || !glTex) {
    return { ok: false, samplesTested: 0, maxAbsError: Infinity };
  }

  const res = getOrCreateProbeResources(gl);
  if (!res) {
    engine.wipeCaches(true);
    return { ok: false, samplesTested: 0, maxAbsError: Infinity };
  }

  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.SCISSOR_TEST);
  gl.colorMask(true, true, true, true);

  gl.bindFramebuffer(gl.FRAMEBUFFER, res.fbo);
  gl.viewport(0, 0, 1, 1);
  gl.useProgram(res.program);
  gl.bindVertexArray(res.vao);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, glTex);
  gl.uniform1i(res.uHeightMapLoc, 0);

  let maxAbsError = 0;
  for (const [px, pz] of PROBE_TEXELS) {
    gl.uniform2i(res.uTexelLoc, px, pz);
    gl.drawArrays(gl.POINTS, 0, 1);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, READBACK_PIXELS);

    const gpuValue = READBACK_VIEW.getFloat32(0, true);
    const cpuValue = expectedPadded[pz * CHUNK_PADDED_SAMPLES + px]!;
    const err = Math.abs(gpuValue - cpuValue);
    if (Number.isNaN(err)) {
      maxAbsError = Infinity;
      break;
    }
    if (err > maxAbsError) {
      maxAbsError = err;
    }
  }

  const glErr = gl.getError();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindVertexArray(null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.useProgram(null);
  engine.wipeCaches(true);

  const ok = glErr === gl.NO_ERROR && Number.isFinite(maxAbsError) && maxAbsError <= 1e-6;
  return {
    ok,
    samplesTested: PROBE_TEXELS.length,
    maxAbsError,
  };
}

export function probeWebGL2TerrainCapabilities(engine: Engine): TerrainWebGL2Caps {
  const caps = engine.getCaps();
  return {
    isWebGL2: engine.webGLVersion >= 2,
    hasFloatTexture: caps.textureFloat,
    hasFloatTextureLinear: caps.textureFloatLinearFiltering,
    hasColorBufferFloat: caps.colorBufferFloat,
    hasTexelFetch: caps.texelFetch,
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