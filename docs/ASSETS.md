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

LODs são **gerados automaticamente e revisados manualmente**. A geração é reprodutível por script; a revisão é registrada no manifesto do asset.

```mermaid
flowchart LR
  src["assets-src/ (fonte em alta)"] --> man["Manifesto do asset"]
  man --> gen["Geração automática de LODs"]
  gen --> imp["Impostores octaédricos"]
  gen --> tex["Compressão KTX2"]
  imp --> val["Validação e orçamento"]
  tex --> val
  val --> rev["Revisão em tools/asset-review"]
  rev -->|aprovado| out["public/assets/ (com hash)"]
  rev -->|rejeitado| man
```

### 4.1 Ferramentas

| Etapa | Ferramenta |
| --- | --- |
| Geração de LODs (padrão) | `gltfpack` (meshoptimizer): simplificação por razão de triângulos e erro máximo, compressão de malha |
| Geração de LODs (alternativa) | **Blender em modo headless** (script Python com Decimate) para assets em que o `gltfpack` degrada a silhueta (árvores, carros) |
| Impostores octaédricos | Script próprio em `tools/assets` (renderização offline de vistas) **[a definir]** |
| Compressão de textura | `toktx` (KTX-Software) → KTX2 (UASTC para normais, ETC1S para cor) |
| Validação | glTF Validator; orientação (Y+ para cima, sistema à esquerda do Babylon); orçamento da categoria (§3) |
| Revisão | `tools/asset-review` (§4.4) |

### 4.2 Manifesto por asset

Cada asset tem um manifesto (`assets-src/<categoria>/<id>.asset.json`), que é a **fonte da verdade** do pipeline:

```json
{
  "id": "tree_pine_01",
  "source": "assets-src/trees/pine_01.glb",
  "category": "tree",
  "generator": "gltfpack",
  "lods": [
    { "level": 0, "mode": "source" },
    { "level": 1, "mode": "auto", "ratio": 0.15, "maxError": 0.01 },
    { "level": 2, "mode": "auto", "ratio": 0.03 },
    { "level": 3, "mode": "impostor", "views": 8, "resolution": 512 }
  ],
  "switchDistances": [60, 150, 400],
  "review": { "status": "pending", "reviewedAt": null, "notes": "" }
}
```

- `mode`: `source` (malha original), `auto` (gerado), `impostor` (gerado) ou `manual` (feito à mão; **substitui** o automático sem quebrar o pipeline, com `"file": "..."`).
- `generator`: `gltfpack` (padrão) ou `blender`.
- `switchDistances`: distâncias de troca usadas pela engine e pela ferramenta de revisão.
- `review.status`: `pending`, `approved` ou `rejected`. **Qualquer mudança na fonte ou nos parâmetros de geração volta o status para `pending`** (o script grava um hash da fonte e dos parâmetros).

### 4.3 Geração

- Comando único (por exemplo, `npm run assets:build`) processa todos os manifestos ou só os alterados (cache pelo hash da fonte + parâmetros).
- Saída determinística: mesma fonte e mesmos parâmetros produzem os mesmos arquivos.
- Relatório por asset: triângulos por LOD, tamanho em disco, memória de textura estimada e comparação com o orçamento da categoria.

### 4.4 Revisão (`tools/asset-review`)

Página de desenvolvimento (Babylon, fora do produto) para revisar LODs rapidamente:

- LODs lado a lado e visualização com **troca nas distâncias reais** (`switchDistances`), girando a câmera e aproximando/afastando.
- Wireframe, contagem de triângulos e comparação com o orçamento.
- Comparação do impostor com a malha na distância de troca.
- Botões **aprovar** e **rejeitar** com notas, gravados no manifesto.

### 4.5 Verificação no CI

O CI falha se algum asset em `public/assets/`:

- estourar o orçamento da sua categoria;
- tiver arquivo maior que **25 MiB** (limite do Cloudflare Pages);
- não estiver com `review.status = approved`;
- tiver hash da fonte divergente do registrado (LOD desatualizado);
- não estiver no registro de licenças (§5).

### 4.6 Armazenamento

- **Fontes em alta resolução** (`assets-src/`) ficam em **Git LFS** (ou fora do repositório) e **nunca** vão para o deploy.
- Só a saída processada fica em `public/assets/`, com hash no nome (cache imutável).
- LODs em arquivos separados; LOD0/LOD1 carregados sob demanda.

## 5. Registro de assets

| Asset | Arquivo | Fonte | Autor | Licença | Atribuição exigida |
| --- | --- | --- | --- | --- | --- |
| — | — | — | — | — | — |
