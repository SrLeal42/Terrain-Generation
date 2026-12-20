# DESIGN — Estética do site e do mundo

> Última atualização: 20/12/2026
> Status: rascunho. Itens marcados **[a definir]** dependem de decisões de direção de arte.
>
> A arquitetura da interface (contrato `WorldHost`, fluxo de dados, ciclo de vida do canvas) está na [SPEC §14](SPEC.md#14-interface-e-separação-entre-ui-e-engine). Este documento trata só da aparência e da experiência.

---

## 1. Princípios visuais

- O **mundo é o protagonista**: o terreno ocupa a maior parte da tela; a interface é discreta e recolhível.
- Estética **não low-poly**, mas com modelos simplificados quando necessário para o desempenho. A leitura de forma e silhueta importa mais que o detalhe fino.
- A interface **nunca** é desenhada dentro do canvas 3D (sem Babylon GUI); é HTML/CSS sobre o canvas.
- Transições suaves (CSS) para compensar métricas atualizadas em baixa frequência.
- Acessibilidade: componentes Radix, navegação por teclado, contraste adequado, foco visível.

## 2. Layout

```
┌──────────────────────────────────────────────┬────────────┐
│                                              │  Painel    │
│                                              │  lateral   │
│             Canvas 3D (mundo)                │ recolhível │
│                                              │            │
│  ┌────────┐                                  │  grupos    │
│  │ Debug  │ (overlay, tecla de atalho)       │  presets   │
│  │ + mapa │                                  │  avisos    │
│  └────────┘                    ┌──────────┐  │            │
│                                │   HUD    │  │            │
│                                └──────────┘  │            │
└──────────────────────────────────────────────┴────────────┘
```

- **Painel lateral** recolhível, com grupos recolhíveis (Geral, Terreno, Biomas, Estradas, Cidades, Vegetação, Trânsito, Renderização, Áudio).
- Ações fixas no topo do painel: presets, regenerar, copiar link do mundo, redefinir para o padrão, modo editor/exploração.
- Cada parâmetro mostra unidade, descrição (tooltip) e **ícone de custo** com aviso vindo de `evaluateWarnings`.
- Parâmetro bloqueado no modo exploração aparece desabilitado com o motivo.

## 3. HUD

- Velocímetro, superfície sob o carro e FPS (opcional).
- Canto inferior direito; tipografia legível em movimento; sem animações por frame.

## 4. Overlay de debug

- Alternado por tecla de atalho (por exemplo, `F3`).
- Painel semitransparente com as métricas (FPS, frame time médio e p99, draw calls, triângulos, instâncias, colisores, chunks, filas, tempos de geração e física, memória e VRAM estimadas) e sparklines em canvas 2D.
- **Minimapa** com seletor de camadas (altura, biomas, superfície, regiões, grafo viário, halos, chunks e LOD, foco e lookahead). Paleta de cores por camada com legenda.
- Visual "ferramenta": fonte monoespaçada, alto contraste; claramente distinto da interface do produto.

## 5. Telas e estados

| Estado | Apresentação |
| --- | --- |
| Inicializando | Tela de carregamento com progresso |
| Gerando | Indicador discreto com progresso por subsistema |
| Desatualizado | Marcação nos grupos do painel cujos dados estão sendo regenerados |
| Link de outra versão | Aviso não bloqueante ("criado com a vN; o mundo pode diferir") |
| Sem suporte (sem WebGL2) | Tela explicativa |
| Renderização por software | Aviso com sugestão de ativar a aceleração por hardware |
| Contexto perdido | Tela com ação de recarregar |
| Erro | Mensagem e ação de recarregar |

## 6. Aparência do mundo

- **Atmosfera**: neblina por distância e céu coerentes entre si; a neblina também esconde o limite do streaming.
- **Curvatura do mundo**: efeito sutil, controlado por slider; desligado na câmera aérea.
- **Terreno**: splat por bioma com texturas PBR, transições suaves; detalhe fino por normal map e texturas de detalhe (sem deslocamento na GPU).
- **Estradas**: asfalto com variação; marcações e decoração em fase posterior; à distância, a estrada continua legível no splat.
- **Iluminação**: sol direcional; sombras conforme o preset (cascatas com distância limitada no alto).
- **Paleta e clima**: **[a definir]** (por exemplo, realista temperado, árido, entardecer).

## 7. Identidade da interface

- Paleta, tipografia e ícones: **[a definir]**.
- Kit de estilo (CSS Modules ou Tailwind): **[a definir]**.
- Tema escuro por padrão (menos competição visual com o mundo) **[a definir]**.
- Idioma: **[a definir]** (só pt-BR ou internacionalização).

## 8. Áudio (desejável)

- Motor com pitch pela rotação, pneus (derrapagem por superfície) e vento proporcional à velocidade.
- Volume no painel; mudo por padrão até a primeira interação (política de autoplay dos navegadores).
