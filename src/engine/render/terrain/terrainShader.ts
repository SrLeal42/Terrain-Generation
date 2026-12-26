import { Effect } from '@babylonjs/core/Materials/effect.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import type { Scene } from '@babylonjs/core/scene.js';

import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector2 } from '@babylonjs/core/Maths/math.vector.js';
import type { TerrainShaderConfig } from '@engine/config';

const SHADER_KEY = 'terrainR32F';
let shadersRegistered = false;

const VERTEX_SHADER = `
precision highp float;

attribute vec3 position;

uniform mat4 world;
uniform mat4 viewProjection;
uniform sampler2D uHeightMap;
uniform float uSpacing;

varying vec3 vNormal;
varying float vHeight;

void main(void) {
  ivec2 p = ivec2(int(position.x + 0.5), int(position.z + 0.5)) + ivec2(1, 1);

  float h  = texelFetch(uHeightMap, p, 0).r;
  float hL = texelFetch(uHeightMap, p + ivec2(-1,  0), 0).r;
  float hR = texelFetch(uHeightMap, p + ivec2( 1,  0), 0).r;
  float hD = texelFetch(uHeightMap, p + ivec2( 0, -1), 0).r;
  float hU = texelFetch(uHeightMap, p + ivec2( 0,  1), 0).r;

  vNormal = normalize(vec3(hL - hR, 2.0 * uSpacing, hD - hU));
  vHeight = h;

  vec3 localPos = vec3(position.x * uSpacing, h, position.z * uSpacing);
  gl_Position = viewProjection * world * vec4(localPos, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform vec3 uLightDir;
uniform vec3 uLowColor;
uniform vec3 uHighColor;
uniform vec3 uRockColor;
uniform vec2 uHeightRange;
uniform vec2 uSlopeRange;
uniform vec2 uLighting;

varying vec3 vNormal;
varying float vHeight;

void main(void) {
  vec3 n = normalize(vNormal);
  float ndotl = max(dot(n, normalize(uLightDir)), 0.0);

  float hFactor = clamp((vHeight - uHeightRange.x) / uHeightRange.y, 0.0, 1.0);
  vec3 baseColor = mix(uLowColor, uHighColor, hFactor);

  float slopeMask = smoothstep(uSlopeRange.x, uSlopeRange.y, 1.0 - n.y);
  baseColor = mix(baseColor, uRockColor, slopeMask);

  vec3 lit = baseColor * (uLighting.x + uLighting.y * ndotl);
  gl_FragColor = vec4(lit, 1.0);
}
`;

export function ensureTerrainR32FShadersRegistered(): void {
  if (shadersRegistered) {
    return;
  }
  Effect.ShadersStore[`${SHADER_KEY}VertexShader`] = VERTEX_SHADER;
  Effect.ShadersStore[`${SHADER_KEY}FragmentShader`] = FRAGMENT_SHADER;
  shadersRegistered = true;
}

export function applyTerrainShaderConfig(
  material: ShaderMaterial,
  config: Readonly<TerrainShaderConfig>,
): void {
  material.setColor3('uLowColor', Color3.FromArray(config.lowColor));
  material.setColor3('uHighColor', Color3.FromArray(config.highColor));
  material.setColor3('uRockColor', Color3.FromArray(config.rockColor));
  material.setVector2('uHeightRange', new Vector2(config.heightMin, config.heightRange));
  material.setVector2('uSlopeRange', new Vector2(config.slopeStart, config.slopeEnd));
  material.setVector2('uLighting', new Vector2(config.ambientStrength, config.diffuseStrength));
}

export function createTerrainChunkMaterial(name: string, scene: Scene): ShaderMaterial {
  ensureTerrainR32FShadersRegistered();

  return new ShaderMaterial(
    name,
    scene,
    { vertex: SHADER_KEY, fragment: SHADER_KEY },
    {
      attributes: ['position'],
      uniforms: [
        'world',
        'viewProjection',
        'uSpacing',
        'uLightDir',
        'uLowColor',
        'uHighColor',
        'uRockColor',
        'uHeightRange',
        'uSlopeRange',
        'uLighting',
      ],
      samplers: ['uHeightMap'],
      needAlphaBlending: false,
      needAlphaTesting: false,
    },
  );
}