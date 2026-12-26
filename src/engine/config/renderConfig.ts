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

/** Chunks (cx, cz) carregados no preview da Fase 0a. */
export const PHASE0A_PREVIEW_CHUNKS: readonly (readonly [number, number])[] = [
  [0, 0],
  [1, 0],
];