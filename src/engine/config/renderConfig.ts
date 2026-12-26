export type RgbTuple = readonly [number, number, number];
export type RgbaTuple = readonly [number, number, number, number];

export interface TerrainShaderConfig {
  lowColor: RgbTuple;
  highColor: RgbTuple;
  rockColor: RgbTuple;
  /** Altura (m) onde a transição lowColor -> highColor começa. */
  heightMin: number;
  /** Intervalo de altura (m) até atingir 100% de highColor. */
  heightRange: number;
  /** (1 - normal.y) onde a rocha começa a aparecer. */
  slopeStart: number;
  /** (1 - normal.y) onde a rocha atinge 100%. */
  slopeEnd: number;
  ambientStrength: number;
  diffuseStrength: number;
}

export const SCENE_RENDER_CONFIG = {
  clearColor: [0.05, 0.07, 0.1, 1] as RgbaTuple,
  lightDirection: [0.45, 0.8, 0.35] as RgbTuple,
} as const;

export const CAMERA_RENDER_CONFIG = {
  alpha: -Math.PI * 0.35,
  beta: Math.PI * 0.34,
  radius: 220,
  minZ: 0.5,
  maxZ: 5000,
  wheelPrecision: 2,
  lowerRadiusLimit: 10,
  upperRadiusLimit: 1500,
  upperBetaLimit: Math.PI * 0.49,
} as const;

export const TERRAIN_SHADER_CONFIG: Readonly<TerrainShaderConfig> = {
  lowColor: [0.24, 0.37, 0.21],
  highColor: [0.56, 0.54, 0.5],
  rockColor: [0.42, 0.4, 0.38],
  heightMin: -25,
  heightRange: 60,
  slopeStart: 0.55,
  slopeEnd: 0.85,
  ambientStrength: 0.28,
  diffuseStrength: 0.72,
};

/**
 * Chunks (relX, relZ) ao redor do chunk sob o foco.
 * O primeiro elemento [0, 0] é sempre o chunk central sob o foco (usado no hash/readback).
 */
export const PHASE0A_PREVIEW_CHUNKS: readonly (readonly [number, number])[] = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

export type Phase0aJumpMode = 'add' | 'set';

export interface Phase0aJumpPreset {
  /** Rótulo exibido no botão da HUD. */
  readonly label: string;
  /** 'add' soma ao foco atual; 'set' define a coordenada absoluta (ex.: reset em 0 m). */
  readonly mode: Phase0aJumpMode;
  /** Deslocamento ou coordenada X em metros. */
  readonly metersX: number;
  /** Deslocamento ou coordenada Z em metros (padrão: 0). */
  readonly metersZ?: number;
}

/**
 * Configuração de navegação e saltos da Fase 0a.
 * - `nudgeMeters`: quanto anda por toque rápido na seta/botão (ex.: 1 m, 16 m, 128 m).
 * - `holdSpeedMetersPerSec`: velocidade contínua ao segurar a seta/botão (m/s).
 * - `jumpPresets`: botões de salto/reset da HUD (altere livremente para demo ou teste de limite).
 */
export const PHASE0A_NAV_CONFIG = {
  nudgeMeters: 1,
  holdSpeedMetersPerSec: 40,
  jumpPresets: [
    { label: 'Reset 0 m', mode: 'set', metersX: 0, metersZ: 0 },
    { label: '+1 km', mode: 'add', metersX: 1_000 },
    { label: '+100 km', mode: 'add', metersX: 100_000 },
    { label: '+1.000 km', mode: 'add', metersX: 1_000_000 },
    { label: '+10.000 km', mode: 'add', metersX: 10_000_000 },
  ] as readonly Phase0aJumpPreset[],
} as const;