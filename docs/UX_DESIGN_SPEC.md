# Nutre — UX/UI Design Specification (v2.0 · Apple Design Award Edition)

> **Target:** iPhone 17 Pro (`402×874` pt viewport, Dynamic Island + Home Indicator, PWA standalone & Safari)  
> **Usuário:** Nathan (78 → 83 kg hipertrofia, acorda 09:25 sem fome, treina 11:30–13:30, almoço da mãe às 14h, whey à tarde, risco de iFood/lanche à noite, enjoa rápido de comida repetitiva/seca, esquece suplementos).  
> **Regra de ouro:** Preservar **100%** das funcionalidades, dados (`src/data/*`) e contratos de `useNutreStore` (`nutre:v1:state`). Esta atualização eleva a arquitetura visual, hierarquia de informação, densidade na primeira dobra e acabamento tátil para padrão nativo iOS 26 / Apple Design Award.

---

## 1. Insights da Pesquisa & Auditoria Visual

### 1.1 Benchmarks Reais (iOS 2025/2026)

| App Referência | Padrão de Excelência Observado | Como Adaptamos para as Dores do Nathan |
| :--- | :--- | :--- |
| **Cal AI** | **Week Strip de 7 dias** no topo com pill sólido de alto contraste no dia ativo; linguagem de "orçamento restante" (*restam Xg*); cartões limpos com respiro generoso e carga cognitiva zero. | Week Strip interativa usando `store.logsByDate` com micro-indicadores de consistência (Água + Proteína + Suplementos) e inspeção de dias anteriores sem poluir a rotina de hoje. |
| **MacroFactor** | **Dark OLED ambiental** (carvão profundo, nunca cinza lavado, nunca borda dupla); hierarquia por **elevação tonal** (luminância em degraus de 5–7%); gráficos de tendência suaves sem ansiedade e streaks não punitivos. | Canvas `#090B0E` com 3 níveis tonais (`surface`, `surface-2`, `surface-3`), eliminando "caixa dentro de caixa com borda" e suavizando o gráfico de peso 78→83 kg com curva Bezier contínua. |
| **Waterllama** *(ADA Finalist)* | Hidratação como **recipiente vivo**: o próprio card preenche com onda líquida translúcida + botões rápidos táteis de 1 toque + micro-feedback prazeroso. | Card de Hidratação vira um **Bento Tile líquido vivo** ao lado da Proteína, com onda sutil subindo pelo fundo do card e grade 2×2 (`+200`, `+350`, `+500`, `+750`) em 1 toque — reduzindo 550px para ~220px sem perder checkpoints nem desfazer. |
| **Gentler Streak** *(ADA Winner)* | Tom humano e encorajador em vez de cobrança clínica; tipografia `SF Pro Rounded` (`ui-rounded`) para métricas de bem-estar; gradientes suaves e orgânicos. | Copy empática adaptada ao horário real (09:25 sem fome, 20:30 anti-iFood), números de saúde em `ui-rounded` com `tabular-nums`, e feedback calmo de progresso. |
| **Apple Health (Medications & Summary)** | Listas **`insetGrouped`** com divisores hairline recuados; ícones coloridos de cápsula/gota/pílula em círculo suave; botão de check circular (`44×44` hit target) à direita; zero bordas pesadas. | Aba **Suplementos** e strip na **Hoje** adotam visual exato de Medications (cápsulas coloridas + check circular + estoque fino). **Perfil** adota Apple Health Summary + Settings `insetGrouped` com `Segmented Controls` nativos. |
| **Apple Reminders / AnyList** | Corredores de supermercado como grupos `insetGrouped` com cabeçalho externo leve, checkboxes circulares com risco animado, contagem limpa e remoção discreta. | Aba **Mercado** elimina lixeiras/badges gritantes em cada linha, move cabeçalho do corredor para fora do card, traz **anel de progresso** no header e divisores hairline alinhados ao texto. |
| **NYT Cooking & Fitia** | Cards **visuais que dão água na boca**, tags de proteína e tempo em vidro fosco sobre a arte, filtros enxutos no topo e **Modo Cozinha** sem distrações (e sem apagar a tela). | Como o PWA é 100% offline, criamos **Arte Culinária Editorial (`RecipeArtwork`)** com mesh gradients quentes/luminosos + ilustrações SVG temáticas + pills **Liquid Glass** (zero gradiente marrom lamacento!). |
| **iOS 26 Liquid Glass HIG** | Tab bar em **cápsula flutuante** descolada das bordas (`backdrop-filter: blur + saturate`, reflexo especular no topo, pill ativo suave), reservando vidro apenas à camada de navegação/overlays. | Floating Liquid Glass Tab Bar em `App.tsx`, substituindo a barra colada no fundo e reduzindo badges gritantes (`31` verde) a indicadores discretos e elegantes. |

### 1.2 Diagnóstico da UI Atual (Auditoria das 5 Telas)

1. **Hoje (`today-dark.png`):** O `HydrationCard` sozinho consome **~550px** (~63% da tela), cortando `Proteína & Energia` ao meio e escondendo Suplementos e o card contextual da rotina fora da primeira dobra. Há **4–5 níveis de bordas aninhadas** dentro de um único card (card → pill → barra → banner alerta → 4 botões).
2. **Receitas (`recipes-dark.png`):** `accentColor` com 28% de opacidade sobre fundo escuro vira **marrom/oliva apagado**, tirando o apetite. Além disso, ~330px de controles empilhados (busca + 2 botões grandes + 2 linhas de chips) empurram as receitas para a metade inferior da tela.
3. **Mercado (`shopping-dark.png`):** Card de progresso grande com 3 botões internos com borda + lista com cabeçalho cinza dentro do card + badges verdes sólidos + pílulas cinzas + ícone de lixeira repetido em toda linha.
4. **Suplementos (`supplements-dark.png`):** Cada suplemento ocupa **~220px** (cabem só 2 na tela!) porque a dica de absorção de 3 linhas fica permanentemente aberta dentro de uma caixa cinza interna, junto com checkbox quadrado pesado e 2 botões de edição em caixinhas.
5. **Perfil (`profile-light.png`):** **4 níveis de caixas aninhadas** no Light Mode (card branco → bloco bege com borda → subcards brancos com borda → pills com borda), além de seletores e 7 inputs de horário com cara de formulário web em vez de iOS Settings.

---

## 2. Design System v2.0 (Tokens & Classes Exatas para `app-core`)

> **Regra Anti-Poluição (Inviolável em todas as abas):**
> 1. **Zero "box-in-box-in-box":** Máximo de **2 níveis de superfície** visíveis simultaneamente (`--bg` → `--surface`, ou `--surface` → `--surface-2` sem borda). Nunca colocar borda (`border`) em elementos internos dentro de um card!
> 2. **Separação por tom ou hairline:** Dentro de cards/listas, separe linhas com `.nutre-inset-row` (`0.5px` hairline recuado) ou espaçamento — nunca com caixas individuais empilhadas.
> 3. **1 CTA primário por contexto:** Máximo de um botão sólido `--accent` (ou semântico) visível por seção; ações secundárias usam preenchimento tonal (`--surface-2`) ou texto/ícone limpo.
> 4. **Liquid Glass apenas em navegação/overlays:** Use vidro (`.nutre-glass-bar`, `.nutre-glass-pill`) apenas na Tab Bar flutuante, toasts e badges sobre arte culinária — nunca nos cards de conteúdo.

### 2.1 Paleta de Cores & Tokens CSS (`src/index.css`)

Manter **todos** os nomes de variáveis existentes para retrocompatibilidade e adicionar os novos tokens semânticos:

```css
:root {
  /* Dark OLED Ambiental (iPhone 17 Pro) */
  --bg: #090B0E;
  --surface: #13171E;
  --surface-2: #1B212C;
  --surface-3: #242C3A;
  --surface-glass: rgba(18, 22, 29, 0.74);
  --surface-glass-strong: rgba(19, 23, 30, 0.90);

  --text: #F5F7FA;
  --text-secondary: #A6B0BE;
  --muted: #7D8898;

  --hairline: rgba(255, 255, 255, 0.075);
  --specular: rgba(255, 255, 255, 0.14);
  --border: rgba(255, 255, 255, 0.06);
  --border-strong: rgba(255, 255, 255, 0.13);

  /* Semânticos OLED (alta legibilidade sem neon estourado) */
  --accent: #10D48E;          /* Proteína / Sucesso / CTA Primário */
  --accent-ink: #042117;      /* Texto escuro sobre --accent no Dark se necessário, ou #FFFFFF em botões #059669/#10B981 */
  --accent-solid: #0FB981;    /* Fundo de botão sólido com texto branco WCAG AA+ */
  --accent-soft: rgba(16, 212, 142, 0.14);

  --water: #38BDF8;           /* Hidratação */
  --water-soft: rgba(56, 189, 248, 0.14);

  --amber: #FBBF24;           /* Calorias / Alerta / Streak */
  --amber-soft: rgba(251, 191, 36, 0.14);

  --violet: #A78BFA;          /* Suplementos / Rotina */
  --violet-soft: rgba(167, 139, 250, 0.14);

  --danger: #FB7185;          /* SOS / Remoção */
  --danger-soft: rgba(251, 113, 133, 0.14);

  /* Elevação Tonal + Especular */
  --shadow-card: 0 1px 0 0 rgba(255, 255, 255, 0.055) inset, 0 10px 30px -10px rgba(0, 0, 0, 0.55);
  --shadow-glass: 0 1px 0 0 rgba(255, 255, 255, 0.18) inset, 0 -0.5px 0 0 rgba(255, 255, 255, 0.06) inset, 0 14px 36px -6px rgba(0, 0, 0, 0.65);
  --shadow-thumb: 0 1px 3px rgba(0, 0, 0, 0.45), 0 0.5px 0 rgba(255, 255, 255, 0.12) inset;
  color-scheme: dark;
}

[data-theme="light"] {
  /* Warm Alabaster Light (Apple Health / Cal AI) */
  --bg: #F5F4F0;
  --surface: #FFFFFF;
  --surface-2: #ECEAE3;
  --surface-3: #E2DFD6;
  --surface-glass: rgba(255, 255, 255, 0.78);
  --surface-glass-strong: rgba(255, 255, 255, 0.92);

  --text: #111318;
  --text-secondary: #4E5663;
  --muted: #6C7482;

  --hairline: rgba(17, 19, 24, 0.075);
  --specular: rgba(255, 255, 255, 0.95);
  --border: rgba(17, 19, 24, 0.055);
  --border-strong: rgba(17, 19, 24, 0.12);

  --accent: #059669;
  --accent-ink: #FFFFFF;
  --accent-solid: #059669;
  --accent-soft: rgba(5, 150, 105, 0.11);

  --water: #0284C7;
  --water-soft: rgba(2, 132, 199, 0.11);

  --amber: #D97706;
  --amber-soft: rgba(217, 119, 6, 0.11);

  --violet: #7C3AED;
  --violet-soft: rgba(124, 58, 237, 0.10);

  --danger: #E11D48;
  --danger-soft: rgba(225, 29, 72, 0.10);

  --shadow-card: 0 1px 2px rgba(17, 19, 24, 0.04), 0 8px 24px -6px rgba(17, 19, 24, 0.07);
  --shadow-glass: 0 1px 0 0 rgba(255, 255, 255, 0.95) inset, 0 12px 32px -6px rgba(17, 19, 24, 0.14), 0 2px 6px rgba(17, 19, 24, 0.05);
  --shadow-thumb: 0 1px 3px rgba(17, 19, 24, 0.12), 0 1px 1px rgba(17, 19, 24, 0.05);
  color-scheme: light;
}
```

> **Status bar / Dynamic Island:** Atualizar `index.html` e `src/store/useNutreStore.ts` (apenas o `theme-color-meta`) para `#090B0E` (dark) e `#F5F4F0` (light), evitando qualquer emenda visível no topo do iPhone 17 Pro.

### 2.2 Escala Tipográfica & Números `SF Pro Rounded`

- **Texto editorial (base):** `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif`
- **Números de saúde (`.font-rounded`):** `ui-rounded, "SF Pro Rounded", -apple-system, BlinkMacSystemFont, system-ui, sans-serif` + `font-variant-numeric: tabular-nums;` (`ui-rounded` primeiro é essencial para o WebKit do iOS ativar a SF Pro Rounded nativa!).
- **Hierarquia oficial:**
  - **Page Title:** `28px`, `font-bold`, `tracking-[-0.03em]`, `leading-[1.12]` (em Hoje: `24px` para economizar dobra).
  - **Hero Metric (`.font-rounded`):** `26px–32px`, `font-extrabold`, `tracking-[-0.03em]`, `leading-none`.
  - **Section Title:** `17px`, `font-bold`, `tracking-[-0.02em]`.
  - **iOS Grouped Header (`.nutre-section-header`):** `12px`, `font-semibold`, `uppercase`, `tracking-[0.05em]`, `color: var(--muted)`.
  - **Row Title / Body:** `15px` (`font-semibold` para rótulos de linha, `font-normal` para corpo).
  - **Meta / Caption:** `12px–13px`, `color: var(--text-secondary)` ou `var(--muted)`.

### 2.3 Vocabulário de Classes Utilitárias (`src/index.css`)

Todos os workers **devem** reutilizar estas classes exatas para garantir 100% de coesão visual:

| Classe CSS | Propósito & Definição |
| :--- | :--- |
| `.font-rounded` | SF Pro Rounded + `tabular-nums` para todos os KPIs (ml, g, kcal, kg, %, datas numéricas). |
| `.nutre-card` | Card tonal elevado (`background: var(--surface); border-radius: 24px; box-shadow: var(--shadow-card);` — **sem borda 1px pesada**; em light mode, `ring-1 ring-black/[0.03]` opcional via box-shadow). |
| `.nutre-card-tonal` | Bloco secundário suave interno (`background: var(--surface-2); border-radius: 16px;` — **sem borda**). |
| `.nutre-inset-group` | Container estilo SwiftUI `.insetGrouped` (`background: var(--surface); border-radius: 22px; box-shadow: var(--shadow-card); overflow: hidden;`). |
| `.nutre-inset-row` | Linha interna de `.nutre-inset-group` com hairline divider recuado (`16px` padrão via `::after` com `height: 1px; background: var(--hairline); transform: scaleY(0.5);` oculto em `:last-child`). |
| `.nutre-inset-row-icon` | Modificador de `.nutre-inset-row` com hairline recuado em `56px` (alinhado ao texto após ícone/checkbox circular, exatamente como iOS Reminders & Health!). |
| `.nutre-section-header` | Título de grupo externo ao `.nutre-inset-group` (`12px uppercase font-semibold tracking-[0.05em] text-[var(--muted)] px-4 mb-1.5`). |
| `.nutre-segmented` | Controle segmentado nativo iOS (`display: grid; padding: 3px; border-radius: 14px; background: var(--surface-2); gap: 2px;`). |
| `.nutre-segmented-btn` | Item do segmented control (`min-h-[34px]; border-radius: 11px; font-size: 13px; font-weight: 600; color: var(--muted); transition: all 180ms ease;`). Quando `[data-active="true"]`: `background: var(--surface-3)` no Dark / `#FFFFFF` no Light, `color: var(--text)`, `box-shadow: var(--shadow-thumb)`. |
| `.nutre-glass-bar` | Cápsula flutuante iOS 26 Liquid Glass para a Tab Bar (`background: var(--surface-glass); backdrop-filter: blur(28px) saturate(190%); -webkit-backdrop-filter: blur(28px) saturate(190%); border: 0.5px solid var(--border-strong); box-shadow: var(--shadow-glass); border-radius: 9999px;`). |
| `.nutre-glass-pill` | Pill translúcido sobre arte culinária (`background: rgba(9, 11, 14, 0.48); backdrop-filter: blur(14px) saturate(160%); -webkit-backdrop-filter: blur(14px) saturate(160%); border: 0.5px solid rgba(255, 255, 255, 0.22); color: #FFFFFF;`). |
| `.nutre-sheet` | Bottom sheet estilo iOS (`background: var(--surface); border-top: 0.5px solid var(--specular); border-radius: 32px 32px 0 0; box-shadow: 0 -20px 50px rgba(0, 0, 0, 0.45);`). |
| `.nutre-press` | Micro-interação tátil iOS (`transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease; &:active { transform: scale(0.965); }`). |
| `.pb-tabbar` | `padding-bottom: calc(104px + env(safe-area-inset-bottom));` (folga confortável para a cápsula flutuante). |
| `.nutre-wave-anim` | `@keyframes nutre-wave` global no CSS (desliza onda SVG em `5.5s linear infinite`, respeitando `prefers-reduced-motion`). |
| `.check-bounce` | `@keyframes check-bounce` (`scale(0.8) → 1.12 → 1` em `260ms` spring ao marcar água/suplemento/mercado). |

### 2.4 Floating iOS 26 Liquid Glass Tab Bar (`src/App.tsx`)

Substituir a barra fixa de borda-a-borda por uma **cápsula flutuante Liquid Glass**:
- Posicionamento: `fixed bottom-0 left-0 right-0 z-40 pointer-events-none mx-auto max-w-[430px] px-3.5 pb-[max(env(safe-area-inset-bottom),10px)]`.
- Cápsula interna: `pointer-events-auto nutre-glass-bar p-1.5 grid grid-cols-5 items-center gap-0.5`.
- Estado ativo: pill suave atrás do item (`rounded-full bg-[var(--accent-soft)] text-[var(--accent)] py-1.5`), ícone `20px` (`strokeWidth={2.3}`) + label `10px font-semibold`.
- Estado inativo: `text-[var(--muted)] py-1.5`, ícone `20px` (`strokeWidth={1.8}`) + label `10px font-medium`.
- **Badges anti-poluição:**
  - `Suplem.` (pendências urgentes do dia): bolinha discreta `w-2 h-2 rounded-full bg-[var(--amber)]` no canto superior direito do ícone (ou pill micro `min-w-[15px] h-[15px] text-[9.5px]` apenas quando `> 0`).
  - `Mercado`: pill neutro/discreto `bg-[var(--surface-3)] text-[var(--text)]` (`min-w-[16px] h-[16px] text-[9.5px] font-bold`) em vez de bolão verde gritante `31`.
- Gradiente inferior sutil (fade scrim de `40px` `from-[var(--bg)]/85 to-transparent` atrás da cápsula) para o conteúdo rolar suavemente sob o vidro com legibilidade perfeita.

---

## 3. Blueprint Detalhado por Aba

### 3.1 Aba **Hoje** (`ui-today`) — Redesign Completo da Primeira Dobra

#### Arquitetura Above-the-Fold (`402×874` · `~770px` úteis acima da Tab Bar)

```
┌──────────────────────────────────────────────┐  ~14px safe-top
│ Sexta, 25 dez                   [78 kg → 83] │  ~52px  Header Editorial Compacto
│ Boa noite, Nathan                            │
├──────────────────────────────────────────────┤  ~10px gap
│  S   T   Q   Q   S   S  [D]                  │  ~64px  Week Strip 7 Dias (Cal AI)
│  20  21  22  23  24  25 (26)  • • •          │         (mini dots Água/Prot/Supl)
├─────────────────────┬────────────────────────┤  ~12px gap
│  PROTEÍNA & ENERGIA │  HIDRATAÇÃO    [🏋️+500]│
│      ╭─────╮        │  1,75 L          48%   │  ~224px Bento Hero Unificado
│      │ 45g │        │  de 3,62 L · -450ml    │         (Proteína + Água Viva)
│      │de156│        │  ~~~~~~ onda ~~~~~~~~  │
│      ╰─────╯        │  [+200] [+350]         │
│  Faltam 111g · 124g │  [+500] [+750]         │
│  🔥 650/2.563 kcal  │                        │
├─────────────────────┴────────────────────────┤  ~8px gap
│ 💧 Próx: 18:30 (3,2L) ⌄       ↺ Desfazer 500 │  ~34px  Micro-barra Checkpoints/Undo
├──────────────────────────────────────────────┤  ~12px gap
│ ● AGORA · 20:30 · JANTAR ANTI-LANCHE         │
│ Quesadilla Crocante de Frango      54g · 8m  │  ~154px Card "Agora na sua rotina"
│ [ ✓ Já comi (+54g) ]   [🚨 SOS]   [Receita] │         (1 CTA gigante contextual!)
├──────────────────────────────────────────────┤  ~12px gap
│ SUPLEMENTOS  2/5 · 🔥0d            Gerenciar │  ~108px Strip Apple Health Meds
│ [● Creatina ✓] [● Vit C ○] [● Vit D ○] ...   │         (espreita já na 1ª dobra!)
└──────────────────────────────────────────────┘  Total 1ª dobra ≈ 700px (cabe inteiro!)
  ↓ Scroll suave: Linha do Tempo Enxuta + Refeições Registradas Hoje
```

#### Especificação dos Componentes de `Hoje`

1. **Header Editorial Compacto (`TodayView.tsx`):**
   - Esquerda: data curta (`Sexta, 25 dez` em `12px font-medium text-[var(--muted)]`) + saudação (`Boa noite, Nathan` em `24px font-bold tracking-[-0.03em]`).
   - Direita: pill compacto `.nutre-card-tonal` (`h-9 px-3 rounded-full flex items-center gap-1.5`) exibindo `78 kg` (`.font-rounded font-bold text-[13.5px]`) + seta sutil `→ 83` + chevron. Toque navega para `profile`. Zero caixa dupla com ícone quadrado.

2. **Interactive Week Strip (`WeekStrip.tsx` — novo):**
   - Constrói os **7 dias terminando em `store.todayKey`** usando `addDaysToDateKey(store.todayKey, offset)` (`offset = -6..0`).
   - Para cada dia, lê `store.logsByDate[dateKey]` e calcula 3 indicadores booleanos/parciais:
     - **Água** (`--water`): `>= 80%` da meta do dia (ou `> 0` em opacidade 40%).
     - **Proteína** (`--accent`): `>= 124g` (piso Gravl) ou `>= 80%` da meta (ou `> 0` em opacidade 40%).
     - **Suplementos** (`--violet`): todos os suplementos ativos tomados (ou parcial em 40%).
   - Layout: 7 colunas limpas (sem container com borda pesada). Dia selecionado recebe pill vertical elegante (`bg-[var(--text)] text-[var(--bg)]` para contraste editorial Cal AI, ou `bg-[var(--surface)] shadow-sm` para dia anterior inspecionado). Abaixo do número (`.font-rounded text-[14px] font-bold`), 3 micro-dots (`w-1.5 h-1.5 rounded-full`) de consistência.
   - **Interação ao tocar em um dia anterior (`selectedDateKey !== store.todayKey`):**
     - Abre logo abaixo da Week Strip um card compacto `.nutre-card p-3.5 spring-pop` com o resumo somente-leitura daquele dia (Água consumida/meta, Proteína/meta, Calorias, Suplementos tomados, lista curta de refeições) + botão pill **"Voltar para Hoje"**.
     - Mantém os controles de registro de Hoje livres de erros acidentais em datas passadas.

3. **Bento Hero Unificado (`grid grid-cols-2 gap-3`):**
   - **Tile Esquerdo — Proteína & Energia (`MacroRingsCard.tsx`):**
     - `.nutre-card p-3.5 flex flex-col justify-between min-h-[224px]`.
     - Topo: label discreto `PROTEÍNA` (`10.5px font-bold uppercase tracking-[0.06em] text-[var(--accent)]`) + badge micro de piso Gravl (`124g ✓` quando atingido, ou `2,0g/kg` discreto).
     - Centro: **Anel SVG `98×98` (`strokeWidth=9`)** com gradiente esmeralda + marcador circular do piso Gravl `124g`. Dentro do anel: `45g` (`.font-rounded text-[24px] font-extrabold`) + `de 156g` (`11px text-[var(--muted)]`).
     - Base: texto curto `Faltam 111g` (`12px font-semibold`, ou `Meta batida!` em `--accent`) + mini barra de **Calorias** (`h-1.5 rounded-full bg-[var(--surface-2)]` preenchida com gradiente âmbar) + `650 / 2.563 kcal` (`11px font-rounded text-[var(--muted)]`).
     - **Progressive disclosure:** tocar no card alterna um pequeno detalhe inline abaixo do Bento (Carbo `Xg`, Gordura `Xg` + dica contextual de `getContextualProteinTip`), mantendo a primeira dobra limpa!
   - **Tile Direito — Hidratação Viva (`HydrationCard.tsx`):**
     - `.nutre-card p-3.5 relative overflow-hidden flex flex-col justify-between min-h-[224px]`.
     - **Fundo líquido vivo (Waterllama):** Um overlay absoluto `bottom-0 inset-x-0 pointer-events-none` sobe de `0%` a `100%` da altura do card conforme `pctClamped`, com gradiente translúcido (`rgba(56, 189, 248, 0.17) → rgba(56, 189, 248, 0.05)`, ou esmeralda quando `goalReached`) e crista de onda SVG `.nutre-wave-anim`!
     - Topo: ícone `Droplets` + `%` (`.font-rounded text-[13px] font-bold text-[var(--water)]`) à esquerda; botão pill compacto de **Dia de Treino** (`🏋️ +500` ativo em `--water-soft` / `Descanso` em `--surface-2`) à direita.
     - Centro: litros consumidos em destaque (`.font-rounded text-[26px] font-extrabold leading-none`: `1,75 L`), meta abaixo (`de 3,62 L · faltam 1.870 ml` em `11px`), e micro-status de ritmo em 1 linha (`● No ritmo` / `● Beba agora` / `● Meta batida!`).
     - Base: **grade 2×2 tátil (`gap-1.5`)** de botões rápidos sem borda pesada (`bg-[var(--surface-2)]/85 backdrop-blur-sm rounded-[13px] h-[36px] text-[12px] font-bold font-rounded`): `+200`, `+350`, `+500`, `+750` (com pop azul momentâneo ao tocar e toast).
   - **Micro-barra de Checkpoints & Desfazer (logo abaixo do Bento, `~34px`):**
     - Uma única linha limpa (`flex items-center justify-between px-1`):
       - Esquerda (botão expansível): ponto colorido + `Checkpoints 2/6 · Próx 18:30 (3,2L)` + chevron. Ao tocar, abre abaixo um painel `.nutre-card p-3.5 spring-pop` com os **6 checkpoints visuais** (09:30 → 21:00) + mensagem detalhada de `pace.message` + streak de água (`waterStreakDays`).
       - Direita (quando `lastEntry` existe): botão sutil `↺ Desfazer +500ml` (`text-[11.5px] font-semibold text-[var(--muted)]`).

4. **Card "Agora na sua rotina" (`NowRoutineCard.tsx` — novo, visível na 1ª dobra!):**
   - Determina o bloco ativo via `getActiveRoutineBlock(store.profile, nowMinutes)` e destaca **a única decisão importante neste momento** com 1 CTA principal de alta visibilidade:
     - **Visual:** `.nutre-card p-4 relative overflow-hidden` com sutil faixa radial ambiente no canto superior direito correspondente ao momento (azul manhã/treino, âmbar almoço, violeta tarde, laranja/coral jantar) — **sem caixas aninhadas internas**!
     - **Cabeçalho:** ponto pulsante + `AGORA · 20:30` (`11px font-bold uppercase tracking-wider`) + badge à direita (`Feito ✓` se o bloco já foi cumprido, ou botão discreto de trocar sugestão `↻` quando há receita sugerida).
     - **Conteúdo por janela:**
       - `wake`: Título "Primeiro copo do dia" + subtexto "350ml ao acordar destravam a meta" → CTA primário `Beber +350ml agora`.
       - `breakfast`: Título da receita zero-fome sorteada (ex: `Vitamina Cremosa Pré-Treino`) + linha de meta (`41g prot · 3 min · Liquidificador`) → CTA primário `Já comi (+41g)` + secundário discreto `Ver receita`.
       - `workout`: Título "Academia · Hidratação intra-treino" + status `Dia de treino ON/OFF` → CTA primário `+500ml intra-treino`.
       - `lunch`: Título "Almoço da Mãe" + lembrete sutil se Vit D / Ômega 3 ainda não marcados → CTA primário `Registrar Almoço em 1 toque` (abre `MomsLunchSheet`).
       - `afternoon`: Título "Ponte do Whey da Tarde" + opção de 1 scoop ou upgrade sugerido → CTA primário `Marcar Whey (+24g)` (ou `Já comi upgrade`) + link `Ver upgrade`.
       - `dinner`: Título da receita anti-lanche sorteada (ex: `Quesadilla Crocante de Frango`) + meta (`54g prot · 8 min · Sanduicheira`) → CTA primário `Já comi (+54g)` + pill secundário `SOS Lanche` (abre `SosSnackSheet`) + link `Receita`.

5. **Strip de Suplementos (`SupplementsStrip.tsx` — Apple Health Medications):**
   - Cabeçalho externo `.nutre-section-header` (`SUPLEMENTOS · 2/5` + streak + botão `Gerenciar →`).
   - Lista horizontal fluida (`flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4`) ou `.nutre-inset-group` compacta de pílulas táteis (1 toque para marcar/desmarcar):
     - Cada pílula (`min-w-[132px] nutre-card !rounded-[18px] px-3 py-2.5 flex items-center gap-2.5`): círculo suave colorido com ícone de cápsula/gota + nome curto (`Creatina`, `Vit C`, `Vit D`, `Ômega 3`, `Whey`) + horário (`10:00`) + check circular à direita (`.check-bounce` ao marcar). Itens já tomados ficam calmos (`opacity-60`) e pendentes no horário atual ganham ponto âmbar discreto.

6. **Linha do Tempo Enxuta (`RoutineTimeline.tsx`):**
   - Organizada em um único `.nutre-inset-group` limpo (em vez de 6 cards separados empilhados com subcards dentro!).
   - Cada um dos 6 horários da rotina é uma `.nutre-inset-row-icon` de altura enxuta:
     - Esquerda: círculo de status (`✓` verde se feito, ponto pulsante azul se bloco atual, ícone suave se futuro).
     - Centro: horário (`14:00`) + nome do bloco + resumo do que foi registrado (ou sugestão curta de 1 linha).
     - Direita: **1 ação rápida contextual** (`+350ml`, `Registrar`, `Já comi`, `SOS`) sem empilhar 3 botões por linha!
   - Abaixo, se `todayLog.meals.length > 0`, uma seção `.nutre-inset-group` de **"Registrado Hoje"** com linhas limpas (nome + horário + `41g prot · 510 kcal` + botão discreto de remover).
   - `MomsLunchSheet.tsx` e `SosSnackSheet.tsx`: atualizar para usar `.nutre-sheet`, `.nutre-card-tonal` (removendo bordas pesadas dos cards internos) e `.font-rounded` nos macros.

---

### 3.2 Aba **Receitas** (`ui-recipes`) — Magazine Gastronômico Apetitoso

#### Problema Resolvido
Acabar com o visual "card escuro com gradiente marrom apagado + emoji pequeno" e com os 330px de filtros empilhados no topo.

#### Especificação dos Componentes de `Receitas`

1. **Header & Chrome Enxuto (`RecipesView.tsx`):**
   - **Header 1 linha (`~48px`):** Título `Receitas` (`28px font-bold tracking-tight`) à esquerda; à direita, **2 pills compactos** (eliminando a grade gigante de 2 cards abaixo da busca!):
     - Botão **Anti-Enjoamento**: pill circular/compacto com ícone `PauseCircle` + contador âmbar se `activePausedCount > 0` (toca para abrir/fechar `AntiBoredomBar`).
     - Botão **Semana**: pill `.nutre-card-tonal` com ícone `Calendar` + `${weeklyPlanCount > 0 ? `${weeklyPlanCount} · Semana` : 'Semana'}` (abre `WeeklyPlannerSheet`).
   - **Busca estilo iOS (`h-[40px]`):** `bg-[var(--surface-2)] rounded-[14px]` **sem borda** (ganha anel sutil apenas no `:focus`), ícone `Search` à esquerda e botão limpar `X` à direita.
   - **Carrossel de Momentos (1 linha limpa):** Pills horizontais (`Todas`, `Café Sem Fome`, `Upgrades Whey`, `Jantar Lanche`, `SOS 5 min`, `Favoritas`), ativo preenchido em `--text` com texto `--bg` (contraste editorial estilo NYT Cooking / Cal AI) ou `--accent-solid` com texto branco.
   - **Linha compacta de Filtros Rápidos:** `≤ 5 min`, `≤ 10 min` + equipamentos (`Sanduicheira`, `Frigideira`, etc.) em chips leves sem borda pesada (`bg-[var(--surface-2)] text-[var(--text-secondary)]`, ativo em `--accent-soft text-[var(--accent)]`).

2. **Arte Culinária Editorial (`RecipeArtwork.tsx` — novo, 100% offline):**
   - Substitui o fundo `hexToRgba(accentColor, 0.28)` por **6 atmosferas culinárias quentes e luminosas** (escolhidas por `vibes` / `proteinSource` / `slot`, funcionando lindamente em Dark e Light Mode):
     - **`latte-caramel`** *(bebível / whey café / vitamina)*: `linear-gradient(135deg, #78350F 0%, #D97706 52%, #F59E0B 100%)` + radial glow creme `#FEF3C7` (30%) + SVG delicado de espirais/gotas de espuma.
     - **`berry-cream`** *(doce / frutas / iogurte / bowl)*: `linear-gradient(135deg, #831843 0%, #DB2777 52%, #FB7185 100%)` + radial glow rosé `#FCE7F3` (26%) + SVG orgânico de círculos/folhas.
     - **`grill-ember`** *(lanche / carne / sanduicheira / fastFoodCravingKiller)*: `linear-gradient(135deg, #7C2D12 0%, #EA580C 52%, #F59E0B 100%)` + radial glow dourado `#FFEDD5` (24%) + SVG sutil de marcas diagonais de grill/chapa.
     - **`herb-golden`** *(frango / ovo / cremoso / frigideira)*: `linear-gradient(135deg, #065F46 0%, #059669 50%, #34D399 100%)` ou dourado-erva `#854D0E → #CA8A04` + SVG minimalista de folhas frescas/prato.
     - **`coastal-fresh`** *(atum / sem-fogo / leve)*: `linear-gradient(135deg, #0C4A6E 0%, #0284C7 55%, #22D3EE 100%)` + radial glow cítrico `#E0F2FE` (24%) + SVG de ondas/rodelas cítricas.
     - **`cocoa-velvet`** *(chocolate / mousse / doce proteico)*: `linear-gradient(135deg, #3B1D14 0%, #7C2D12 52%, #B45309 100%)` + brilho aveludado quente.
   - **Composição visual da arte:**
     - Iluminação de estúdio ("spot") no centro-direita + emblema culinário elevado (prato/tigela translúcida sutil em SVG com o `recipe.emoji` em `44px–52px` com sombra macia `drop-shadow(0 8px 16px rgba(0,0,0,0.32))`, dando profundidade real sem parecer ícone plano!).
     - Scrim inferior suave (`linear-gradient(to top, rgba(9,11,14,0.72) 0%, rgba(9,11,14,0.12) 55%, transparent 100%)`) garantindo contraste AAA para qualquer badge sobreposto.
     - **Overlay badges em Liquid Glass (`.nutre-glass-pill`):**
       - Canto superior esquerdo: tag de momento/vibe (`Café Sem Fome`, `Cara de Lanche`, `SOS 5 min`).
       - Canto superior direito: botões circulares de vidro `32×32` (`Heart` favorito + `CalendarPlus/Check` plano semanal).
       - Canto inferior esquerdo: **badge destaque de proteína** (`54g prot` em `.font-rounded font-extrabold` com ponto esmeralda luminoso) + `⏱ 8 min`.

3. **Carrossel "Sugeridas para Hoje" + Feed Editorial:**
   - **Carrossel horizontal (`snap-x`):** Cards `w-[268px]` com `RecipeArtwork` no topo (`h-[132px]`) e corpo editorial limpo abaixo (`p-3.5`): título em até 2 linhas (`15.5px font-bold`), subtítulo apetitoso (`12.5px text-[var(--text-secondary)] line-clamp-2`) e rodapé silencioso (`510 kcal · Liquidificador` sem borda pesada).
   - **Catálogo Completo:** Cards editoriais full-width (`nutre-card overflow-hidden`) com `RecipeArtwork` horizontal (`h-[126px]`) ou layout editorial de thumbnail largo (`104×104 rounded-[18px]` com a arte culinária rica) + título, subtítulo apetitoso, macro destacado em `.font-rounded` (`54g prot · 580 kcal · 8 min`) e chip discreto de equipamento. Preferência: **cards com banner artístico `h-[124px]` para as top/destaque e cards limpos com thumbnail artístico rico `92×92` para varredura rápida** (ou banner editorial consistente de `h-[118px]` com alta legibilidade).

4. **Detalhe da Receita & Modo Cozinha (`RecipeDetailSheet.tsx`):**
   - **Hero full-bleed** usando `RecipeArtwork` (`h-[188px]`) com handle iOS sutil, botões de vidro (Favoritar / Fechar) no topo e título editorial + tags no rodapé da arte.
   - **Macro strip 4 colunas:** 4 células `.nutre-card-tonal` (Proteína destacada em `--accent-soft` com `% da meta`) com números `.font-rounded`, zero bordas.
   - **Toggle "Modo Cozinha":** Botão pill no cabeçalho de "Modo de Preparo" que:
     1. Ativa leitura ampliada dos passos (`16.5px`, alto espaçamento, destaca o próximo passo pendente com foco visual).
     2. Solicita `navigator.wakeLock?.request('screen')` (com `try/catch` silencioso e liberação no unmount/toggle) para o iPhone não apagar a tela enquanto Nathan cozinha!
   - **Ingredientes:** Dentro de `.nutre-inset-group` com `.nutre-inset-row` e check circular estilo Apple Reminders.
   - **Rodapé sticky Liquid Glass:** 1 CTA primário sólido (`Comi essa receita · +54g`) + botão tonal compacto (`+ Mercado`).

---

### 3.3 Aba **Mercado** (`ui-market-profile`) — Apple Reminders / AnyList iOS

1. **Header com Progress Ring Integrado:**
   - Esquerda: `Mercado` (`28px font-bold`) + subtítulo dinâmico (`1 de 32 no carrinho` ou `Lista vazia`).
   - Direita: **Anel circular compacto `38×38`** mostrando `%` no carrinho (`.font-rounded text-[10.5px] font-bold`) + botão circular `+` (`w-9 h-9 rounded-full bg-[var(--accent-solid)] text-white`) que abre o formulário rápido de adicionar item.
   - **Elimina** o cardão de 220px do topo! Em seu lugar, uma **barra de ações compacta (1 linha)** logo abaixo do header:
     - Pill primário suave: `✨ Gerar da Semana` (`bg-[var(--accent-soft)] text-[var(--accent)]`)
     - Pill secundário tonal: `Copiar Whats` (`bg-[var(--surface-2)] text-[var(--text)]`)
     - Pill contextual (aparece/ativa quando `checkedCount > 0`): `Limpar (N)` (`text-[var(--danger)]`)

2. **Essenciais de 1 Toque (Horizontal Strip Limpo):**
   - Header `.nutre-section-header` ("Essenciais de 1 toque" + "Toque para somar").
   - Chips horizontais `bg-[var(--surface)] shadow-xs` (sem borda dura), com ícone `+` ou `✓` esmeralda quando já na lista, nome + quantidade discreta.

3. **Corredores em `.nutre-inset-group` (Estilo Apple Reminders):**
   - Para cada corredor:
     - **Cabeçalho FORA do card** (`flex items-center justify-between px-4 mb-1.5`): emoji discreto + nome do corredor (`13px font-bold text-[var(--text-secondary)]`) à esquerda; contador `1/4` (`.font-rounded text-[12px]`) + chevron recolher/expandir à direita.
     - **Corpo `.nutre-inset-group`:**
       - Cada item é uma `.nutre-inset-row-icon` (`min-h-[54px] px-4 py-2.5 flex items-center gap-3`):
       - **Checkbox circular estilo Apple Reminders (`w-6 h-6 rounded-full`):** vazio com anel fino `border-[1.8px] border-[var(--border-strong)]`; marcado preenchido `--accent-solid` com `.check-bounce`!
       - **Texto limpo:** Nome (`15px font-medium`, riscado e `opacity-45` quando marcado) + se houver `fromRecipes`, mostrar em texto discreto `11.5px text-[var(--muted)] truncate` (ex: *Smash Burger Duplo* — **sem caixinha/pílula cinza em volta!**).
       - **Quantidade à direita:** `.font-rounded text-[13px] font-semibold text-[var(--accent)]` (sem fundo verde sólido gritante!).
       - **Remover item:** botão discreto `w-7 h-7 text-[var(--muted)]/50 hover:text-[var(--danger)]` (elimina a poluição de 30 lixeiras destacadas na coluna direita).
   - Preservar 100% dos fluxos: prompt de plano semanal vazio + Combo Padrão, adição manual com seleção de corredor, copiar para WhatsApp, limpar marcados e esvaziar lista inteira com confirmação.

---

### 3.4 Aba **Suplementos** (`ui-market-profile`) — Apple Health Medications

1. **Header + Hero Compacto de Adesão (`~86px`):**
   - Header: `Suplementos` (`28px font-bold`) + botão circular/pill `+ Novo`.
   - Card resumo compacto `.nutre-card p-4`: esquerda com **Anel de adesão `48×48`** (`2/5` no centro em `.font-rounded`), centro com título (`Faltam 3 hoje` / `Protocolo completo!`) + aviso inline âmbar somente se `lowStockItems.length > 0`, direita com pill limpo de streak (`🔥 0d`).

2. **Timeline por Horário em `.nutre-inset-group` (Apple Health Medications):**
   - Para cada grupo (`10:00 · Café da manhã`, `14:00 · Almoço da mãe`, `17:00 · Lanche da tarde`):
     - **Cabeçalho externo ao card:** horário em `.font-rounded text-[13px] font-bold text-[var(--text)]` + `·` + `slotLabel` (`13px font-medium text-[var(--muted)]`).
     - **Container `.nutre-inset-group`:** cada suplemento é uma `.nutre-inset-row-icon` limpa e compacta (~74px fechada, permitindo ver **todos os 5 suplementos quase sem rolar**!):
       - **Esquerda — Ícone de forma farmacêutica em círculo suave (`w-10 h-10 rounded-full`):**
         - Fundo `color` com 16% de opacidade, sem borda pesada!
         - Ícone contextual SVG/Lucide na cor `item.color` (ex: cápsula `Pill` para Vit C/Ômega 3, sol/gota para Vit D, scoop/raio para Creatina/Whey).
       - **Centro (tocável para expandir detalhes!):**
         - Nome (`15.5px font-semibold`, riscado suave quando tomado) + pill inline de bônus (`+24g prot` se houver).
         - Sublinha: `dose` (`5g · 1 dosador`) + indicador discreto de estoque (`59 doses` em muted, ou `⚠ 5 restantes` em `--amber`) com **micro-barra de estoque `h-[3px] w-16 rounded-full`** ao lado!
       - **Direita — Botão Check Circular estilo Apple Health (`w-11 h-11` hit area, círculo visual `w-7 h-7 rounded-full`):**
         - Pendente: anel fino `border-[2px]` na cor neutra (ou âmbar suave se já passou do horário).
         - Tomado: preenchido `--accent-solid` com check branco e `.check-bounce`!
       - **Painel expansível ao tocar no corpo da linha (Progressive Disclosure):**
         - Revela suavemente: dica de absorção (`item.reason`) em texto limpo (sem caixa cinza pesada!), botões compactos inline `+ Repor (+15 / +30 / +60)`, `+ Comprar` (se estoque baixo), `Editar` e `Excluir` (com confirmação inline). Isso limpa 70% do ruído visual mantendo 100% das ações em 1 toque!

3. **Seção "Lembretes no iPhone" (`.nutre-inset-group` Compacta):**
   - Header `.nutre-section-header`: `LEMBRETES NO IPHONE 17 PRO`.
   - 3 linhas limpas `.nutre-inset-row-icon` dentro de um único `.nutre-inset-group`:
     1. **Importar no Calendário (.ics)** — ícone calendário esmeralda, ação principal com badge `Recomendado` + chevron.
     2. **Automação no app Atalhos (iOS)** — ícone raio âmbar, expansível com os 3 passos + botão `Copiar horários`.
     3. **Testar notificação no navegador** — ícone sino azul, exibe status inline discreto abaixo.
   - Modal de Criar/Editar suplemento: usar `.nutre-sheet` + campos tonais limpos sem bordas duras.

---

### 3.5 Aba **Perfil** (`ui-market-profile`) — Apple Health Summary + iOS Settings

1. **Header Limpo:** `Perfil` (`28px font-bold`) + avatar circular suave `38×38` com inicial `N`.

2. **Card Hero "Evolução de Peso" (`.nutre-card p-4` — ZERO sub-caixas aninhadas!):**
   - **Topo:** `78,0 kg` (`.font-rounded text-[34px] font-extrabold leading-none`) + subtítulo `Faltam 5,0 kg para 83,0 kg · 182 cm` + badge discreto `Base Gravl`.
   - **Gráfico de Curva Suave (direto no card, sem caixa em volta!):**
     - Converter polyline angular para **curva cúbica suave (Catmull-Rom / quadratic spline)** em SVG (`stroke="var(--accent)" strokeWidth="2.75"`), área degradê sutil, linha tracejada de meta `83,0 kg`, e histórico recente em texto tabular discreto (ex: `29/09 · 78,0 kg`).
   - **Barra Inline de Atualizar Peso (1 nível tonal, sem bordas):**
     - Linha limpa separada por hairline superior (`pt-3.5 mt-3.5 border-t border-[var(--hairline)]`):
       - Stepper unificado `-` | `78,0 kg` | `+` em `.nutre-card-tonal` + botão compacto `Salvar` (`--accent-solid` quando alterado).
       - Sublinha viva de recálculo em texto limpo (sem 2 sub-caixinhas brancas!): `Recalcula → 💧 3.120 ml (treino 3.620) · 🥩 156 g/dia` (com delta destacado quando o peso muda!).

3. **Grupo 1 — Metas Dinâmicas (`.nutre-inset-group` + `.nutre-segmented`):**
   - Header `.nutre-section-header`: `METAS DINÂMICAS`.
   - **Linha 1 — Água por kg:** label + valor atual (`3.120 ml base`) no topo + **`.nutre-segmented` 3 colunas** (`35`, `40`, `45 ml/kg`).
   - **Linha 2 — Bônus dia de treino:** label + total treino (`3.620 ml`) + **`.nutre-segmented` 3 colunas** (`0`, `+500`, `+750 ml`).
   - **Linha 3 — Meta de Proteína:** label + valor (`156 g/dia`) + **`.nutre-segmented` 4 colunas** (`1,6`, `1,8`, `2,0`, `2,2 g/kg`) + nota discreta `Piso Gravl: 124 g/dia`.
   - **Linha 4 — Calorias/dia:** `.nutre-inset-row` horizontal com ícone chama + `Calorias` à esquerda e **stepper iOS unificado** (`-` `2.563` `+`) à direita (com botão micro `Padrão` se diferente de 2563).
   - **Linha 5 — Meta de Peso:** `.nutre-inset-row` horizontal com ícone balança + `Meta de peso` à esquerda e **stepper iOS unificado** (`-` `83,0 kg` `+`) à direita.

4. **Grupo 2 — Horários da Rotina (`.nutre-inset-group` estilo Apple Clock/Sleep):**
   - Header `.nutre-section-header`: `HORÁRIOS DA ROTINA`.
   - 7 linhas limpas `.nutre-inset-row` (acabando com a grade de 7 caixinhas!):
     - Esquerda: nome do marco (`Acordar`, `Café da manhã`, `Academia (início)`, `Academia (fim)`, `Almoço da mãe`, `Whey / Tarde`, `Jantar`).
     - Direita: `<input type="time">` estilizado como pill nativo iOS (`bg-[var(--surface-2)] rounded-lg px-2.5 py-1 text-[14px] font-semibold font-rounded text-[var(--text)]`).

5. **Grupo 3 — Aparência & App (`.nutre-inset-group`):**
   - Header `.nutre-section-header`: `APARÊNCIA & APP`.
   - Linha 1: `.nutre-segmented` 2 colunas (`Escuro OLED` | `Claro`).
   - Linha 2: botão `.nutre-inset-row-icon` "Instalar na Tela de Início do iPhone" com ícone smartphone esmeralda e chevron à direita (abre `IosInstallGuideSheet`, também atualizado para `.nutre-sheet`).

6. **Grupo 4 — Dados Locais (`.nutre-inset-group`):**
   - Header `.nutre-section-header`: `BACKUP LOCAL · ZERO LOGIN`.
   - Linha 1: `Exportar backup (.json)` (ícone download azul + chevron).
   - Linha 2: `Importar backup (.json)` (ícone upload esmeralda + chevron).
   - Linha 3: `Restaurar padrão do Nathan` (texto `--danger` estilo botão destrutivo iOS, preservando dupla confirmação).

---

## 4. Divisão Exata de Tarefas & Matriz de Propriedade

> **Ordem de execução recomendada:** `app-core` primeiro (define tokens/classes globais e Tab Bar), seguido em paralelo por `ui-today`, `ui-recipes` e `ui-market-profile`. **Nenhum worker deve editar arquivos fora de sua coluna.**

| Worker | Arquivos de Propriedade Exclusiva | Entregáveis-Chave |
| :--- | :--- | :--- |
| **`app-core`** | • `index.html`<br>• `src/index.css`<br>• `src/App.tsx`<br>• `src/store/useNutreStore.ts` *(SOMENTE os 2 hex do `theme-color-meta`: `#090B0E` / `#F5F4F0`!)* | • Tokens Dark OLED (`#090B0E`) e Warm Alabaster (`#F5F4F0`).<br>• Classes `.font-rounded`, `.nutre-card`, `.nutre-card-tonal`, `.nutre-inset-group`, `.nutre-inset-row`, `.nutre-inset-row-icon`, `.nutre-section-header`, `.nutre-segmented`, `.nutre-segmented-btn`, `.nutre-glass-bar`, `.nutre-glass-pill`, `.nutre-sheet`, `.nutre-press`, `.nutre-wave-anim`, `.check-bounce`.<br>• Floating iOS 26 Liquid Glass Tab Bar com badges discretos e fade scrim inferior. |
| **`ui-today`** | • `src/components/today/TodayView.tsx`<br>• `src/components/today/WeekStrip.tsx` *(novo)*<br>• `src/components/today/NowRoutineCard.tsx` *(novo)*<br>• `src/components/today/HydrationCard.tsx`<br>• `src/components/today/MacroRingsCard.tsx`<br>• `src/components/today/SupplementsStrip.tsx`<br>• `src/components/today/RoutineTimeline.tsx`<br>• `src/components/today/MomsLunchSheet.tsx`<br>• `src/components/today/SosSnackSheet.tsx`<br>• `src/components/today/todayHelpers.ts` | • 1ª dobra completa em `402×874`: Header compacto + Week Strip 7 dias (interativa com `logsByDate`) + Bento 2 colunas (Proteína Ring/Calorias + Água Líquida Viva 2×2) + Micro-barra Checkpoints/Desfazer + Card contextual "Agora na sua rotina" + peek de Suplementos.<br>• `SupplementsStrip` estilo Apple Health Medications.<br>• `RoutineTimeline` enxuta em `.nutre-inset-group` + sheets atualizados para `.nutre-sheet`. |
| **`ui-recipes`** | • `src/components/recipes/RecipesView.tsx`<br>• `src/components/recipes/RecipeArtwork.tsx` *(novo)*<br>• `src/components/recipes/RecipeDetailSheet.tsx`<br>• `src/components/recipes/AntiBoredomBar.tsx`<br>• `src/components/recipes/WeeklyPlannerSheet.tsx`<br>• `src/components/recipes/recipeMeta.ts` | • Header enxuto (pills compactos Anti-Enjoamento + Semana), busca borderless iOS, filtros limpos.<br>• `RecipeArtwork` com 6 atmosferas culinárias luminosas (zero gradiente marrom apagado!), SVG culinário de estúdio + overlays `.nutre-glass-pill`.<br>• Carrossel magazine "Sugeridas para Hoje" + catálogo escaneável.<br>• `RecipeDetailSheet` com hero full-bleed, toggle **Modo Cozinha** (fonte ampliada + Wake Lock opcional) e ingredientes `.nutre-inset-group`. |
| **`ui-market-profile`** | • `src/components/shopping/ShoppingView.tsx`<br>• `src/components/supplements/SupplementsView.tsx`<br>• `src/components/profile/ProfileView.tsx`<br>• `src/components/profile/IosInstallGuideSheet.tsx` | • **Mercado:** Progress ring no header, toolbar compacta, corredores `.nutre-inset-group` estilo Apple Reminders com check circular e divisores hairline recuados.<br>• **Suplementos:** Resumo compacto + grupos por horário estilo Apple Health Medications (ícone farmacêutico colorido, check circular `44×44`, micro-barra de estoque, dica/repor expansível ao tocar) + lembretes `.ics`/Atalhos em `.nutre-inset-group`.<br>• **Perfil:** Hero limpo 78→83 kg com curva Bezier suave + stepper inline de peso (zero 4 níveis de caixas!) + grupos `.nutre-inset-group` com `.nutre-segmented` nativos e 7 linhas limpas de horário. |

### Checklist de Qualidade & Aceite (para Validação Final)

- [ ] `npm run typecheck && npm run build` passa com 0 erros.
- [ ] **Primeira dobra (`402×874`) da aba Hoje** exibe simultaneamente: Header + Week Strip + Bento (Proteína & Água) + Card "Agora na sua rotina" (sem precisar rolar!).
- [ ] **Ambos os temas (Dark OLED `#090B0E` e Light Alabaster `#F5F4F0`)** validados visualmente com contraste AA+, zero "box-in-box-in-box" e zero overflow horizontal.
- [ ] **Tab Bar flutuante Liquid Glass** não cobre conteúdo nem botões primários no fim do scroll (`.pb-tabbar`).
- [ ] **100% dos fluxos preservados:** adicionar/desfazer água, dia de treino, almoço da mãe + lembrete Vit D/Ômega 3, SOS lanche, anti-enjoamento (pausar proteína/receita + sortear), plano semanal → gerar lista mercado, copiar WhatsApp, repor estoque de suplementos, baixar `.ics`, atualizar peso recalculando água/proteína, exportar/importar JSON e alternar Dark/Light.
