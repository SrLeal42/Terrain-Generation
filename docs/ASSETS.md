# ASSETS — Fontes, licenças, orçamentos e pipeline

> Última atualização: 20/12/2026
> Status: planejamento

---

## 1. Diretrizes

- A estética **não é low-poly**, mas o projeto **não depende** de modelos pesados: modelos podem ser simplificados para atingir as metas de desempenho.
- Só licenças compatíveis: **CC0**, **CC-BY** (com atribuição) e **MIT**/similares. Nada com restrição de engine ou de uso comercial.
- **Todo asset adicionado ao repositório é registrado** na tabela da §5 (fonte, autor, licença, atribuição).
- Todos os assets são servidos da **mesma origem** (exigência do COEP; ver [SPEC §1.5](SPEC.md#15-hospedagem-cloudflare-pages)).

## 2. Fontes recomendadas

| Fonte | Licença | Uso |
| --- | --- | --- |
| [Poly Haven](https://polyhaven.com) | CC0 | Texturas PBR, HDRIs (céu), alguns modelos (rochas, props) |
| [ambientCG](https://ambientcg.com) | CC0 | Texturas PBR de terreno, asfalto, concreto; principal fonte para o splat |
| EZ-Tree (gerador procedural de árvores) | MIT | Árvores com variação controlada, exportadas em GLB |
| [Sketchfab](https://sketchfab.com) (filtro CC0/CC-BY) | Varia | Carros e props; conferir a licença de **cada** modelo |
| Kenney / Quaternius | CC0 | Estilizados; só como placeholder |
| ⚠️ Quixel Megascans / Fab | Restrita | **Evitar** (gratuidade e licença ligadas a engines/termos específicos) |

## 3. Orçamentos por categoria (iniciais, **[a validar]** na Fase 0/4)

| Categoria | LOD0 (triângulos) | LOD1 | LOD2 | Impostor | Textura máx. |
| --- | --- | --- | --- | --- | --- |
| Carro de referência | ~50–80 mil | ~15 mil | ~3 mil | — | 2K |
| Carro de trânsito | ~10–20 mil | ~4 mil | ~800 | Sim | 1K |
| Árvore | ~5–15 mil | ~2 mil | ~300 | Octaédrico | 1K (array) |
| Arbusto / rocha | ~1–3 mil | ~500 | ~100 | Opcional | 512 |
| Prédio (módulo) | ~2–10 mil | ~1 mil | Caixa | Mesclado por quarteirão | 1K (array) |
| Prop (placa, poste) | ~300–1.500 | ~150 | — | — | 512 |

Limites gerais: número de materiais por asset ≤ 2; texturas em potência de 2; variação por atributo de instância em vez de materiais distintos.

## 4. Pipeline

| Etapa | Ferramenta |
| --- | --- |
| Simplificação, LODs e compressão de malha | `gltfpack` (meshoptimizer) |
| Compressão de textura | `toktx` (KTX-Software) → KTX2 (UASTC para normais, ETC1S para cor) |
| Impostores octaédricos | Script próprio em `tools/assets` (renderização offline de vistas) **[a definir]** |
| Validação | glTF Validator; conferir orientação (Y+ para cima, sistema à esquerda do Babylon) |

- Scripts em `tools/assets/`; saída em `public/assets/` com hash no nome.
- **Limite de 25 MiB por arquivo** (Cloudflare Pages): dividir por LOD; LOD0/LOD1 carregados sob demanda.

## 5. Registro de assets

| Asset | Arquivo | Fonte | Autor | Licença | Atribuição exigida |
| --- | --- | --- | --- | --- | --- |
| — | — | — | — | — | — |
