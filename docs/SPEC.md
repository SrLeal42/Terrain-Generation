# SPEC — Arquitetura e especificação técnica

> Última atualização: 20/12/2026
> Status: planejamento (nenhum código escrito)
>
> Itens marcados com **[a validar]** não foram verificados na documentação das ferramentas ou dependem de medição. Devem ser confirmados na Fase 0.
> Referências `Dn` apontam para o [registro de decisões](adr/README.md). Fases, testes e regras de código estão no [DEV_GUIDE](DEV_GUIDE.md).

---

## 1. Tecnologias

| Camada | Escolha | Observação |
| --- | --- | --- |
| Linguagem / build | TypeScript + Vite (projeto único) | Pastas com fronteiras verificadas por lint (§4) |
| Interface | React | Só UI; fala com a engine apenas pelo `WorldHost` (§14) |
| Estado da aplicação | Zustand (vanilla) ou store próprio | Fora do React; o host é dono dos parâmetros |
| Componentes | Radix UI + CSS (a definir) | Painel gerado do esquema `ParamDef` |
| Render | BabylonJS (WebGL2 base, WebGPU opcional) | Mesmo código de cena nos dois motores |
| Física | Raycast e colisão próprios (carro: terreno e obstáculos); Havok opcional para props soltos | Decidir após a Fase 0c |
| Geração | TypeScript em Web Workers | `TypedArray` transferíveis |
| Testes | Vitest (unidade, golden tests) + Playwright (Chromium e Firefox) | Ver [DEV_GUIDE §4](DEV_GUIDE.md#4-testes-e-garantias) |
| Otimização futura | Rust → WebAssembly | Só após profiling |
| GPU | WebGPU + WGSL compute | Opcional, sempre com equivalente em CPU |
| Hospedagem | **Cloudflare Pages** | §1.5 |

### 1.1 Versões

- Fixar a versão atual de BabylonJS, Havok, React e Vite **na Fase 0**, com versão exata ou faixa `~` (só patches) e lockfile versionado. **Não usar `>=` nem `^`** para BabylonJS: uma atualização automática pode quebrar o shader do terreno ou o floating origin sem aviso.
- Atualizações são **deliberadas**: rodar golden tests, testes entre navegadores e benchmarks antes de aceitar uma nova versão.

### 1.2 WebGPU

- **Não é requisito.** Nenhuma funcionalidade obrigatória depende de WebGPU.
- Compute shaders só como otimização com caminho equivalente na CPU.
- Rodar o mesmo benchmark nos dois motores na Fase 0 e conferir o suporte atual por navegador (principalmente Brave e Firefox) **[a validar]**.
- Detecção por **verificação real**: `navigator.gpu` presente não garante que `requestAdapter()` encontre um adaptador utilizável. Inicializar o engine WebGPU só se um adaptador for obtido; caso contrário, WebGL2.
- A geração fica na CPU por determinismo (ruído em GPU pode variar entre dispositivos).

### 1.3 Rust/WebAssembly (quando e como)

- Preferido sobre Go: sem GC, binários menores, integração madura (`wasm-bindgen`/`wasm-pack`) e escrita direta em memória compartilhada com `Float32Array`.
- WASM **não é automaticamente mais rápido** que TypeScript com typed arrays bem escritos; medir antes de migrar.
- Chamar uma função por rotina inteira (parâmetros → `Float32Array`), nunca por amostra.
- O módulo roda dentro de um Worker.
- Threads em WASM exigem `SharedArrayBuffer` e os headers COOP/COEP (§1.5).
- O contrato de dados independe da linguagem (`Float32Array`). As regras de determinismo (§5) valem também para o código Rust (sem `libm` não determinística, sem paralelismo que altere a ordem de somas).

### 1.4 Mapeamento problema → solução

| Problema | Primeira solução |
| --- | --- |
| Geração lenta | Profiling + otimização em TypeScript |
| Thread principal bloqueada | Web Workers |
| Algoritmo matemático lento | Avaliar Rust/WASM |
| Excesso de objetos | Thin Instances + culling |
| Excesso de polígonos | LOD do terreno e dos objetos |
| Cálculo paralelizável | Avaliar compute shaders |
| Física pesada | Otimizar colliders e consultas |

### 1.5 Hospedagem (Cloudflare Pages)

Site estático, sem banco de dados. Cloudflare Pages: gratuito, banda ilimitada, deploy por integração com Git e preview por branch.

Headers em `public/_headers` (necessários para `SharedArrayBuffer`, threads WASM e `measureUserAgentSpecificMemory`):

```
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp

/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

Cuidados:

- Com `COEP: require-corp`, **todo recurso de outra origem** precisa de `Cross-Origin-Resource-Policy` ou CORS. Regra: assets, fontes e scripts servidos da **mesma origem**. `COEP: credentialless` é alternativa se for preciso carregar recursos de terceiros **[a validar]**.
- Limite de **25 MiB por arquivo**: GLB e KTX2 comprimidos e divididos por LOD (ver [ASSETS](ASSETS.md)).
- Assets com hash no nome para permitir cache imutável.
- Limites do plano gratuito (builds/mês, número de arquivos) **[a validar]** na Fase 0.

---

## 2. Princípios

1. **Determinismo estrito**: mesma seed e mesmos parâmetros produzem o mesmo mundo, **bit a bit, em todos os navegadores-alvo** (§5).
2. **Geração independente da renderização**: algoritmos produzem dados (typed arrays); o BabylonJS os interpreta. Sem dependência de meshes, materiais ou React.
3. **Física independente da geometria visual**: a malha visual nunca é collider por padrão.
4. **A GPU só lê alturas que também existem na CPU**: nenhum deslocamento de vértice procedural exclusivo da GPU. Detalhe exclusivo do shader vale só para normal e textura (D32).
5. **Consultas reproduzem a superfície renderizada** (D20).
6. **Geração incremental**: alterar um parâmetro atualiza só os subsistemas afetados.
7. **Agrupamento espacial**: terreno, vegetação, prédios e demais objetos organizados por chunk.
8. **Otimização orientada a métricas**: medir draw calls, tempo de geração, memória e FPS antes de otimizar.
9. **Parâmetros separados dos algoritmos**: esquema de parâmetros próprio, sem valores de UI espalhados.
10. **Qualidade das estradas tem prioridade sobre quantidade de vegetação.**
11. **Presets mudam só o visual**: a física e os dados do terreno perto do carro são idênticos em todos os presets.
12. **Não escolher tecnologia mais complexa sem identificar o problema que ela resolve.**
13. **UI e engine só se comunicam pelo contrato `WorldHost`**: comandos e estado serializáveis, sem objetos do Babylon na interface (§14).
14. **Nenhuma atualização de estado do React por frame**: métricas chegam em baixa frequência.
15. **Modelo de dados completo, implementação incremental**: estruturas que são caras de mudar depois (grafo viário, camadas de superfície, versionamento) nascem completas, mesmo que a v1 só use parte delas.

---

## 3. Subsistemas

### 3.1 Responsabilidades

| Subsistema | Responsabilidade |
| --- | --- |
| World Configuration | Seed, parâmetros, regras de geração, versionamento |
| World Data | Heightmaps, SurfaceMap, regiões, grafo viário, ocupação |
| Terrain Generator | Relevo, biomas, materiais |
| Road Generator | Planejamento hierárquico, grafo, traçados, junções, geometria, adaptação do terreno |
| City Generator | Sítios, ruas, lotes, WFC |
| Environment Generator | Vegetação, rochas, objetos |
| Rendering System | Chunks, CDLOD, instancing, shaders, culling |
| Physics / Query System | `querySurface`, veículo, colisão do carro com obstáculos |
| Debug Tools | Overlay de métricas, minimapa por camadas, map viewer (§15) |
| UI (React) | Painel, HUD, métricas e telas; só consome o `WorldHost` (§14) |

### 3.2 Ordem de geração (dependências)

1. Configuração (seed, parâmetros).
2. Terreno base (heightmap, máscaras de bioma, inclinação).
3. **Planejamento macro** (macrorregiões: sítios de cidades, nós de rodovia).
4. **Planejamento local** (regiões locais: estradas secundárias, saídas).
5. Splines dos segmentos e geometria das junções.
6. Cidades.
7. Adaptação final do terreno (cortes, aterros, plataformas, rebaixo sob a estrada).
8. Mapas de superfície.
9. Vegetação e objetos.
10. Renderização e física.
11. Trânsito.

Em mundo infinito, cada etapa roda **por região/chunk**, não no mundo inteiro (§7).

---

## 4. Estrutura do repositório e regras de dependência

### 4.1 Estrutura

Repositório e projeto Vite **únicos**, divididos por pastas com aliases de TypeScript (`@core/*`, `@engine/*` etc.).

```
src/
  core/                 # TS puro, sem DOM, React ou Babylon
    math/               # hash, PRNG, matemática determinística (§5)
    params/             # esquema ParamDef, presets, validação, serialização, migrações, avisos, store
    generation/
      terrain/          # ruído, biomas, SurfaceMap
      roads/            # grafo, planejamento macro/local, A*, splines, junções
      cities/           # sítio, malha viária, lotes, WFC
      vegetation/
    query/              # querySurface (terreno + estrada, yHint)
  contracts/            # WorldCommand, HostState, Metrics, WorldHost (sem DOM)
  workers/              # entradas dos Workers + protocolo de mensagens
  engine/               # implementa WorldHost
    host/               # ciclo de vida, attach/detach, estado
    streaming/          # filas (regional, chunks, commit), cache, LRU
    render/             # terreno (CDLOD), estradas, instâncias, materiais, shaders
    physics/            # veículo, colisão, passo fixo + interpolação
    input/
    camera/
    debug/              # overlays 3D (bordas de chunk, cores de LOD)
    audio/              # (desejável) áudio simples
  ui/                   # React: só conhece contracts e core/params
    panel/
    hud/
    screens/
    debug-overlay/      # métricas + minimapa (reutiliza tools/map-viewer/draw)
  app/                  # composição: cria o host e injeta na UI; main.tsx
tools/
  map-viewer/           # página 2D que usa só o core (draw/ é compartilhado)
  assets/               # pipeline de assets: LODs (gltfpack/Blender), impostores, KTX2, validação
  asset-review/         # página de revisão de LODs (ver ASSETS.md §4.4)
assets-src/             # fontes em alta + manifestos *.asset.json (Git LFS; fora do deploy)
tests/
  golden/               # hashes por seed + generatorVersion
  e2e/                  # Playwright (Chromium + Firefox)
public/
  assets/               # GLB, KTX2
  _headers              # COOP/COEP (Cloudflare Pages)
docs/
  devlog/               # entradas para posts (LinkedIn)
```

### 4.2 Regras de dependência

```
 ┌──────────┐        comandos         ┌──────────────────────┐
 │   ui     │ ──────────────────────► │  engine              │
 │ (React)  │                         │  (Babylon, Workers,  │
 │          │ ◄────────────────────── │   física, entrada)   │
 └────┬─────┘     estado / métricas   └──────────┬───────────┘
      │                                          │
      └────────►  contracts (tipos)  ◄───────────┘
                        ▲
                   core (TS puro)

 app: compõe os dois (cria o host e o injeta na UI)
```

- `ui` **não importa** `@babylonjs/*`, Havok nem `engine`.
- `engine` **não importa** `react` nem `ui`.
- `core` e `contracts` não dependem de DOM, React ou Babylon.
- `ui` importa de `core` **apenas `core/params`**, nunca `core/generation`, para o bundle da interface não carregar algoritmos de geração.
- `workers` importa `core` e `contracts`, nunca `engine` nem `ui`.
- `tools/map-viewer` importa só `core`.
- Só `app` conhece os dois lados e injeta o `WorldHost` na UI (por contexto do React).
- As regras são verificadas por **`eslint-plugin-boundaries`** (ou `dependency-cruiser`) no CI **[a validar]**.

---

## 5. Determinismo

A especificação do ECMAScript **não garante** resultados idênticos entre engines para `Math.sin`, `cos`, `tan`, `pow`, `exp`, `log` e similares. Por isso, o `core/generation` segue regras estritas (D28):

### 5.1 Regras

- **Hash e PRNG só com inteiros**: `Math.imul`, operações de bits e `>>> 0` (PCG32, xxHash32 ou Murmur3). Proibido o hash estilo GLSL `fract(sin(x) * 43758.5453)`.
- **Funções transcendentais nativas proibidas** em `core/generation` e `core/query`. Quando necessárias, usar implementações próprias em `core/math` (polinômios com operações básicas). Permitidos: `+ − × ÷`, `Math.sqrt`, `Math.fround`, `Math.floor`, `Math.abs`, `Math.min/max`, todos exatos em IEEE 754.
- Verificado por lint (`no-restricted-properties` em `Math.sin` etc. dentro dessas pastas).
- **Ordem de avaliação fixa**: somas sempre na mesma ordem; nada que dependa da ordem de chegada de mensagens dos Workers.
- **A\***: desempate determinístico na fila de prioridade (por exemplo, por custo, depois por índice da célula); nunca depender da ordem de inserção.
- **Otimizações iterativas** (relaxamento da spline, WFC): número fixo de iterações; **nunca** parada por tempo. Backtracking com ordem determinística.
- **Sem `Math.random()`, `Date.now()` ou `performance.now()`** na geração.
- Amostras calculadas em coordenadas inteiras de malha e convertidas para metros uma única vez.
- Resultados gravados em `Float32Array` via conversão padrão (equivalente a `Math.fround`), que é determinística.

### 5.2 Seeds

```ts
type Seed = number;                       // uint32 (0 … 2^32 − 1)

interface WorldSeeds {
  terrain: Seed;
  roads: Seed;
  cities: Seed;
  vegetation: Seed;
  traffic: Seed;
}
```

- Seed principal em `uint32`. Seeds em texto são convertidas com **FNV-1a 32 bits** sobre os bytes UTF-8.
- Na URL, a seed é escrita em **base36**.
- Seeds de subsistema: `hash32(seedPrincipal, tagDoSubsistema)` (D12: mudar um subsistema não altera os outros).
- Seed de região: `hash32(seedDoSubsistema, regionX | 0, regionZ | 0)`, funcionando com coordenadas negativas (`Math.imul`, `>>> 0` no final).

### 5.3 Versionamento do gerador e do esquema

```ts
interface WorldConfig {
  generatorVersion: number;     // muda quando qualquer algoritmo de geração muda o resultado
  paramsSchemaVersion: number;  // muda quando parâmetros são adicionados, removidos ou renomeados
  seed: Seed;
  parameters: ParamValues;
}
```

- **`generatorVersion` só identifica** (D35): um link antigo abre com aviso ("criado com a v3; versão atual: v5; o mundo pode diferir"). O código de versões antigas **não** é mantido.
- **`paramsSchemaVersion`** tem **funções de migração** encadeadas (`v1 → v2 → …`) em `core/params`, para links antigos continuarem abrindo mesmo quando o esquema muda.
- Golden tests garantem que toda mudança de resultado incremente o `generatorVersion` ([DEV_GUIDE §4.1](DEV_GUIDE.md#41-golden-tests)).

---

## 6. Contrato de dados do mundo

### 6.1 Convenções

- **1 unidade = 1 metro.**
- **Y+ para cima, Z+ é a profundidade**, sistema de coordenadas à esquerda (padrão do BabylonJS). Conferir a orientação dos modelos glTF na importação.
- Coordenadas de chunk **inteiras** (`cx, cz`) mais posição local, em vez de coordenadas globais gigantes em `float32`.
- No `core`, coordenadas globais são `number` (`float64`), com precisão submilimétrica em milhões de metros. O problema de precisão está na GPU e em buffers `float32`, tratado pelo floating origin nativo (§7.2). O **alcance utilizável do mundo** será definido e documentado (questão em aberto).

### 6.2 Chunk de dados

| Item | Valor |
| --- | --- |
| Tamanho | **128 m × 128 m** |
| Amostras | 129 × 129 (espaçamento de 1 m) |
| Tipo | `Float32Array` (~65 KiB) |
| Indexação | `h[iz * 129 + ix]`, com `ix` em +X e `iz` em +Z; origem no canto mínimo do chunk |
| Bordas | Amostras da borda duplicadas entre vizinhos |
| Margem | 1 amostra extra na geração, para cálculo de normais |

Regras de consistência:

- O ruído é **função pura de coordenadas de mundo**, sem estado global, para que chunks vizinhos gerados separadamente coincidam.
- **Triangulação e interpolação**: uma única diagonal fixa, a mesma na malha visual e na consulta. A altura consultada é obtida por **interpolação baricêntrica nos mesmos triângulos** (não bilinear, que gera outra superfície). A normal vem dos mesmos triângulos ou das normais visuais.

### 6.3 Mapas e consultas

| Dado | Representação |
| --- | --- |
| `HeightMap` | `Float32`, por chunk |
| `SurfaceMap` | 1 byte por amostra (índice para tabela de superfícies) |
| `SlopeMap` / normais | Derivados do heightmap (sob demanda ou em cache) |
| Biomas | Máscaras contínuas (pesos), não regiões rígidas |

```ts
enum SurfaceType { Grass, Dirt, Rock, Sand, Asphalt, Concrete }

interface SurfaceSample {
  height: number;
  normal: Vec3;
  slope: number;
  surface: SurfaceType;
  biome: BiomeWeights;
  roadSegment?: RoadSegmentId;   // presente se o ponto está sobre uma estrada
  layer: number;                 // 0 = solo; > 0 = estrutura elevada (futuro: pontes/viadutos)
}

querySurface(x: number, z: number, yHint?: number): SurfaceSample
querySurfaceLocal(chunkX: number, chunkZ: number, localX: number, localZ: number, yHint?: number): SurfaceSample
```

**Seleção de camada (`yHint`)** — preparada para pontes e viadutos (D31):

- Candidatos em `(x, z)`: o terreno e todas as superfícies de estrada que cobrem o ponto.
- Com `yHint`: retorna a superfície **mais alta cujo topo está abaixo de `yHint + tolerância`** (tolerância inicial de 0,5 m **[a validar]**). As rodas passam a posição da própria sonda.
- Sem `yHint`: retorna a superfície mais alta (uso: posicionar o carro no spawn, colocar objetos).
- Na v1 só existe a camada 0, mas a assinatura e a seleção já existem e são testadas.

**Prioridade dentro da camada 0:**

1. Se o ponto está sobre uma **estrada**, altura, banking e superfície vêm da **mesma discretização usada para gerar a malha da estrada** (estações da spline, largura e banking da seção transversal), e não da grade de 1 m.
2. Caso contrário, altura vem do heightmap (interpolação baricêntrica) e a superfície vem do `SurfaceMap`.

**Regra geral**: a triangulação e a interpolação usadas pela consulta devem reproduzir a **superfície geométrica efetivamente renderizada**, tanto no terreno quanto nas estradas.

`querySurface` recebe coordenadas globais em `float64`. `querySurfaceLocal` é o caminho rápido para uso interno da engine e **não aloca** (escreve num objeto de saída reutilizado; ver regras de GC no [DEV_GUIDE §3.2](DEV_GUIDE.md#32-disciplina-de-memória-e-gc)).

### 6.4 Cache

- Cada subsistema tem um `generationVersion` de execução; trabalhos enviados aos Workers carregam a versão e **resultados com versão antiga são descartados**.
- Chave de cache: `(subsistema, chunk/região, hash dos parâmetros dos quais o subsistema depende)`.
- Alterar um parâmetro invalida só as entradas cujo hash mudou (por exemplo, densidade de vegetação não invalida terreno).
- Remoção por LRU.

---

## 7. Streaming, mundo infinito e LOD

### 7.1 Ponto de foco

O streaming e o LOD dependem de um **ponto de foco**, e não da câmera de renderização (D13).

- Padrão: o carro de referência.
- No modo editor: o alvo da câmera aérea.
- Debug: **"congelar foco do LOD"**, que permite voar com a câmera aérea e ver o LOD, as bordas dos chunks e o carregamento como o carro os enxerga.

### 7.2 Orçamento de streaming (225–250 km/h = 62–70 m/s)

- Um chunk de 128 m é cruzado em ~2 s.
- **Lookahead de chunks**: 3–5 s, ou seja, ~200–350 m à frente.
- **Duas filas de geração** (D29):
  - **Fila regional** (planejamento macro/local, splines, cidades) com **lookahead maior** (vários quilômetros), para que uma região já esteja planejada muito antes de o carro chegar. Objetivo: mitigar ao máximo o pico ao entrar numa região nova.
  - **Fila de chunks** (heightmap final, SurfaceMap, instâncias), que depende da fila regional.
- Ambas são **priorizadas pela direção do movimento**, não só por distância radial; trabalhos que ficaram para trás são cancelados.
- O raio carregado cobre até ~8 km de visibilidade com níveis de LOD cada vez mais grosseiros, **com estradas resolvidas em todo esse raio**.
- **Floating origin nativo do Babylon**: `useLargeWorldRendering` no engine liga matrizes de alta precisão e o `floatingOriginMode` nas cenas. Testar na Fase 0 o **vertex shader customizado** de terreno, já que a documentação lista como automáticos só os materiais padrão, PBR, Node e as sombras.
- **Fila de commit na thread da engine**: criação de malhas, upload de buffers e criação de colisores têm **orçamento de tempo por frame**; chunks prontos são integrados aos poucos.
- **Pool de 1 a 3 Workers**: `min(3, max(1, (hardwareConcurrency || 4) − 2))`, ajustado por benchmark, com descarte de trabalho obsoleto.

### 7.3 LOD do terreno: CDLOD

Técnica: **CDLOD** (Continuous Distance-Dependent Level of Detail, Strugar 2010) (D36). Geometry clipmaps e chunked LOD/ROAM foram descartados (culling e streaming por chunk mais difíceis, ou mais trabalho na CPU).

Quadtree com **grade constante por nó** (129 vértices por lado), dobrando de tamanho a cada nível:

| Nível | Tamanho do nó | Espaçamento |
| --- | --- | --- |
| 0 | 128 m | 1 m |
| 1 | 256 m | 2 m |
| 2 | 512 m | 4 m |
| 3 | 1 km | 8 m |
| … | … | … |
| 6 | ~8 km | 64 m |

- Uma **malha-grade reutilizada** por todos os nós; a altura vem de uma **textura de heightmap** lida no vertex shader por `texelFetch` (sem filtragem linear: `R32F` não tem filtragem linear garantida em WebGL2 sem extensão). Considerar **texture array** com as alturas dos nós, para reduzir bindings e uploads.
- **Morph contínuo** entre níveis no shader (geomorphing) contra pop-in; **skirts** contra rachaduras.
- **A zona de morph do LOD0 nunca alcança o raio físico** (carro + lookahead): dentro desse raio, a superfície visual é exatamente o LOD0 sem morph, igual à consulta.
- **LOD do gerador**: existe **uma única função de altura**. Nós distantes avaliam a mesma função com **corte de oitavas pelo limite de Nyquist** do espaçamento do nó. A física usa sempre o LOD0.
- Presets reduzem a grade por nó (65 ou 33) **só nos níveis distantes**.
- Alterar um parâmetro de relevo vira atualizar texturas, não reconstruir malhas.

### 7.4 LOD de objetos

- **LOD discreto por chunk** (LOD0, LOD1, LOD2) com Thin Instances (Thin Instances não fazem LOD por instância).
- **Crossfade por dithering** entre níveis.
- **Impostores octaédricos** para árvores e objetos distantes (textura com o objeto visto de vários ângulos).
- **Geometria mesclada por quarteirão** para cidades distantes.
- **Instâncias acompanham o LOD do terreno**: o vertex shader da instância lê a **mesma textura de altura do nó atual** e ajusta o Y, para objetos não flutuarem nem afundarem sobre terreno grosseiro. (Não viola o princípio 4: a altura lida existe na CPU.)

### 7.5 Esconder o pop-in (em ordem de prioridade)

1. Lookahead e filas priorizadas pela direção.
2. Morph contínuo (CDLOD).
3. Fade por dithering em vegetação e instâncias.
4. Neblina atmosférica.
5. **Curvatura do mundo** (efeito visual): no vertex shader, `drop = k · d²`. Aplicar em **todos os materiais** (terreno, instâncias, céu, sombras) e aumentar os bounding volumes. **Slider** com padrão baixo e valor próprio (provavelmente zero) na câmera aérea. Por ser efeito puramente visual dependente da câmera, não afeta a física.

---

## 8. Terreno

### 8.1 Camadas

| Escala | Função | Técnicas |
| --- | --- | --- |
| Macro | Estrutura geográfica (montanhas, planícies, vales, mesas, transições) | Ruído de baixa frequência, máscaras regionais, distorções |
| Meso | Personalidade do relevo (encostas, cristas) | fBm, ridged multifractal, domain warping |
| Micro | Detalhes | Ruído de alta frequência **na CPU** (vai para o heightmap); no shader, **só normal map e texturas de detalhe** |

### 8.2 Biomas

- Máscaras **contínuas**, sem fronteiras rígidas (por exemplo, 70% montanha, 20% planície, 10% deserto).
- Variáveis auxiliares: altitude, inclinação, temperatura e umidade simuladas.
- Regras determinísticas (vegetação na base, rocha nas encostas, neve nos pontos altos).
- **Erosão fica para uma segunda etapa.**

### 8.3 Materiais

- Mistura de texturas por máscaras (splat), com o menor custo possível nos presets baixos.
- **Texture arrays** em vez de atlas (sem vazamento entre tiles e problemas de mipmap).
- O splat também carrega a **estrada distante** (§9.7).

---

## 9. Estradas

### 9.1 Premissas de design

- A estrada segue o relevo: sem curvas aleatórias coladas sobre o terreno.
- A velocidade do jogador **não** altera a geração (D7). A velocidade é um **parâmetro do mundo**: **velocidade de projeto** por trecho/curva, determinística pela seed.
- O **ritmo** da estrada é projetado: retas rápidas, zona de frenagem, trecho técnico.

### 9.2 Geometria e física da estrada

Raio mínimo de curva feita sem frear: `R ≈ v² / (μ · g)` (com μ ≈ 1).

| Velocidade | Raio mínimo aproximado |
| --- | --- |
| 60 km/h | ~30 m |
| 100 km/h | ~80 m |
| 225 km/h | ~400 m |
| 250 km/h | ~490 m |

Distância de frenagem: `d = (vi² − vf²) / (2a)`. Com ~1 g: de 250 km/h até parar, ~250 m; de 250 para 80 km/h, ~220 m.

Distinguir quatro velocidades: **máxima do veículo**, **de projeto do trecho**, **adequada à curva** e **de entrada/saída da curva**. μ ≈ 1 é simplificação para asfalto com boa aderência; os cálculos são **limites iniciais de projeto**, não o modelo físico do veículo.

- Antes de uma curva lenta, garantir **distância de frenagem** e **visibilidade** da curva desde o ponto de frenagem.
- **Classes de estrada**: `highway` (rodovia, suave e larga), `secondary`, `touge` (serpentina, hairpins), `urban`, `ramp` (saídas e acessos).
- **Inclinação máxima** (grade) como mecânica de design: em encostas íngremes, força serpentinas e hairpins.
- Variedade: curvas longas e suaves, curvas em S, hairpins, curvas fechadas, retas, mudanças de altitude e **banking**.

### 9.3 Rede hierárquica

Para resolver estradas até a distância de renderização (~8 km de raio, ~200 km²) sem custo proibitivo (D29):

| Nível | Tamanho da célula | Define |
| --- | --- | --- |
| **Macrorregião** | ~4–8 km **[a definir na Fase 2]** | Sítios e tamanho das cidades, nós de rodovia, traçado das rodovias |
| **Região local** | ~1 km **[a definir na Fase 2]** | Estradas secundárias, touge, saídas e acessos |

- Cada nível decide por hash da seed da região (§5.2), consultando só o terreno base (e o nível superior).
- **A spline de um segmento é a mesma em qualquer distância**: calculada uma vez por `RoadSegmentId`, com A\* sobre o terreno base **reduzido (8–16 m)**. Com a distância muda apenas a **resolução da malha e do entalhe**, nunca o traçado.
- Resultados regionais ficam em cache (são pequenos: grafo + pontos de controle).

### 9.4 Grafo viário

O modelo de dados completo existe **desde a Fase 2**, mesmo que a geometria de alguns tipos de nó só venha depois (D30).

```ts
type RoadClass = 'highway' | 'secondary' | 'touge' | 'urban' | 'ramp';

type JunctionKind =
  | 'continuation'   // grau 2: emenda entre segmentos
  | 't'              // T no mesmo nível
  | 'cross'          // X no mesmo nível
  | 'roundabout'     // rotatória
  | 'rampSplit'      // saída de rodovia (divergência)
  | 'rampMerge'      // acesso à rodovia (convergência)
  | 'interchange';   // trevo/viaduto (futuro: exige layer > 0)

interface RoadNode {
  id: RoadNodeId;                 // determinístico: (nível, regionX, regionZ, índice)
  position: Vec3d;                // float64
  kind: JunctionKind;
  heading: number;                // direção fixa: garante continuidade de tangente entre segmentos
  segments: RoadSegmentId[];
}

interface RoadSegment {
  id: RoadSegmentId;              // determinístico: { from: RoadNodeId, to: RoadNodeId, index }
  from: RoadNodeId;
  to: RoadNodeId;
  roadClass: RoadClass;
  lanes: number;
  width: number;
  designSpeed: number;
  layer: number;                  // 0 = solo; > 0 = elevado (futuro: pontes/viadutos)
}
```

Entrega da geometria por tipo de nó:

| Tipo de nó | Fase |
| --- | --- |
| `continuation`, `t`, `cross` (mesmo nível) | Fase 2 |
| Junções urbanas, `rampSplit`, `rampMerge` (saídas no mesmo nível, ligando rodovias a cidades) | Fase 3 |
| `roundabout` | Fase 5 |
| `interchange` (trevos), viadutos e pontes | Futuro (API preparada: `layer`, `yHint`) |

Até um tipo ter geometria própria, o planejador **não o gera** (o gerador só emite tipos suportados pela versão).

### 9.5 Algoritmo de traçado

1. **Planejamento macro e local** (§9.3).
2. **Rede de estradas** liga os nós de regiões vizinhas, respeitando os tipos suportados.
3. **Caminho**: A\* numa versão reduzida do terreno, **só dentro de um corredor** entre dois nós.
   - Custo: `C = w_d·C_d + w_s·C_s + w_c·C_c + w_b·C_b` (distância, inclinação, mudança de direção, regiões inadequadas).
   - O A\* simples não penaliza curvatura; usa-se **A\* grosseiro seguido de otimização da spline** (relaxamento dos pontos de controle contra limites de curvatura e inclinação), com número fixo de iterações (§5.1).
4. **Suavização**: Catmull-Rom ou Bézier, reamostragem por distância, curvatura (`κ = 1/R`), limites de inclinação, tangente nos nós igual ao `heading` do nó.
5. **Geometria**: faixa seguindo a spline (posição, direção, vetor lateral, altura, banking, largura, UVs) + malha das junções.
6. **Adaptação do terreno**: cortes, aterros e **rebaixo sob a pista** (§9.7).
7. A altura/superfície de estrada em `querySurface` vem da spline (§6.3).

Decoração (acostamento, marcas, barreiras, placas, postes) fica para depois.

### 9.6 Em mundo infinito

- O terreno final de um chunk é função de: **ruído base + splines de estrada próximas + plataformas de cidade próximas**. As emendas casam sem coordenação entre chunks.
- Cada segmento tem **identidade determinística** independente dos chunks que o consultam: o mesmo segmento gera sempre a mesma spline.
- **Halo de dependência espacial**: ao gerar um chunk, consultar também as regiões vizinhas cujas estradas e plataformas alcancem o chunk.
- Tamanho das regiões e dos corredores: **a definir** na Fase 2.

### 9.7 Renderização da estrada e z-fighting

Combinação escolhida pelo melhor custo-benefício (D40):

1. **Plano near da câmera afastado** (0,3–0,5 m em vez de 0,1 m): custo zero, maior ganho de precisão de profundidade.
2. **Terreno rebaixado sob a pista** (~5–10 cm na área da estrada, em todos os níveis de LOD), como parte do corte e aterro.
3. **Depth bias pequeno** apenas no material da estrada.
4. **Estrada distante como splat**: a partir de certa distância, a estrada deixa de ser malha e vira cor/material na textura do terreno. Elimina z-fighting e draw calls à distância.

Evitar **logarithmic depth buffer** (escreve profundidade no fragment shader, desliga o early-z e custa caro em GPU fraca).

---

## 10. Cidades

### 10.1 Princípio

Usar WFC para **preencher** partes de uma cidade cuja estrutura já foi planejada, não para gerar a cidade inteira. WFC resolve restrições locais, mas não garante propriedades globais como conectividade.

### 10.2 Etapas

1. **Escolha do sítio** (na macrorregião): inclinação, área, proximidade de rodovias, altitude, bioma, espaço de expansão.
2. **Malha viária**: grid, radial, orgânico ou híbrido; as ruas entram no **mesmo grafo viário** (classe `urban`).
3. **Conexão com a rede**: saídas (`rampSplit`/`rampMerge`) ou junções no mesmo nível.
4. **Quadras e lotes**.
5. **WFC** sobre os lotes: módulos (residências, comércio, prédios altos, galpões, estacionamentos, praças, áreas verdes, construções especiais), com pesos por tipo de zona. Começar com **tiles 2D**; evoluir para módulos 3D e fachadas.
6. **Adaptação do terreno** (plataformas, nivelamento de ruas).
7. **Colisores simplificados.**

### 10.3 Em mundo infinito

A cidade é gerada **inteira por região** (ou com condições de contorno fixas nas bordas), e não chunk por chunk.

### 10.4 Colisão

- Box collider para edifícios retangulares, convex hull para formas irregulares, shapes compostas quando necessário.
- Agrupar colisores por quarteirão ou região, conforme medição.
- Esses volumes alimentam o sistema de colisão do carro (§12.2).

---

## 11. Objetos, vegetação e assets

### 11.1 Instancing

- **Thin Instances** para objetos estáticos, agrupados **por modelo, por nível de LOD e por chunk**.
- O culling é por grupo; os grupos são espaciais (nunca um único buffer gigante).
- Variação visual por **atributo de instância** (ID de textura), com texture array ou atlas.
- Prédios: instancing por modelo inicialmente; depois geometria modular e/ou procedural.
- Trânsito usa instâncias tradicionais (objetos que se movem).

### 11.2 Assets

- A estética não é low-poly, mas o projeto **não depende** de modelos pesados: os modelos podem ser bastante simplificados para atingir as metas de desempenho.
- Cada asset tem **cadeia de LOD** (§7.4); LOD0 só nos primeiros ~100–150 m.
- KTX2 + GLB comprimido; fontes, licenças, orçamentos e pipeline em [ASSETS](ASSETS.md).

### 11.3 Vegetação

| Distância | Representação |
| --- | --- |
| Próxima | Modelos detalhados |
| Média | Modelos simplificados |
| Distante | Impostores octaédricos |
| Muito distante | Agregada (cor no terreno) ou ausente |

Distribuição por densidade, a partir dos mapas de bioma e inclinação; regeneração só do chunk afetado.

---

## 12. Física e veículo

### 12.1 Terreno

- O carro **não depende do collider do Havok para o chão**: usa sondas de roda contra `querySurface(x, z, yHint)` (altura + normal + superfície).
- Primeira versão: **teste vertical** (altura sob a roda + normal).
- **Passo fixo com acumulador** e limite de substeps por frame (evita a espiral da morte). Testar **60 Hz e 120 Hz**.
- **Interpolação de renderização** (D33): o estado visual do carro e da câmera é interpolado entre os dois últimos passos de física (`alpha = acumulador / dt`). Sem isso, física a 60 Hz em monitor de 144 Hz gera tremido visível.
- **Normais facetadas** do terreno de 1 m podem causar tremido na direção fora da estrada: testar normais suavizadas **só para a física** na Fase 0b (a estrada já é suave, pois vem da spline).
- Heightfield do Havok só como **linha de base de comparação**. Assumir que a shape precisa ser **recriada** quando os dados mudam **[a validar]**.

### 12.2 Colisão do carro com obstáculos

O carro não é um corpo do Havok, então o Havok não o impede de atravessar prédios.

- **Alternativa B (padrão): sistema próprio.** Hash espacial dos obstáculos próximos (raio de pelo menos 3 s de lookahead), broadphase por AABB, OBB para prédios, **volume do carro varrido** (swept) e raycasts auxiliares. Resposta de colisão simples (estilo arcade).
- **Alternativa A: carro como `PhysicsBody` do Havok**, com o controlador próprio aplicando forças.
- **Decisão na Fase 0c.** Se a B vencer, o Havok fica só para props soltos ou sai da v1.

Deslocamento por atualização a 250 km/h (~69,4 m/s):

| Frequência | Deslocamento |
| --- | --- |
| 60 Hz | 1,16 m |
| 120 Hz | 0,58 m |
| 240 Hz | 0,29 m |

Não há confirmação de interface pública para CCD ou shape sweep no Havok V2 do Babylon **[a validar]**. Grama e flores sem colisão; árvores grandes com colisores simplificados.

### 12.3 Superfície e aderência

Cada roda consulta `querySurface` e recebe um coeficiente de aderência conforme o tipo de superfície (insumo para o modelo de pneu futuro).

### 12.4 Trânsito

- Veículos **cinemáticos** seguindo as splines: `s(t) = s₀ + v·t`, deslocamento lateral por faixa, distância de segurança.
- Sem pathfinding em tempo de execução; nas junções, escolha determinística de saída.
- Colisor só para interação com o veículo de teste.

---

## 13. Parâmetros e qualidade

### 13.1 Categorias

| Categoria | Parâmetros principais |
| --- | --- |
| Geral | Seed, regenerar |
| Terreno | Altitude, montanhas, planícies, erosão (futuro) |
| Biomas | Distribuição, intensidade, transições |
| Estradas | Densidade da rede, largura, curvas, inclinação, velocidade de projeto (mín./máx.), fração de curvas lentas, comprimento das retas |
| Cidades | Quantidade, densidade, estilo urbano |
| Vegetação | Densidade, tipos, distribuição |
| Trânsito | Ativar/desativar, quantidade, velocidade |
| Renderização | LOD, distância, qualidade, curvatura do mundo |
| Áudio | Volume (desejável) |

### 13.2 Esquema de parâmetros

```ts
interface ParamDef {
  id: string;
  label: string;
  description?: string;
  group: string;
  kind: 'slider' | 'toggle' | 'select' | 'seed';
  min?: number; max?: number; step?: number; unit?: string; options?: string[];
  default: number | boolean | string;
  affects: SubsystemId[];                 // grafo de dependências
  updateMode: 'immediate' | 'onRelease';  // barato vs. custoso
  affectsPhysicalGeometry?: boolean;      // bloqueado ou com transição no modo exploração
  cost: { cpu: Level; gpu: Level; memory: Level; regen: Level };
  warnAbove?: { low?: number; medium?: number; high?: number };
}
```

- **Atualização imediata** para propriedades visuais baratas; **ao soltar** para operações custosas (terreno, estradas, WFC).
- Pré-visualização em baixa resolução durante o arraste; versão completa ao soltar.
- O aviso de custo é derivado de `cost` e `warnAbove`, e conferido pelo painel de desempenho.

### 13.3 Presets de qualidade (valores iniciais, **[a validar]**)

| Parâmetro | Baixo | Médio | Alto |
| --- | --- | --- | --- |
| Alcance do quadtree | ~3 km | ~5 km | ~8 km |
| Grade por nó distante | 33 | 65 | 129 |
| Grade por nó LOD0 | 129 | 129 | 129 |
| Triângulos visíveis | ~500 mil | ~1,5 milhão | ~3 milhões |
| Memória por aba | ~700 MB | ~1,2 GB | ~2 GB |
| VRAM (estimada) | — | — | ≤ ~1,5 GB |
| Vegetação | Mínima | Média | Alta |
| Sombras | Desligadas | Simples | Completas (cascatas com distância limitada) |
| Escala de resolução | Reduzida | Normal | Normal |

- O alcance das estradas acompanha o alcance do quadtree do preset.
- Preset inicial escolhido por **benchmark curto de runtime**, não pelo nome da GPU.
- Detectar **renderização por software** e avisar o usuário.
- Em PCs sem GPU dedicada, o gargalo é o custo por pixel: escala de resolução, sem sombras, shader de terreno simples.
- O navegador **não mede VRAM**: manter **estimativa interna** (texturas, buffers, render targets, shadow maps). `performance.measureUserAgentSpecificMemory` só com feature detection, como métrica complementar.
- O cache não guarda indefinidamente dados de alta resolução: dados completos só perto do foco.

### 13.4 Edição com o carro em movimento

- **Modo editor**: regenera o terreno ao redor da câmera, sem exigir continuidade física.
- **Modo exploração**: parâmetros com `affectsPhysicalGeometry` ficam bloqueados enquanto o carro anda, ou são aplicados como **novo mundo** (reposicionando o carro) ou por transição controlada. Parâmetros visuais continuam imediatos.
- A UI mostra o modo atual e o motivo de um bloqueio (`mode` em `HostState`).

---

## 14. Interface e separação entre UI e engine

### 14.1 Contrato: protocolo e `WorldHost`

A engine implementa `WorldHost`; a UI só conhece essa interface. O **protocolo** (`WorldCommand`, `HostState`, `Metrics`) é serializável e independente de processo; o `WorldHost` **não conhece o DOM**.

```ts
// src/contracts
export type Phase = 'preview' | 'commit';

export type WorldCommand =
  | { type: 'setParam'; id: ParamId; value: ParamValue; phase: Phase }
  | { type: 'applyPreset'; preset: PresetId }            // 'low' | 'medium' | 'high' | 'auto'
  | { type: 'regenerate'; seed?: Seed }
  | { type: 'loadWorld'; config: WorldConfig }           // link compartilhado (já migrado)
  | { type: 'setCameraMode'; mode: 'car' | 'aerial' }
  | { type: 'setSessionMode'; mode: 'editor' | 'explore' }
  | { type: 'setDebugFlag'; flag: DebugFlag; value: boolean }
  | { type: 'setDebugLayer'; layer: DebugMapLayer; visible: boolean } // minimapa (§15)
  | { type: 'setTraffic'; enabled: boolean; count?: number };

// Baixa frequência.
export interface HostState {
  params: ParamValues;
  preset: PresetId;
  world: { generatorVersion: number; paramsSchemaVersion: number; seed: Seed; versionMismatch: boolean };
  capabilities: { webgl2: boolean; webgpu: boolean; softwareRendering: boolean; crossOriginIsolated: boolean };
  generation: Record<SubsystemId, {
    status: 'idle' | 'running' | 'stale' | 'error';
    progress: number;
    version: number;
  }>;
  warnings: ParamWarning[];
  cameraMode: 'car' | 'aerial';
  mode: 'editor' | 'explore';
  debug: Record<DebugFlag, boolean>;
  lifecycle: 'initializing' | 'ready' | 'contextLost' | 'unsupported' | 'error';
}

// Alta frequência: entregue a 5–10 Hz.
export interface Metrics {
  fps: number; frameMs: number; frameMsP99: number;
  drawCalls: number; instances: number; activeChunks: number; triangles: number;
  colliders: number;
  queues: { regional: number; chunks: number; commit: number };
  genMs: Record<SubsystemId, number>; physicsMs: number;
  memoryMB?: number; vramEstimateMB: number;
  carSpeedKmh: number; surfaceUnderCar: SurfaceType;
}

export interface WorldHost {
  dispatch(cmd: WorldCommand): void;
  getState(): HostState;
  subscribe(listener: () => void): () => void;          // compatível com useSyncExternalStore
  subscribeMetrics(listener: (m: Metrics) => void, hz?: number): () => void;
}
```

- Comandos, estado e métricas são **dados simples e serializáveis**. Nenhum objeto do Babylon cruza a fronteira.
- Novas funcionalidades entram como **novo comando** ou **novo campo de estado**, nunca como acesso direto à cena.
- O **canvas não faz parte do protocolo**:

```ts
// src/app: pode usar tipos do DOM
export interface AttachableWorldHost extends WorldHost {
  attach(canvas: HTMLCanvasElement): Promise<void>;  // idempotente; funciona de novo após detach/dispose
  detach(): void;
  dispose(): void;
}
```

Uma futura `WorkerWorldHost` reutiliza o mesmo protocolo; nela, `attach` transfere o canvas ao Worker (§14.7).

### 14.2 Fluxo de dados

- **Unidirecional**: UI → comando → host (atualiza estado e dispara regeneração) → novo estado → UI.
- O host atualiza o estado **de forma síncrona** em `dispatch`.
- `phase: 'preview'`: o host **coalesce** (só o último valor por frame) e aplica a pré-visualização barata. `phase: 'commit'`: dispara o trabalho custoso conforme o `updateMode`.
- **Alta frequência** (`Metrics`): `subscribeMetrics` a 5–10 Hz. **Nunca** `setState` por frame.
- Componentes assinam por **seletor**.

### 14.3 Parâmetros e painel gerado do esquema

- O esquema `ParamDef` vive em `core/params`. O painel é **gerado a partir do esquema**.
- Padrões, validação, presets, migrações de esquema e `evaluateWarnings(params, preset, amostraDeDesempenho)` são **funções puras em `core/params`**.
- O **host é o dono do estado dos parâmetros**.
- Serialização para URL em `core/params`, com validação por esquema (Zod é opcional) e migração por `paramsSchemaVersion`.
- Adicionar um parâmetro não deve exigir alterar componentes da UI.

### 14.4 Entrada e foco

- A entrada da cena é tratada pela **engine** (`InputController`), não pelo React.
- Eventos do painel **não chegam** à cena.
- Teclado vai para o elemento focado; o canvas tem foco explícito (`tabIndex`); `Esc` devolve o foco ao canvas.
- Atalhos de jogo ficam na engine (com o canvas focado); atalhos de interface (incluindo o do overlay de debug) ficam na UI e viram comandos.

### 14.5 Canvas e ciclo de vida

- `<WorldCanvas />` cria o `<canvas>`, chama `host.attach(canvas)` num efeito e `host.detach()` no cleanup. Não renderiza mais nada.
- O **host é criado em `app`, fora do React** (evita engine duplicada com StrictMode e HMR). `attach` idempotente; `detach` e `dispose` liberam tudo; reinicialização após descarte completo funciona.
- Redimensionamento: `ResizeObserver` no contêiner; o host chama `engine.resize()`.
- Perda de contexto, ausência de WebGL2 ou renderização por software: publicados em `lifecycle` e `capabilities`.

### 14.6 Bibliotecas

| Necessidade | Proposta | Observação |
| --- | --- | --- |
| Estado compartilhado | **Zustand** (`zustand/vanilla`) **ou** store próprio com `useSyncExternalStore` | Funciona fora do React |
| Componentes acessíveis | **Radix UI** | CSS Modules ou Tailwind a definir |
| Painel de desenvolvedor | Tweakpane ou lil-gui (opcional) e **Babylon Inspector** (sob demanda, só em desenvolvimento) | Fora do painel do produto |
| Validação e URL | **Zod** (opcional) | |
| RPC com Workers | **Comlink** (opcional) | |
| Gráficos de desempenho | Sparkline em canvas 2D próprio | |

**Evitar**: Babylon GUI para o painel; `react-babylonjs`; painéis feitos para React Three Fiber (Leva).

### 14.7 Evolução: engine em Worker (não agora)

Como o contrato é serializável, é possível mover a engine para um **Worker com `OffscreenCanvas`** no futuro. **Não fazer agora**: exige encaminhar a entrada, rodar o Havok no Worker e é mais difícil de depurar. Reavaliar só se o profiling mostrar que a UI atrapalha o frame time **[a validar]**.

---

## 15. Ferramentas de debug

### 15.1 Overlay de debug (tecla de atalho)

Uma tecla (por exemplo, `F3`) alterna um overlay com:

- **Métricas**: FPS, frame time (médio e p99), draw calls, triângulos, instâncias, colisores (hitboxes), chunks ativos, tamanho das filas, tempo de geração por subsistema, tempo de física, memória e VRAM estimadas.
- **Minimapa 2D** com camadas alternáveis (`DebugMapLayer`): altura, biomas, `SurfaceMap`, regiões macro e locais, grafo viário (por classe e tipo de nó), halos de dependência, chunks carregados e nível de LOD, posição do foco e lookahead.
- **Overlays 3D** desenhados pela engine (`setDebugFlag`): bordas de chunk, cores de LOD, colisores, congelar foco do LOD.

### 15.2 Map viewer (`tools/map-viewer`)

Página de desenvolvimento que usa **só o `core`**, sem Babylon: gera e desenha regiões arbitrárias com as mesmas camadas do minimapa. Serve para iterar nos algoritmos de terreno, estradas e cidades em segundos. O código de desenho (`tools/map-viewer/draw`) é **compartilhado** com o minimapa do overlay.

### 15.3 Gravação e reprodução de entrada

A engine grava a entrada do carro (por passo de física) e a reproduz de forma determinística, para testes de regressão da física e para reproduzir bugs.
