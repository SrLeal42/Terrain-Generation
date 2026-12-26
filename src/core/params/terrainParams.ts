export interface TerrainGenConfig {
  /** Comprimento de onda base da primeira oitava, em metros. */
  baseWavelength: number;
  /** Amplitude base em metros. */
  amplitude: number;
  /** Máximo de oitavas no LOD0. */
  octaves: number;
  /** Fator de frequência por oitava. */
  lacunarity: number;
  /** Fator de amplitude por oitava. */
  persistence: number;
}

export const DEFAULT_WORLD_SEED_TEXT = 'terrain-generation-phase0a';

export const DEFAULT_TERRAIN_PARAMS: Readonly<TerrainGenConfig> = {
  baseWavelength: 128,
  amplitude: 72,
  octaves: 5,
  lacunarity: 1.9,
  persistence: 0.5,
};