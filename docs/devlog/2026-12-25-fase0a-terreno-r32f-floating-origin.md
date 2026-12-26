# Terreno a 154.605 km da origem no navegador, com erro zero entre CPU e GPU

- Data: 2026-12-25
- Fase: Fase 0 — Setup e 0a (ver DEV_GUIDE)
- Status do post: Rascunho
- Tags: #gamedev #proceduralgeneration #webgl2 #babylonjs #typescript #graphicsprogramming

## Contexto

Saímos do papel para o primeiro código real do gerador procedural de mundo 3D: fechamos o Setup da Fase 0 (TypeScript, Vite, ESLint de fronteiras e determinismo, Vitest, Playwright em Chromium e Firefox, e deploy no Cloudflare com `crossOriginIsolated: true`) e construímos a base da **Fase 0a**: heightmap `129 × 129` com margem de 1 amostra (`131 × 131`), consulta baricêntrica (`querySurface` com `yHint`), leitura de textura `R32F` via `texelFetch` no vertex shader e validação de `floatingOrigin` (`useLargeWorldRendering`) com um vertex shader customizado.

Também adicionamos um controle de foco contínuo (deslizando em metros ao segurar as setas e reciclando uma janela `3 × 3` de chunks sem alocar novos buffers) e saltos aditivos para levar o terreno propositalmente ao limite de distância.

## Problema

Quatro desafios técnicos reais apareceram logo nos primeiros testes práticos:

1. **Coerência exata entre CPU (física) e GPU (renderização):** em um terreno infinito onde a malha é deslocada no vertex shader via textura `R32F`, qualquer divergência de triangulação (diagonal diferente), `invertY` na textura ou filtragem linear indevida faz o terreno renderizado divergir da altura consultada pela física — além de quebrar o *frustum culling* se o `BoundingInfo` continuar em `Y = 0`.
2. **Como provar que a GPU leu os mesmos floats da CPU sem depender de extensões:** em WebGL2, `EXT_color_buffer_float` nem sempre está disponível para ler um framebuffer float de volta, então precisávamos de uma forma portátil de validar a textura `R32F` tanto na criação quanto após `update()`.
3. **Precisão longe da origem com shader customizado:** a documentação do BabylonJS lista materiais padrão/PBR/Node como automáticos para `floatingOriginMode`, mas não garante o comportamento de `ShaderMaterial` customizado a centenas de milhares de quilômetros da origem.
4. **Tooling real no caminho:** `typescript-eslint@8.77` bloqueia `typescript >= 7.0` (sem API JS do compilador), e a migração do `eslint-plugin-boundaries@7` mudou para a nova API `boundaries/dependencies` com `eslint-import-resolver-typescript`.

## Decisão / solução

1. **Fonte única de verdade em `131 × 131` (`R32F` + diferenças centrais idênticas):** geramos o heightmap em `Float32Array` com margem de 1 amostra (`131 × 131`) usando Gradient Noise 2D puramente determinístico (sem `Math.sin`/`cos`/`pow`, com corte de oitavas pelo limite de Nyquist). A GPU lê exatamente esse buffer via `RawTexture.CreateRTexture` (`invertY = false`, `NEAREST`, `TEXTURETYPE_FLOAT`) e calcula as normais suavizadas no vertex shader pela mesma fórmula de diferenças centrais usada na CPU — garantindo **emendas invisíveis entre chunks** (altura e normal contínuas).
2. **Consulta baricêntrica na mesma diagonal fixa (`v00 ↔ v11`):** `querySurface` / `querySurfaceLocal` (zero alocações) interpolam os mesmos triângulos gerados pela malha-grade reutilizável (`Uint32Array`), já com assinatura `yHint` e seleção de camadas testada para pontes/viadutos futuros.
3. **Readback bit-a-bit portátil via `floatBitsToUint`:** para validar a `R32F` na GPU sem depender de `EXT_color_buffer_float`, um mini shader de diagnóstico lê `texelFetch(uHeightMap, uTexel, 0).r` no vertex shader, empacota os 32 bits IEEE 754 em 4 bytes (`RGBA8`) e compara com o `Float32Array` da CPU após cada `update()`.
4. **Floating origin nativo compatível com shader customizado:** ao posicionar chunks pela matriz `world` padrão e usar apenas `viewProjection * world * vec4(localPos, 1.0)` no `ShaderMaterial`, o `OverrideMatrixFunctions()` do BabylonJS (`useLargeWorldRendering: true`) aplica o offset automaticamente — funcionando de forma estável mesmo a **154.605 km da origem**.
5. **Tooling estável:** fixamos `typescript@~6.0.3` (evitando manter dois compiladores em paralelo) e centralizamos todos os testes em `tests/` (`unit`, `golden`, `e2e`) para manter 100% de `src/` sob as travas de fronteira e determinismo sem exceções no ESLint.

## Números

| Métrica | Resultado medido |
| --- | --- |
| Distância testada ao vivo com `floatingOrigin` | **154.605 km** (`154.605.074,7 m`, chunk `1.207.852`) |
| Offset de `floatingOrigin` ativo no teste | `(154.604.808 m, -175 m)` — sem *jitter* visível |
| Erro GPU (`texelFetch R32F`) vs CPU (`Float32Array`) | **`0`** (`readbackGPU==CPU: true`, 6 texels incluindo assimétrico) |
| Erro `querySurface` baricêntrica vs malha visual | **< `1e-5 m`** (meta da Fase 0a: `< 1 cm`) |
| Atualizações de textura `R32F` testadas ao vivo | **54 updates** (janela 3×3 reutilizando buffers, zero alocação) |
| Capacidades WebGL2 detectadas no PC de teste | `float=true`, `floatLinear=true`, `colorBufFloat=true`, `maxTex=16384` |
| Isolamento em produção (Cloudflare) | `crossOriginIsolated: true` (`COOP`/`COEP` ativos) |
| Determinismo cross-browser (Playwright) | **4/4 passando** (Node = Chromium = Firefox, incluindo salto a > 2.000 km) |
| Testes unitários (Vitest) | **12/12 passando** (`math` + `terrain-query`) |

## Visual

*(Capturar screenshot da cena 3D com a HUD mostrando `focus: 154605074.7 m`, `chunkBase: (1207852, 0)`, `floatingOrigin: true` e `readbackGPU==CPU: true (err=0)` em `media/2026-12-25-fase0a-terreno-r32f-floating-origin-01.png`.)*

## Lição

Validar no primeiro protótipo os 3 contratos invisíveis — *floating origin*, leitura `R32F` bit-a-bit na GPU e determinismo entre Chromium e Firefox — elimina desde o dia 1 os bugs mais caros de depurar quando o mundo cresce.

## Ideias de post

- **Gancho:** "Levei um terreno procedural WebGL2 a 154.605 km da origem — mais de 3 voltas na Terra — sem tremer um único vértice e com erro 0 entre CPU e GPU."
- **Ângulo / público-alvo:** engenharia prática de gráficos na Web (BabylonJS, WebGL2 `R32F`, `floatBitsToUint` readback e *floating origin*); ótimo para devs de gamedev, WebGL e arquitetura frontend.
- **Corte visual:** mostrar o print da HUD a 154 mil km + explicar em 3 bullets por que usamos `131 × 131` (margem de 1 amostra para normais contínuas), `floatBitsToUint` e `useLargeWorldRendering`.
