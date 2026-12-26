export { DEFAULT_Y_HINT_TOLERANCE, SurfaceType } from './types';
export type {
  BiomeWeights,
  SurfaceLayerCandidate,
  SurfaceSample,
  TerrainChunkProvider,
  Vec3,
} from './types';
export {
  createSurfaceSample,
  querySurface,
  querySurfaceLocal,
  sampleChunkSurfaceLocal,
  sampleTriangleGeometricNormal,
  selectSurfaceLayer,
} from './surfaceQuery';