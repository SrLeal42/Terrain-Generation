# Planejar antes de escrever uma linha de código

- Data: 2026-12-20
- Fase: Planejamento (antes da Fase 0)
- Status do post: Rascunho
- Tags: #gamedev #proceduralgeneration #webgl #babylonjs #typescript #softwarearchitecture

## Contexto

Início de um gerador procedural de mundo 3D que roda no navegador: terreno infinito gerado em tempo real enquanto um carro anda a 250 km/h, com estradas, cidades e um painel para alterar o mundo ao vivo. É também um ensaio técnico para um futuro jogo de corrida/drift.

Antes de qualquer código, o plano (~950 linhas) passou por uma revisão crítica e foi dividido em documentos: visão, especificação técnica, guia de desenvolvimento, design, assets, registro de decisões (40 ADRs) e glossário.

## Problema

Três riscos que só apareceram na revisão, e que seriam caros de corrigir depois:

1. **Determinismo entre navegadores.** A especificação do JavaScript não garante que `Math.sin`, `pow` ou `exp` deem o mesmo resultado em todas as engines. A mesma seed poderia gerar mundos diferentes no Chrome e no Firefox, quebrando links compartilhados.
2. **Estradas até o horizonte a 70 m/s.** Mostrar estradas em todo o raio de visão (~8 km, ~200 km²) exige planejar a rede viária muito antes de o carro chegar, sem travar o frame.
3. **Física × visual.** Qualquer detalhe que exista só na GPU (deslocamento de vértices no shader, objetos sobre terreno em LOD grosseiro) faz o carro flutuar ou afundar.

## Decisão / solução

1. Hash e PRNG só com inteiros (`Math.imul`), funções matemáticas próprias e **golden tests rodando em Chromium e Firefox** no CI.
2. **Rede viária hierárquica** (macrorregiões para rodovias e cidades, regiões locais para estradas secundárias), spline fixa por segmento e uma fila de geração regional que trabalha quilômetros à frente.
3. Regra de ouro: **a GPU só lê alturas que também existem na CPU**. A física consulta exatamente os mesmos triângulos que são desenhados (interpolação baricêntrica).

Outras decisões: LOD de terreno com CDLOD, interpolação de renderização sobre física em passo fixo, grafo de estradas completo desde o início (com API pronta para pontes e viadutos) e hospedagem estática no Cloudflare Pages.

## Números

| Métrica | Valor |
| --- | --- |
| Velocidade-alvo | 225–250 km/h (62–70 m/s) |
| Chunk | 128 m × 128 m, 1 m de resolução (~65 KiB) |
| Tempo para cruzar um chunk | ~2 s |
| Raio de visão | até ~8 km |
| Deslocamento por passo de física a 250 km/h | 1,16 m (60 Hz) · 0,58 m (120 Hz) |
| Meta de desempenho | 60 FPS (GTX 1650 + i3) · 30 FPS sem GPU dedicada |
| Decisões registradas | 40 |

## Visual

Sem capturas ainda (nenhum código escrito). Opções: diagrama da arquitetura UI ↔ engine, ou esquema da rede viária hierárquica.

## Lição

Os problemas mais caros de um mundo procedural (determinismo, coerência entre física e visual, topologia das estradas) são de arquitetura, e custam quase nada para resolver no papel.

## Ideias de post

- Gancho: "A mesma seed pode gerar mundos diferentes no Chrome e no Firefox. Descobri isso antes de escrever a primeira linha de código."
- Ângulo: o valor de revisar o plano antes de codar; público de desenvolvedores web e gamedev.
- Série possível: 1) planejamento e riscos; 2) determinismo entre navegadores; 3) estradas até o horizonte; 4) por que a física nunca usa a malha visual.
