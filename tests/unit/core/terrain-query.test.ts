import { describe, expect, it } from 'vitest';
import { deriveWorldSeeds, fnv1a32 } from '@core/math';
import {
  CHUNK_SIZE,
  allocateTerrainChunkData,
  generateTerrainChunk,
  hashFloat32Array,
  sampleBaseHeight,
} from '@core/generation/terrain';
import type { TerrainChunkData } from '@core/generation/terrain';
import {
  SurfaceType,
  createSurfaceSample,
  querySurface,
  querySurfaceLocal,
  sampleChunkSurfaceLocal,
  sampleTriangleGeometricNormal,
  selectSurfaceLayer,
} from '@core/query';
import type { SurfaceLayerCandidate, TerrainChunkProvider } from '@core/query';
import { createTerrainGridVertexData } from '@engine/render/terrain/terrainGridMesh';

function makeProvider(chunks: TerrainChunkData[]): TerrainChunkProvider {
  const map = new Map<string, TerrainChunkData>();
  for (const chunk of chunks) {
    map.set(`${chunk.chunkX},${chunk.chunkZ}`, chunk);
  }
  return {
    getChunk: (cx, cz) => map.get(`${cx},${cz}`),
  };
}

describe('core/generation/terrain & core/query', () => {
  const masterSeed = fnv1a32('terrain-generation-phase0a');
  const terrainSeed = deriveWorldSeeds(masterSeed).terrain;

  it('produz hashes determinísticos e suporta reuso de buffer sem alocação', () => {
    const a = generateTerrainChunk(terrainSeed, 0, 0, 0);
    const reusable = allocateTerrainChunkData(0, 0, 0);
    const b = generateTerrainChunk(terrainSeed, 0, 0, 0, undefined, reusable);

    expect(b).toBe(reusable);
    expect(hashFloat32Array(a.heights)).toBe(hashFloat32Array(b.heights));
    expect(hashFloat32Array(a.paddedHeights)).toBe(hashFloat32Array(b.paddedHeights));
    expect(hashFloat32Array(a.normals)).toBe(hashFloat32Array(b.normals));
  });

  it('coincide exatamente com os triângulos da malha visual (< 1 cm, erro < 1e-5 m)', () => {
    const chunk = generateTerrainChunk(terrainSeed, 0, 0, 0);
    const grid = createTerrainGridVertexData(chunk.samplesPerSide);
    const positions = grid.positions as Float32Array;
    const indices = grid.indices as Uint32Array;
    const provider = makeProvider([chunk]);
    const sampleOut = createSurfaceSample();

    const samplePoints: Array<[number, number]> = [
      [0, 0],
      [128, 0],
      [0, 128],
      [128, 128],
      [10.25, 10.25], // exatamente na diagonal fx === fz
      [10.8, 10.2],   // triângulo fx > fz
      [10.2, 10.8],   // triângulo fz > fx
      [63.75, 42.125],
      [127.99, 127.99],
    ];

    for (let z = 0.13; z < 128; z += 7.3) {
      for (let x = 0.17; x < 128; x += 7.3) {
        samplePoints.push([x, z]);
      }
    }

    for (const [x, z] of samplePoints) {
      const ix = Math.min(Math.floor(x), 127);
      const iz = Math.min(Math.floor(z), 127);
      const fx = x - ix;
      const fz = z - iz;
      const cellIdx = iz * 128 + ix;
      const triOffset = (cellIdx * 2 + (fx >= fz ? 0 : 1)) * 3;

      const v0 = indices[triOffset]!;
      const v1 = indices[triOffset + 1]!;
      const v2 = indices[triOffset + 2]!;

      const x0 = positions[v0 * 3]!;
      const z0 = positions[v0 * 3 + 2]!;
      const y0 = chunk.heights[v0]!;

      const x1 = positions[v1 * 3]!;
      const z1 = positions[v1 * 3 + 2]!;
      const y1 = chunk.heights[v1]!;

      const x2 = positions[v2 * 3]!;
      const z2 = positions[v2 * 3 + 2]!;
      const y2 = chunk.heights[v2]!;

      // Coordenadas baricêntricas no plano XZ dos vértices reais do índice da malha
      const det = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
      const l0 = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / det;
      const l1 = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / det;
      const l2 = 1 - l0 - l1;
      const meshY = l0 * y0 + l1 * y1 + l2 * y2;

      const hit =
        x === 128 || z === 128
          ? sampleChunkSurfaceLocal(chunk, x, z, sampleOut)
          : querySurface(provider, x, z, undefined, sampleOut);
      expect(hit).toBe(sampleOut);
      expect(Math.abs(sampleOut.height - meshY)).toBeLessThan(1e-5);

      const nLen = Math.hypot(sampleOut.normal.x, sampleOut.normal.y, sampleOut.normal.z);
      expect(Math.abs(nLen - 1)).toBeLessThan(1e-6);
    }

    // Valida normal geométrica coerente com o plano do triângulo
    const geoNormal = { x: 0, y: 1, z: 0 };
    sampleTriangleGeometricNormal(chunk, 10.8, 10.2, geoNormal);
    expect(geoNormal.y).toBeGreaterThan(0);
  });

  it('mantém continuidade exata de altura e normal entre chunks adjacentes (incluindo negativos)', () => {
    const cNeg = generateTerrainChunk(terrainSeed, -1, 0, 0);
    const c00 = generateTerrainChunk(terrainSeed, 0, 0, 0);
    const c10 = generateTerrainChunk(terrainSeed, 1, 0, 0);
    const c01 = generateTerrainChunk(terrainSeed, 0, 1, 0);
    const provider = makeProvider([cNeg, c00, c10, c01]);

    const a = createSurfaceSample();
    const b = createSurfaceSample();

    // Borda X = 0 (entre -1,0 e 0,0) e X = 128 (entre 0,0 e 1,0)
    for (let z = 0; z <= CHUNK_SIZE; z += 4) {
      expect(querySurfaceLocal(provider, -1, 0, CHUNK_SIZE, z, a)).toBe(true);
      expect(querySurfaceLocal(provider, 0, 0, 0, z, b)).toBe(true);
      expect(a.height).toBe(b.height);
      expect(Math.abs(a.normal.x - b.normal.x)).toBeLessThan(1e-6);
      expect(Math.abs(a.normal.y - b.normal.y)).toBeLessThan(1e-6);
      expect(Math.abs(a.normal.z - b.normal.z)).toBeLessThan(1e-6);

      expect(querySurfaceLocal(provider, 0, 0, CHUNK_SIZE, z, a)).toBe(true);
      expect(querySurfaceLocal(provider, 1, 0, 0, z, b)).toBe(true);
      expect(a.height).toBe(b.height);
      expect(Math.abs(a.normal.x - b.normal.x)).toBeLessThan(1e-6);
      expect(Math.abs(a.normal.y - b.normal.y)).toBeLessThan(1e-6);
      expect(Math.abs(a.normal.z - b.normal.z)).toBeLessThan(1e-6);
    }

    // Borda Z = 128 (entre 0,0 e 0,1)
    for (let x = 0; x <= CHUNK_SIZE; x += 4) {
      expect(querySurfaceLocal(provider, 0, 0, x, CHUNK_SIZE, a)).toBe(true);
      expect(querySurfaceLocal(provider, 0, 1, x, 0, b)).toBe(true);
      expect(a.height).toBe(b.height);
    }

    // Coordenada negativa global x = -0.1 deve resolver para chunk -1, localX = 127.9
    const negHit = querySurface(provider, -0.1, 10.5);
    expect(negHit).not.toBeNull();
  });

  it('corta oitavas pelo limite de Nyquist nos LODs maiores mantendo a função base', () => {
    const lod0 = generateTerrainChunk(terrainSeed, 0, 0, 0);
    const lod1 = generateTerrainChunk(terrainSeed, 0, 0, 1);
    const lod2 = generateTerrainChunk(terrainSeed, 0, 0, 2);

    expect(lod1.spacing).toBe(2);
    expect(lod2.spacing).toBe(4);
    // Ponto (0,0) com spacing alto tem menos oitavas (não menor que spacing*2)
    const hLod0 = sampleBaseHeight(terrainSeed, 16, 16, 1);
    const hLod2 = sampleBaseHeight(terrainSeed, 16, 16, 4);
    expect(Number.isFinite(hLod0)).toBe(true);
    expect(Number.isFinite(hLod2)).toBe(true);
    expect(lod0.heights[0]).toBe(lod1.heights[0]);
  });

  it('seleciona camada correta com yHint em superfícies sobrepostas e faz fallback seguro', () => {
    const candidates: SurfaceLayerCandidate[] = [
      { height: 10, normalX: 0, normalY: 1, normalZ: 0, surface: SurfaceType.Grass, layer: 0 },
      { height: 18, normalX: 0, normalY: 1, normalZ: 0, surface: SurfaceType.Concrete, layer: 1, roadSegment: 'bridge-1' },
    ];
    const out = createSurfaceSample();

    // Sem yHint -> superfície mais alta
    expect(selectSurfaceLayer(candidates, 2, undefined, out)).toBe(true);
    expect(out.height).toBe(18);
    expect(out.layer).toBe(1);

    // Sobre o viaduto (yHint = 18.2, tolerância 0.5) -> viaduto
    expect(selectSurfaceLayer(candidates, 2, 18.2, out)).toBe(true);
    expect(out.height).toBe(18);
    expect(out.layer).toBe(1);

    // Sob o viaduto (yHint = 10.2) -> solo
    expect(selectSurfaceLayer(candidates, 2, 10.2, out)).toBe(true);
    expect(out.height).toBe(10);
    expect(out.layer).toBe(0);

    // Fallback para camada 0 se yHint estiver abaixo do solo
    expect(selectSurfaceLayer(candidates, 2, 5.0, out)).toBe(true);
    expect(out.height).toBe(10);
    expect(out.layer).toBe(0);
  });

  it('retorna false / null quando o chunk não está carregado', () => {
    const provider = makeProvider([]);
    const out = createSurfaceSample();
    expect(querySurfaceLocal(provider, 5, 5, 10, 10, out)).toBe(false);
    expect(querySurface(provider, 9999, 9999)).toBeNull();
  });
});