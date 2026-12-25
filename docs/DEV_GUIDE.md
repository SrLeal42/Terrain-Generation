# DEV_GUIDE — Fases, regras de código, testes e riscos

> Última atualização: 20/12/2026
> Status: planejamento (nenhum código escrito)
>
> A subdivisão das fases em tarefas será feita depois. Não há prazos; cada fase tem **critérios de conclusão** e **planos B**.
> Arquitetura e detalhes técnicos: [SPEC](SPEC.md). Decisões: [adr/README.md](adr/README.md).

---

## 1. Fases e critérios de conclusão

### Fase 0 — Contrato de dados e prova de viabilidade (prioridade máxima)

Projeto isolado, sem React: BabylonJS e, se necessário, Havok. É uma **prova de viabilidade técnica**, não a primeira funcionalidade do produto. Cada subfase tem critério próprio.

**Setup**
- [x] Repositório com a estrutura de pastas da [SPEC §4](SPEC.md#4-estrutura-do-repositório-e-regras-de-dependência), aliases, lint de fronteiras e lint de determinismo.
- [x] Versões fixadas (BabylonJS, Havok, Vite) e lockfile.
- [x] Deploy no Cloudflare Pages com `_headers` (COOP/COEP) e verificação de `crossOriginIsolated`.
- [x] `core/math`: hash32, PRNG, FNV-1a, codificação base36 da seed.
- [x] CI com Vitest e Playwright (Chromium + Firefox) desde o primeiro teste.

**0a. Representação e consulta do terreno**
- [ ] Heightmap 129 × 129, malha visual e `querySurface` com **interpolação baricêntrica**; normal; assinatura com `yHint` (só camada 0).
- [ ] Teste de bordas entre dois chunks e de continuidade entre níveis de LOD (função única com corte de oitavas por Nyquist).
- [ ] Textura `R32F`: criação, leitura no vertex shader (`texelFetch`), atualização e correspondência com o `Float32Array`; conferir as extensões reais do contexto WebGL2.
- [ ] Floating origin nativo (`useLargeWorldRendering`) com o vertex shader customizado.
- [ ] Primeiros golden tests e teste de determinismo entre navegadores.

**0b. Veículo simplificado**
- [ ] Quatro sondas de roda, mola e amortecedor, direção por teclado, **sem modelo de pneu**.
- [ ] Passo fixo com acumulador, a 60 e a 120 Hz, com limite de substeps e **interpolação de renderização**.
- [ ] Inclinação, normal, troca de superfície, estabilidade em diferentes velocidades; comparação entre normais facetadas e suavizadas para a física.
- [ ] Gravação e reprodução de entrada.

**0c. Colisões com obstáculos**
- [ ] Caixa representando o veículo; obstáculos pequenos e grandes; testes a 30, 60 e 70 m/s.
- [ ] Comparação entre colisão própria (volume varrido e raycasts), carro como corpo do Havok e a combinação dos dois.
- [ ] Verificar se existe CCD ou shape sweep utilizável no Havok V2 do Babylon.
- [ ] Teste do Heightfield do Havok (criar, alterar dados, recriar).

**0d. Streaming**
- [ ] Câmera livre a ~70 m/s, chunks gerados por Workers (pool de 1 a 3), fila priorizada, fila de commit por frame, carga e descarga, LOD simplificado.
- [ ] Medição de frame time, throughput de geração, memória e tempo de reconstrução de chunks.

**Extras**
- [ ] Benchmark WebGL2 × WebGPU no PC de referência.

**Critérios de conclusão**
- [ ] **Setup**: deploy funcionando com `crossOriginIsolated === true`; lints de fronteira e de determinismo ativos no CI.
- [ ] **0a**: altura e normal consultadas coincidem com a superfície visual (tolerância < 1 cm); consulta contínua entre chunks e entre níveis de LOD; hash de chunk **idêntico em Chromium e Firefox**; textura `R32F` coerente com o `Float32Array`.
- [ ] **0b**: carro estável em passo fixo, sem atravessar nem flutuar, subindo e descendo inclinações, a 60 e 120 Hz, sem tremido visual em monitor de alta frequência; reprodução de entrada determinística.
- [ ] **0c**: sem atravessamento de obstáculos nas velocidades e tamanhos testados; **decisão registrada** (ADR) entre colisão própria e Havok.
- [ ] **0d**: fly-through a ~70 m/s com p99 ≤ 16,7 ms no PC de referência e sem pop-in visível dentro do raio de neblina; throughput e reconstrução medidos e registrados.

### Fase 1 — Terreno

- [ ] Ruído em camadas (macro, meso, micro na CPU), biomas por máscaras, `SurfaceMap`.
- [ ] **CDLOD** completo com morph e skirts; LOD do gerador.
- [ ] Materiais (splat com texture arrays); esquema de parâmetros com `paramsSchemaVersion` e migrações; presets.
- [ ] Contrato `WorldHost`, `FakeWorldHost`, store de parâmetros, painel gerado do esquema, `<WorldCanvas />`.
- [ ] **Overlay de debug** (métricas + minimapa com camadas de terreno) e **map viewer**.
- [ ] Serialização da seed e parâmetros na URL.

**Critérios**
- [ ] Seeds e parâmetros diferentes produzem terrenos visualmente distintos e interessantes.
- [ ] Sem rachaduras nem pop-in perceptível nas transições de LOD.
- [ ] Recarga seletiva funcionando (alterar um parâmetro invalida só o necessário).
- [ ] 60 FPS no PC de referência no preset alto.
- [ ] A UI funciona com `FakeWorldHost`, sem Babylon; a engine roda sem React; o lint de fronteiras passa.
- [ ] Arrastar um slider durante o fly-through não causa re-render por frame nem aumenta o frame time de forma mensurável.
- [ ] Link com seed abre o mesmo mundo em Chromium e Firefox.

### Fase 2 — Estradas

**Primeira entrega da fase: benchmark de streaming com estradas procedurais.** Antes de refinar geometria e variedade, implementar o mínimo do planejamento macro/local + A\* + spline e medir, a ~70 m/s, o custo da fila regional, do halo e da entrada em regiões novas. É o maior risco técnico do projeto e deve aparecer cedo.

- [ ] Planejamento hierárquico (macrorregiões e regiões locais), corredores, A\* grosseiro + otimização da spline.
- [ ] **Grafo viário completo** (todos os `JunctionKind` no modelo), com geometria de `continuation`, `t` e `cross`.
- [ ] Velocidade de projeto, ritmo, distância de frenagem e visibilidade.
- [ ] Geometria, banking, corte e aterro, rebaixo sob a pista, altura e superfície de estrada em `querySurface`.
- [ ] Estrada distante como splat; depth bias e plano near ajustados.
- [ ] Identidade determinística dos segmentos e halo de dependência espacial.
- [ ] Estradas resolvidas em todo o alcance do preset.
- [ ] Camadas de estrada no minimapa e no map viewer.

**Critérios**
- [ ] Estradas **contínuas** entre chunks e determinísticas (incluindo entre navegadores).
- [ ] Curvatura e inclinação dentro dos limites da velocidade de projeto, verificados em N seeds por teste automatizado.
- [ ] Variedade de curvas e distância de frenagem respeitada antes de curvas lentas.
- [ ] Estrada sem flutuar, sem enterrar e sem z-fighting, perto e longe.
- [ ] Consulta de estrada coincide com a malha renderizada dentro da tolerância.
- [ ] O mesmo segmento gera a mesma spline independentemente do chunk que o consulta e da distância.
- [ ] Fly-through a ~70 m/s em rodovia com p99 dentro do orçamento; picos ao entrar em região nova medidos e mitigados.

- [ ] **Fase 2b (opcional, ligada ao projeto futuro):** protótipo do modelo de pneu e drift sobre a estrada real.

### Fase 3 — Cidades

- [ ] Escolha de sítio, malha viária urbana no grafo, lotes, WFC (tiles 2D), plataformas, colisores simplificados.
- [ ] Junções urbanas e saídas no mesmo nível (`rampSplit`, `rampMerge`) ligando rodovias a cidades.

**Critérios**
- [ ] Cidades **conectadas** à rede (por saídas ou junções) e internamente conectadas.
- [ ] Sem prédios em terreno inadequado; determinísticas por seed/região.
- [ ] Prédios não atravessáveis perto do carro, com colisores criados sob demanda.
- [ ] É possível dirigir rodovia → saída → cidade → outra estrada sem interrupção.

### Fase 4 — Instancing e otimização

- [ ] Thin Instances por modelo/LOD/chunk, cadeia de LOD dos assets, impostores octaédricos, KTX2.
- [ ] Pipeline de assets com geração automática de LODs, manifestos, `tools/asset-review` e verificação no CI ([ASSETS §4](ASSETS.md#4-pipeline)).
- [ ] Instâncias ajustadas à altura do nó do CDLOD.
- [ ] Culling espacial, vegetação por densidade, orçamentos por categoria.

**Critérios**
- [ ] Orçamentos de triângulos e memória dos presets respeitados.
- [ ] Sem queda de FPS ao atravessar regiões densas; draw calls dentro do orçamento medido.
- [ ] Nenhum objeto flutuando ou enterrado sobre terreno em LOD grosseiro.

### Fase 5 — Complementos

- [ ] Trânsito, rotatórias (`roundabout`), painel completo com avisos de custo, curvatura do mundo.
- [ ] Modos editor e exploração.
- [ ] Compartilhamento de mundo por URL com aviso de `generatorVersion` diferente.
- [ ] Áudio simples (desejável).
- [ ] Refinamento visual; WebGPU opcional, se os testes justificarem.

**Critérios**
- [ ] Aplicação funcional, interativa e apresentável como projeto independente.
- [ ] 30 FPS no preset baixo em máquina sem GPU dedicada.

### Futuro (API preparada)

- [ ] Trevos (`interchange`), viadutos e pontes (`layer > 0`, `yHint`).
- [ ] Engine em Worker com `OffscreenCanvas`.
- [ ] Rust/WASM nas rotinas que o profiling apontar.

---

## 2. Planos B

| Se falhar | Plano B |
| --- | --- |
| Setup: `crossOriginIsolated` inviável no Cloudflare Pages | Rodar sem `SharedArrayBuffer` (só `Transferable`); adiar threads WASM |
| 0a: textura `R32F` ou leitura no vertex shader | `R16`/`RG8` com escala e offset por nó |
| 0a: floating origin nativo com shader próprio | Rebase manual da origem (subtrair a origem da câmera nos uniforms) |
| 0a: determinismo entre navegadores | Isolar a função divergente e substituí-la em `core/math`; em último caso, gerar em WASM |
| 0b: carro instável a 60 Hz | 120 Hz; reduzir a rigidez; normais suavizadas para a física |
| 0c: colisão própria insuficiente | Havok para o carro (alternativa A) |
| 0d: p99 acima do orçamento | Menos workers; menor alcance; LOD distante com grade de 33; orçamento de commit menor; velocidade-alvo menor |
| Fase 2: planejamento até 8 km lento demais | Estradas locais só até N km; além disso, só rodovias da macrorregião |
| Fase 2: pico ao entrar em região nova | Lookahead regional maior; dividir o trabalho regional em etapas menores; regiões locais menores |
| Fase 2: z-fighting persistente | Distância de transição para splat menor; rebaixo maior sob a pista |
| Fase 3: WFC com contradições frequentes | Mais backtracking determinístico; conjunto de tiles menor; lotes pré-definidos |
| Fase 4: orçamento de triângulos estourado | Distâncias de LOD menores; impostores mais cedo; menos vegetação |

---

## 3. Regras de código

### 3.1 Determinismo

As regras completas estão na [SPEC §5](SPEC.md#5-determinismo). Resumo obrigatório para `core/generation` e `core/query`:

- Hash/PRNG só com inteiros (`Math.imul`, bits, `>>> 0`).
- Sem `Math.sin`, `cos`, `tan`, `pow`, `exp`, `log` nativos; usar `core/math`.
- Sem `Math.random()`, `Date.now()`, `performance.now()`.
- Desempate determinístico em filas de prioridade; iterações fixas; nada dependente de tempo ou da ordem de chegada de mensagens.
- Qualquer mudança que altere o resultado incrementa `generatorVersion` (verificado pelos golden tests).

### 3.2 Disciplina de memória e GC

Pausas de GC prejudicam o p99. Nos caminhos críticos (passo de física, `querySurface`/`querySurfaceLocal`, fila de commit, loop de render, geração de chunk):

- **Nenhuma alocação por frame ou por amostra**: sem `new Vector3()`, arrays literais, closures ou objetos temporários nos loops.
- Vetores e objetos de saída **reutilizados** (`TmpVectors` do Babylon, objetos de saída passados por parâmetro).
- Typed arrays pré-alocados e **pools** para buffers de chunk.
- Sem `Array.prototype.map/filter/forEach` em loops críticos; usar `for` indexado.
- Mensagens a Workers com `Transferable`, sem cópias.
- Verificar com o profiler de memória do navegador (alocações por frame próximas de zero em regime estável).

### 3.3 Fronteiras

- Respeitar as regras de dependência da [SPEC §4.2](SPEC.md#42-regras-de-dependência); o lint no CI é bloqueante.
- Nenhum tipo do Babylon em `contracts`, `core` ou `ui`.

### 3.4 Decisões

- Toda decisão arquitetural nova ou revisada vira um ADR em `docs/adr/` (ver [adr/README.md](adr/README.md)).

### 3.5 Devlog

- Marcos, problemas interessantes e métricas de antes/depois são registrados **na hora** em `docs/devlog/` (ver [devlog/README.md](devlog/README.md)), incluindo capturas de tela do "antes".

---

## 4. Testes e garantias

### 4.1 Golden tests

- Conjunto de **seeds douradas** (por exemplo, 10–20 seeds, incluindo casos extremos) com hashes versionados em `tests/golden/`, por `generatorVersion`.
- Hashes por camada: heightmap de chunks selecionados, `SurfaceMap`, grafo viário de regiões selecionadas, splines, lotes de cidade.
- Se um hash mudar e o `generatorVersion` não tiver sido incrementado, **o CI falha**. Ao incrementar, os novos hashes são gravados de forma explícita.

### 4.2 Determinismo entre navegadores

- **Playwright** roda os mesmos golden tests em **Chromium e Firefox** (Edge e Brave usam Chromium) e compara os hashes com os de Node.
- Executado no CI a cada push.

### 4.3 Unidade e integração

- Vitest para `core` (ruído, hash, A\*, splines, WFC, serialização, migrações de esquema).
- Teste de consistência visual × consulta: altura e normal de `querySurface` contra a malha gerada (terreno e estrada), tolerância < 1 cm.
- Teste de continuidade: bordas de chunks e níveis de LOD.
- Teste de seleção de camada com `yHint` (casos sintéticos com camadas sobrepostas, já na v1).
- Limites de curvatura e inclinação das estradas em N seeds.

### 4.4 UI e engine isoladas

- A UI roda com um **`FakeWorldHost`** (sem Babylon): testes de componentes e, opcionalmente, Storybook.
- A engine roda **sem React**: harness de determinismo, benchmarks e fly-through.
- Teste de desempenho de UI: arrastar slider durante o fly-through não aumenta o frame time nem causa re-render por frame (React Profiler).

### 4.5 Física

- Reprodução de entradas gravadas com verificação da trajetória final (tolerância definida).
- Colisão com obstáculos a 30, 60 e 70 m/s.

### 4.6 Desempenho

- **Fly-through** automatizado em rota fixa (por seed), a ~70 m/s, registrando frame time médio e p99, throughput de geração, tamanho das filas e memória.
- Executado no PC de referência a cada marco; resultados registrados para comparação entre versões.

---

## 5. Riscos

| Risco | Mitigação |
| --- | --- |
| Latência de streaming a 70 m/s | Lookahead, filas por direção, LOD do gerador, fly-through na Fase 0 |
| Planejamento de estradas até 8 km caro demais | Rede hierárquica, A\* em terreno reduzido, spline fixa por segmento, fila regional com lookahead maior; benchmark logo no início da Fase 2 |
| Pico ao entrar em região nova | Fila regional antecipada, cache regional, trabalho regional dividido em etapas |
| Divergência de geração entre navegadores | Regras de determinismo, lint, golden tests em Chromium e Firefox |
| Emendas de estrada/cidade entre chunks | Terreno final como função de splines e plataformas próximas; testes de continuidade |
| Divergência entre malha visual e consulta | Mesma triangulação e interpolação baricêntrica; GPU só lê alturas da CPU; zona de morph fora do raio físico; teste automatizado |
| Objetos flutuando sobre LOD grosseiro | Instâncias leem a altura do nó do CDLOD no vertex shader |
| Z-fighting da estrada | Plano near afastado, rebaixo sob a pista, depth bias, splat à distância |
| Estabilidade do carro | Passo fixo com acumulador, limite de substeps, interpolação de render, normais suavizadas |
| Pausas de GC no p99 | Disciplina de memória (§3.2) |
| Retrofit de junções e pontes | Grafo completo e `querySurface` com `yHint` desde o início |
| Orçamento de triângulos | Cadeia de LOD, impostores, orçamento por categoria |
| Memória (texturas) | KTX2, carga sob demanda, orçamento por preset |
| WFC com contradições ou sem conectividade global | Planejamento urbano antes do WFC; backtracking; validação de conectividade |
| Diferenças entre navegadores/GPU | Fallback WebGL2; benchmark de runtime; testes nos quatro navegadores |
| Precisão numérica longe da origem | `float64` no `core`; chunks inteiros; floating origin nativo |
| Atualização de dependência quebra o render | Versões fixadas; atualização deliberada com golden tests e benchmarks |
| COEP bloqueando recursos | Todos os recursos na mesma origem |
| Licença de assets | Registro obrigatório em [ASSETS](ASSETS.md); só CC0/CC-BY/MIT |
| Escopo muito grande | Fases com critérios e planos B; Fase 0 antes de qualquer feature |
| Re-renders excessivos da UI | Estado de baixa frequência, métricas a 5–10 Hz, seletores |
| Conflito de foco e teclado entre painel e cena | Teclado só no elemento focado; canvas com foco explícito |
| Engine duplicada ou vazada (StrictMode/HMR) | Host criado em `app`; `attach` idempotente; `detach` e `dispose` completos |
| Acoplamento acidental entre UI e Babylon | Lint de fronteiras no CI, testes com host falso |
| Perda de contexto gráfico | Tratada no host e sinalizada por `lifecycle` |
| Carro atravessa obstáculos em alta velocidade | Colisão varrida; teste a 30, 60 e 70 m/s |
| Picos de frame ao integrar chunks | Fila de commit com orçamento de tempo por frame |
| Chão muda sob o carro ao editar parâmetros | Modos editor e exploração |
| Links antigos quebram | `generatorVersion` (aviso) e `paramsSchemaVersion` (migração) |
| Excesso de Workers no i3 de 4 núcleos | Pool de 1 a 3 Workers, ajuste por benchmark |

---

## 6. Questões em aberto

1. Tamanho das **macrorregiões, regiões locais e corredores** (Fase 2).
2. **Resolução e codificação** do `SurfaceMap` e dos mapas de bioma.
3. **Direção de arte**: estilo, orçamento por categoria, módulos do WFC (ver [DESIGN](DESIGN.md) e [ASSETS](ASSETS.md)).
4. **CCD / shape sweep** no Havok V2 do Babylon e recriação do Heightfield.
5. Comportamento do **vertex shader customizado** com o floating origin nativo.
6. **Suporte de WebGPU** por navegador.
7. Orçamentos reais de memória e triângulos (Fase 0).
8. Política do foco quando a câmera aérea e o carro coexistem.
9. Quando justificar Rust/WASM (só com profiling).
10. Biblioteca de estado (Zustand ou store próprio) e kit de estilo (CSS Modules ou Tailwind).
11. Idioma da interface (só pt-BR ou internacionalização).
12. **Alcance utilizável do mundo** em `float64` e tratamento nas bordas.
13. Colisão do carro: sistema próprio ou Havok (Fase 0c); papel do Havok na v1.
14. Passo de física: 60 ou 120 Hz (Fase 0b).
15. Tolerância de `yHint` e regras de transição entre camadas (antes de implementar pontes).
16. Distância de transição da estrada de malha para splat.
17. Limites do plano gratuito do Cloudflare Pages.
