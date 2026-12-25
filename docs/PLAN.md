# Gerador procedural de mundo 3D para Web — Índice do planejamento

> Última atualização: 20/12/2026
> Status: planejamento revisado e dividido em documentos (nenhum código escrito)

O planejamento original foi dividido nos documentos abaixo, já com as decisões da revisão de 20/12/2026 incorporadas.

| Documento | Conteúdo |
| --- | --- |
| [VISION.md](VISION.md) | Visão, experiência-alvo, requisitos, "futuro com API preparada", fora de escopo, alvos |
| [SPEC.md](SPEC.md) | Arquitetura e especificação técnica: tecnologias, versões, hospedagem, princípios, estrutura de pastas, determinismo, contrato de dados, streaming e CDLOD, terreno, estradas, cidades, objetos, física, parâmetros, UI ↔ engine, ferramentas de debug |
| [DEV_GUIDE.md](DEV_GUIDE.md) | Fases e critérios de conclusão, planos B, regras de código (determinismo, GC, fronteiras), testes, riscos, questões em aberto |
| [DESIGN.md](DESIGN.md) | Estética do site e do mundo: layout, HUD, overlay de debug, telas, aparência, áudio |
| [ASSETS.md](ASSETS.md) | Fontes e licenças, orçamentos por categoria, pipeline com LODs automáticos e revisão, registro de assets |
| [adr/README.md](adr/README.md) | Registro de decisões (D1–D40) e modelo de ADR |
| [GLOSSARY.md](GLOSSARY.md) | Glossário |
| [devlog/README.md](devlog/README.md) | Diário de desenvolvimento: material para posts no LinkedIn |

## Resumo das decisões da revisão (20/12/2026)

- Determinismo estrito entre navegadores, com golden tests em Chromium e Firefox (D28).
- Rede viária hierárquica resolvida até a distância de renderização, com fila regional própria (D29).
- Grafo viário completo desde a Fase 2, geometria das junções incremental (D30).
- `querySurface` com `yHint`; pontes e viadutos passam a "futuro, com API preparada" (D31).
- GPU só lê alturas que existem na CPU (D32); interpolação de renderização na física (D33).
- Hospedagem no Cloudflare Pages (D34); `generatorVersion` só identifica e `paramsSchemaVersion` tem migrações (D35).
- CDLOD no terreno; impostores octaédricos nos objetos (D36).
- Repositório único dividido por pastas (D37); versões fixadas (D38); formato da seed (D39); estratégia anti z-fighting (D40).
- Fora de escopo: mobile/touch e gamepad. Áudio simples passa a desejável.
