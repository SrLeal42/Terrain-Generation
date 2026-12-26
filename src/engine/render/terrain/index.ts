export { createTerrainGridMesh, createTerrainGridVertexData } from './terrainGridMesh';
export {
  createHeightMapTexture,
  disposeR32FProbeResources,
  probeWebGL2TerrainCapabilities,
  updateHeightMapTexture,
  verifyR32FTexelFetchReadback,
} from './terrainHeightTexture';
export type { R32FReadbackReport, TerrainWebGL2Caps } from './terrainHeightTexture';
export { createTerrainChunkMaterial, ensureTerrainR32FShadersRegistered } from './terrainShader';
export { TerrainChunkView } from './terrainChunkView';