# Registro de decisões (ADR)

> Última atualização: 20/12/2026

As decisões D1–D40 abaixo foram consolidadas durante o planejamento e ficam registradas nesta tabela. **A partir de agora**, toda decisão nova, ou revisão de uma existente, vira um arquivo próprio `NNNN-titulo-curto.md` nesta pasta (usando o modelo da §2), e a tabela é atualizada com o link.

Status: **Aceita** · **Proposta** (aguarda confirmação na implementação) · **Pendente** (decidida por teste em fase indicada) · **Substituída**.

## 1. Índice

| # | Decisão | Motivo resumido | Status |
| --- | --- | --- | --- |
| D1 | **Heightmap** como fonte da verdade do terreno | Alimenta renderização, física, estradas, vegetação e cidades | Aceita |
| D2 | **Visual e física desacoplados** | Malha visual detalhada sem exigir collider complexo | Aceita |
| D3 | **Chunks quadrados** + LOD em **quadtree** | Casa com heightmap, GPU e LOD; hexágonos descartados | Aceita |
| D4 | **Mundo infinito**, com streaming por chunks | Requisito do projeto futuro | Aceita |
| D5 | **Carro com raycast nas rodas** consultando `querySurface` | Evita depender de collider de malha para o chão | Aceita |
| D6 | **Velocidade-alvo: 225–250 km/h** | Simplifica streaming e geometria das estradas | Aceita |
| D7 | **Velocidade do jogador não altera a geração** | Mantém determinismo e imprevisibilidade | Aceita |
| D8 | **CPU é a fonte dos dados**, em Web Workers | Determinismo, física na CPU | Aceita |
| D9 | **WebGL2 como base; WebGPU opcional** | Atender PCs sem GPU dedicada | Aceita |
| D10 | **TypeScript primeiro; Rust/WASM só após profiling** | Não adotar tecnologia sem problema medido | Aceita |
| D11 | **Estradas e cidades por regiões determinísticas** | Único modo viável em mundo infinito | Aceita (refinada por D29) |
| D12 | **Seeds independentes por subsistema** | Mudar um subsistema não altera os outros | Aceita |
| D13 | **Foco de streaming separado da câmera de renderização** | Câmera aérea pode servir de debug | Aceita |
| D14 | **Presets de qualidade** (baixo, médio, alto) + avisos de custo | Metas de 60 e 30 FPS | Aceita |
| D15 | Assets **não são low-poly**, mas o projeto não depende de modelos pesados | Cadeia de LOD e orçamento de triângulos | Aceita |
| D16 | **UI e engine separadas por contrato** (`WorldHost`), em **pastas** distintas de um único projeto, com lint de fronteiras | UI não importa Babylon; engine não importa React | Aceita (revisada: pastas em vez de pacotes) |
| D17 | **Fluxo unidirecional**: comandos serializáveis → estado do host → UI | Mantém aberta a opção de engine em Worker | Proposta |
| D18 | **Painel gerado do esquema `ParamDef`**; sem Babylon GUI | Grupos, avisos e presets vêm de um só lugar | Proposta |
| D19 | **Estado em store agnóstico de framework** (Zustand vanilla ou próprio) | `core` não pode importar React | Proposta |
| D20 | **Consultas reproduzem a superfície renderizada** (baricêntrica no terreno; mesma discretização na estrada) | Evita carro flutuando ou afundando | Aceita |
| D21 | **Floating origin nativo do Babylon**; coordenadas globais em `float64` no `core` | Não implementar rebase próprio | Aceita ([a validar] com shader próprio) |
| D22 | **Colisão do carro: sistema próprio por padrão**; comparação com Havok | O carro não participa do Havok | Pendente (Fase 0c) |
| D23 | **Pool de 1 a 3 Workers** + **fila de commit por frame** | Evita picos de frame time | Aceita |
| D24 | **Função de altura única**; LOD distante corta oitavas por Nyquist | Continuidade entre níveis | Aceita |
| D25 | **`generatorVersion`** na configuração do mundo | Links antigos identificáveis | Aceita (refinada por D35) |
| D26 | **Modos editor e exploração** | Evita saltos de altura sob o veículo | Proposta |
| D27 | **Protocolo serializável separado do ciclo de vida do canvas** | `contracts` sem DOM; Worker futuro | Aceita |
| D28 | **Determinismo estrito entre navegadores**: hash/PRNG inteiros, sem transcendentais nativas, ordem fixa, teste em Chromium e Firefox | A spec do ECMAScript não garante `Math.sin` etc. idênticos | Aceita |
| D29 | **Rede viária hierárquica** (macrorregiões + regiões locais) **resolvida até a distância de renderização**, com fila regional própria e lookahead maior | Estradas visíveis em todo o alcance sem custo proibitivo | Aceita |
| D30 | **Grafo viário completo desde a Fase 2** (todos os tipos de junção no modelo); geometria incremental | Retrofit de topologia é caro | Aceita |
| D31 | **`querySurface(x, z, yHint)` e `layer` nos segmentos**; pontes e viadutos ficam como "futuro, com API preparada" | Suportar estruturas sobrepostas sem reescrita | Aceita |
| D32 | **A GPU só lê alturas que existem na CPU**; detalhe exclusivo de shader só em normal/textura | Física e visual não podem divergir | Aceita |
| D33 | **Interpolação de renderização** entre passos fixos de física | Evita tremido em monitores de alta frequência | Aceita |
| D34 | **Hospedagem no Cloudflare Pages** com COOP/COEP via `_headers` | Gratuito, banda ilimitada, headers customizados | Aceita |
| D35 | **`generatorVersion` só identifica** (sem manter versões antigas); **`paramsSchemaVersion` com migrações** | Custo de manutenção; links continuam abrindo | Aceita |
| D36 | **CDLOD** para o terreno; LOD discreto + dithering + impostores octaédricos para objetos | Melhor encaixe com quadtree, streaming e WebGL2 | Aceita |
| D37 | **Repositório e projeto Vite únicos**, divididos por pastas com aliases | Menos atrito que monorepo com pacotes | Aceita |
| D38 | **Versões fixadas** (exata ou `~`) e atualização deliberada | Evitar quebras silenciosas no render | Aceita |
| D39 | **Seed `uint32`**; texto via FNV-1a; base36 na URL; hash de região com `Math.imul` | Formato estável e determinístico | Aceita |
| D40 | **Anti z-fighting**: plano near afastado, rebaixo sob a pista, depth bias, estrada distante como splat; sem log depth | Melhor custo-benefício visual/desempenho | Aceita |

## 2. Modelo de ADR

```md
# NNNN — Título curto

- Status: Proposta | Aceita | Substituída por NNNN
- Data: AAAA-MM-DD
- Substitui: Dn / NNNN (se houver)

## Contexto
Qual problema ou força motivou a decisão.

## Decisão
O que foi decidido, de forma objetiva.

## Alternativas consideradas
Opções descartadas e por quê.

## Consequências
O que fica mais fácil, o que fica mais difícil, riscos e o que precisa ser validado.
```
