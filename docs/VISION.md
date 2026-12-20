# VISION — Visão, requisitos e escopo

> Última atualização: 20/12/2026
> Status: planejamento (nenhum código escrito)
>
> Documentos relacionados: [SPEC](SPEC.md) · [DEV_GUIDE](DEV_GUIDE.md) · [DESIGN](DESIGN.md) · [ASSETS](ASSETS.md) · [Decisões](adr/README.md) · [Glossário](GLOSSARY.md)

---

## 1. Visão

Um gerador de mundo procedural 3D que roda no navegador, com terreno **infinito** gerado em tempo real conforme um ponto de referência (um carro) se move, e com um painel de parâmetros para o usuário alterar o mundo ao vivo.

O projeto tem dois papéis:

1. **Ensaio técnico** para um projeto futuro de corrida/drift com carros muito rápidos, que usará terreno gerado proceduralmente em tempo real.
2. **Produto próprio**: um explorador/editor de mundos que se sustenta sozinho, graças ao painel de parâmetros.

### 1.1 Experiência-alvo (rede viária infinita)

O usuário começa em uma estrada, dirige alguns quilômetros, pega uma saída, chega a uma cidade, sai por outra estrada e continua, passando por cruzamentos, rotatórias e, no futuro, trevos e viadutos. A rede é **infinita e hierárquica** (rodovias → saídas → estradas secundárias → ruas urbanas).

Nem tudo isso entra na primeira versão, mas a arquitetura é desenhada **desde o início** para suportar a visão completa (ver [SPEC §9](SPEC.md#9-estradas)).

---

## 2. Requisitos indispensáveis

- Terreno interessante, com biomas que se misturam (montanhoso, plano, mesas etc.).
- Estrada coerente com o relevo e própria para drift (curvas suaves e acentuadas).
- Rede viária com **cruzamentos e junções** (geometria entregue de forma incremental, modelo de dados completo desde o início).
- Estradas resolvidas até o limite da **distância de renderização**.
- Cidades com complexidade mínima, usando Wave Function Collapse (WFC) onde fizer sentido.
- Física mínima, mas **confiável**: o carro de referência precisa de chão consistente, e é preciso distinguir o tipo de superfície (terra, pedra, asfalto, concreto).
- LOD em tudo o que for relevante.
- Painel de parâmetros com atualização em tempo real.
- **Determinismo entre navegadores**: a mesma seed e os mesmos parâmetros produzem o mesmo mundo em Chrome, Firefox, Edge e Brave.

## 3. Requisitos desejáveis

- Vegetação (é o que se sacrifica primeiro se faltar orçamento).
- Pouco trânsito (veículos seguindo trajetórias fixas), com interruptor liga/desliga nas estradas.
- Câmera aérea que também serve de ferramenta de debug.
- Compartilhar um mundo por seed + parâmetros serializados (na URL).
- **Áudio simples**: motor (pitch pela rotação), pneus e vento.

## 4. Futuro, com API preparada

Não entram na v1, mas as interfaces já são desenhadas para recebê-los sem reescrita:

- **Pontes e viadutos** (e, com eles, trevos/interchanges): `querySurface` aceita `yHint` e os segmentos de estrada têm `layer` (ver [SPEC §6.3](SPEC.md#63-mapas-e-consultas)).
- **Engine em Worker com `OffscreenCanvas`**: o protocolo UI ↔ engine é serializável.
- **Rust/WASM** para rotinas de geração, só após profiling.
- **Modelo de pneu e drift completo** (pertence ao projeto futuro; ver Fase 2b no [DEV_GUIDE](DEV_GUIDE.md)).

## 5. Fora de escopo

- **Mobile/touch** e **gamepad**.
- Engine própria ou física própria completa (usa-se BabylonJS; o carro usa um modelo de raycast próprio; Havok é opcional).
- Erosão hidráulica/térmica (segunda etapa, depois de validar a arquitetura).
- **Cavernas e túneis** (limitação do heightmap; estradas usam corte e aterro).
- IA de trânsito sofisticada.
- Compute shaders do WebGPU como requisito.
- Sensação de velocidade de 300 km/h (fica para o projeto futuro).

## 6. Alvos

| Item | Alvo |
| --- | --- |
| Navegadores | Chrome, Firefox, Edge, Brave (desktop) |
| PC de referência | GeForce GTX 1650, Intel i3-10100F (4 núcleos), 8 GB de RAM |
| Desempenho | **≥ 60 FPS** no PC de referência; **≥ 30 FPS** em PCs mais fracos ou sem GPU dedicada |
| Velocidade-alvo do carro | 225–250 km/h (62–70 m/s) |
| Hospedagem | Cloudflare Pages (site estático, gratuito) |
