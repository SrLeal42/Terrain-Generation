export { createTerrainGridMesh, createTerrainGridVertexData } from './terrainGridMesh';
export {
  createHeightMapTexture,
  probeWebGL2TerrainCapabilities,
  updateHeightMapTexture,
} from './terrainHeightTexture';
export type { TerrainWebGL2Caps } from './terrainHeightTexture';
export { createTerrainChunkMaterial, ensureTerrainR32FShadersRegistered } from './terrainShader';
export { TerrainChunkView } from './terrainChunkView';