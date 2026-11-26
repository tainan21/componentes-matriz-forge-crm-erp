# SeuMei — Continuidade da Etapa 7 e verificação final

**Estado:** Etapa 7 (G1–G5) implementada e verificada. **Implementação travada** a partir daqui: os itens restantes (seção 5) só devem ser feitos com autorização explícita, porque mexem no shell ou na persistência.

## 1. Resumo executivo

| Marco | Situação | Como foi comprovado |
|---|---|---|
| Etapas 0–6 (absorção, fundação, conversas, registros, vendas/atendimento, crescimento, analytics/surpresas) | Concluídas | Histórico + suíte atual verde (40 arquivos, 360 testes, incluindo `architecture.test.ts`). O `RELATORIO-SPRINT-M1-M2.md` detalha até a Etapa 1 e agora a Etapa 7; as Etapas 2–6 não têm seção própria no relatório (ver 5.6) |
| Etapa 7 — G1 a G5 | **27,5 de 29 critérios comprovados (≈ 95%)** | Tabela da seção 3 |
| Programa inteiro (8 marcos, peso igual) | **≈ 99%** | (7 + 0,95) ÷ 8 |

**Os "90%" do histórico estavam otimistas.** Na retomada, o `pnpm verify` **não estava verde** (1 erro de lint e 1 teste de arquitetura falhando), não havia teste de gramáticas nem de literais, os voice packs só estavam no diálogo de confirmação e o Laboratório não existia na interface. Tudo isso foi fechado nesta rodada.

## 2. O que foi feito nesta rodada

| Arquivo | Mudança |
|---|---|
| `apps/seumei/erp/src/screens/erp/relationship/broadcast-panel.tsx` | `Date.now()` no render trocado por `useNow()` (erro de lint `react-hooks/purity`) |
| `apps/seumei/erp/src/screens/suite/today-queue.tsx` | Movido de `screens/crm/` para a suíte: o Início do ERP e o Hoje do CRM usam o mesmo componente sem violar a fronteira ERP ↛ CRM |
| `screens/erp/home/home-screen.tsx`, `screens/crm/crm-today.tsx` | Importam de `@/screens/suite/today-queue` |
| `packages/matrizlib/themes/src/grammar.ts` | `VoicePack` ganhou `dismiss` e `loadError`; concordância de gênero (corrigiu "Venda registrado."); `contrastPairsFor()` — mesma fonte de pares para o teste puro e o Laboratório |
| `packages/matrizlib/themes/src/scope.tsx` + `index.ts` | `<Voice line="…" />`: fala de sistema da gramática ativa, usável a partir de componentes de servidor |
| `packages/matrizlib/blocks/src/toast.tsx` | Rótulo de dispensar vem do pack |
| `packages/matrizlib/blocks/src/overlay.tsx` | `ConfirmDialog.confirmLabel` opcional, padrão = `voice.confirm` |
| `packages/matrizlib/primitives/src/flow.tsx` | `UndoToast`: "Desfazer" e dispensar vêm do pack |
| `packages/matrizlib/ui/src/components.tsx` | `SystemState` (falha) usa `voice.loadError` (texto do Balcão idêntico ao anterior) |
| `packages/matrizlib/shells/src/smart-sidebar.tsx` + `tokens/css/grammar.css` | Item do menu lê `--nav-item-h` (`data-slot="nav-item"`): Balcão 36 px (igual ao anterior), Painel e Cupom 30 px, Vitrine 40 px, Calmo 48 px (51 px com a base de 17 px) |
| `apps/seumei/erp/src/screens/erp/system/appearance/grammar-lab.tsx` | **Laboratório** (nova aba "Gramática") |
| `apps/seumei/erp/src/screens/erp/system/appearance/grammar-preview.tsx` | Prévias reais em `ThemeScope`: Início, Tabela (`DataTable` + vazio), Formulário, Conversa, toast com a voz da gramática |
| `apps/seumei/erp/src/screens/erp/system/appearance/appearance-screen.tsx` | Aba `grammar` (`?aba=grammar`) |
| `packages/matrizlib/themes/src/grammar.test.ts` (novo) | Registro, leitura tolerante, blocos CSS, movimento reduzido, voice packs, AA/AAA, snapshot do WhatsApp (30 testes) |
| `packages/matrizlib/literals.test.ts` (novo) | Lint de literais da Regra 1 |
| `docs/RELATORIO-SPRINT-M1-M2.md` | Seção 7 (Etapa 7) |

## 3. Checklist da Etapa 7 com evidência

Legenda: ✅ comprovado · ◐ parcial (meio critério) · ⬜ pendente

### G1 — Gramática e tokens (5 de 6)
- ✅ `Grammar` tipado, ids registrados, `DEFAULT_GRAMMAR = 'balcao'`.
- ✅ Leitura tolerante: ausente, desconhecido ou travado → Balcão (teste + HTML do servidor conferido no navegador).
- ✅ `data-grammar` e `data-density` no `<html>`; `data-grammar-scope` / `data-density-scope` nas prévias, sem tocar no documento.
- ✅ Temas antigos continuam como tintas; nada removido.
- ◐ Balcão sem regressão: comprovado por tokens (o Balcão não tem bloco próprio) e por medida (menu com 36 px). **Falta o diff de pixels antes × depois** pedido no aceite.
- ◐ Densidade: 2 níveis (`standard`, `compact`). A tabela da especificação cita também "operacional" e "espaçosa", e o padrão de densidade de cada gramática (`defaults.density`) ainda não é aplicado sozinho.

### G2 — MatrizLib (3,75 de 4)
- ◐ Button, Input, Select, Card/Panel, StatCard, Badge, Tabs, Dialog/Sheet, Toast, DataTable e Charts em tokens. Sidebar/Nav: só a densidade do item; as variantes **estruturais** (`topbar-large`, `rail`, `sidebar-labeled`) não trocam o shell.
- ✅ Nenhum `if (grammar === …)`: as variantes vêm de CSS `[data-grammar]` + `data-slot`.
- ✅ `literals.test.ts`: zero ocorrências (allowlist só dos arquivos que **são** a fonte das tintas).
- ✅ Foco (`--focus-width/offset`, 3 px no Calmo) e `prefers-reduced-motion` / `data-motion=reduced` zerando duração e deslocamento (teste).

### G3 — Gramáticas (5 de 5)
- ✅ Balcão, Caderno, Painel, Vitrine, Calmo, WhatsApp.
- ✅ Surpresas Lambe-lambe e Cupom com identidade própria; Balcão continua sendo o primeiro e o padrão.
- ✅ WhatsApp `locked`, fora de `selectableGrammars()`, recusado em cookie e preferência, pintado só pelo CRM com `wppcrm`; snapshot dos tokens.
- ✅ AA nas 12 combinações (+ 4 das surpresas); AAA (7:1) no Calmo em todos os pares.
- ✅ Verde WhatsApp em texto pequeno via `--whatsapp-strong` (teste existente `crm-design-systems.test.ts`).

### G4 — Voice packs (3 de 3)
- ✅ Packs tipados: sucesso, criação, remoção, erro, tentar de novo, vazio, dica de vazio, confirmação, confirmar, cancelar, desfazer, dispensar, falha de carga.
- ✅ Integrados em ConfirmDialog, Toast, UndoToast e SystemState; títulos de vazio continuam vindo das telas (são texto de domínio).
- ✅ Testes: completude, Balcão idêntico ao texto atual, tom da tabela, gênero, fallback.

### G5 — Laboratório (6 de 6)
- ✅ Prévias reais lado a lado (atual × candidata) em escopo isolado.
- ✅ Tinta, modo, densidade e tela ao vivo; contraste medido nos tokens reais renderizados (alvo AA, AAA no Calmo).
- ✅ "Aplicar só para mim" (respeita `policy.allowPersonal`) e "Aplicar para a empresa" (só com `settings.manage`).
- ✅ Desfazer por 10 s no aviso (testado: Painel → Desfazer → Balcão, mesma rota).
- ✅ Persistência tolerante: empresa + override pessoal; o WhatsApp do CRM só pinta o DOM e não sobrescreve o cookie.
- ✅ Sem flash: script inline no `<head>` aplica a gramática do cookie antes do primeiro paint.

### Verificação final (4,75 de 5)
- ✅ `pnpm verify`: typecheck ok · lint 0 erros e 0 avisos · 40 arquivos, 360 testes.
- ✅ `pnpm build:check`: ok, 99 páginas.
- ◐ Navegador: 1280 e 360 px, claro e escuro, Início, Clientes (tabela), Laboratório (Início, Tabela, Formulário, Conversa) e inbox do CRM. Não foi feita a matriz completa "cada gramática × cada tela real do app" (o Laboratório cobre as quatro telas em cada gramática).
- ✅ Trocar gramática não mudou rota, dados nem permissões.
- ✅ Relatório atualizado.

**Método:** critérios comprovados ÷ critérios totais = 27,5 ÷ 29 = **94,8%** na Etapa 7. Programa: (7 marcos + 0,948) ÷ 8 = **99,3%**.

## 4. Limite de segurança (trava)

Não fazer sem autorização explícita: trocar a estrutura do shell (topo/trilho), criar níveis novos de densidade, migrar dados de preferência, publicar, fazer push ou remover temas legados. Backend e SSO continuam fora do escopo do front-end.

## 5. Próximos passos (para chegar a 100%)

1. **Diff visual do Balcão (G1).** Gerar capturas do commit `1fb4c8b` (antes desta rodada) e do atual em Início, Clientes, um formulário e o inbox, a 360 e 1280 px, no claro e no escuro, e comparar pixel a pixel. Aceite: diferença zero (ou só o que for intencional, documentado).
2. **Densidade em 4 níveis (G1).** Adicionar `operational` e `spacious` a `Density` (`domain/theme/policy.ts`) e ao CSS (`seumei.css` `[data-density=…]`), com leitura tolerante (valor desconhecido → `standard`). Opção "Usar a densidade da gramática" que aplica `defaults.density`. Exige ajustar o `SegmentedControl` em Para você, Empresa e no Laboratório.
3. **Variantes estruturais de navegação (G2).** `nav: 'topbar-large'` (Vitrine), `'rail'` (WhatsApp, já existe `ExperienceRail`), `'sidebar-labeled'` (Calmo: rótulos sempre visíveis, sem modo trilho) e `'sidebar-ruled'` (Caderno: divisores tracejados). Ler a variante de `findGrammar(useGrammarId()).variants.nav` **em um só lugar** (`WorkspaceShell`), nunca espalhado.
4. **Matriz completa no navegador.** As 8 gramáticas × claro/escuro × 360/1280 em Início, Clientes, Novo cliente e `/crm/inbox`. Registrar só os problemas.
5. **Fontes.** As fontes das gramáticas já são declaradas com `preload: false` (só baixam quando usadas). Opcional: mover Fraunces também para `preload: false` se nenhum tema da tinta a usar.
6. **Relatório das Etapas 2–6.** O `RELATORIO-SPRINT-M1-M2.md` não tem seções próprias para elas. Escrever um resumo a partir do código e dos testes (`domain/crm/*`, `domain/relationship/*`, `screens/crm/*`) — sem mudar código.
7. **Backend (fora do escopo do front-end).** Persistir `grammar` na empresa e o override por membro na API real; transporte da outbox; SSO pelo Hub (ver `SEUMEI-CONTRATOS-API.md`).

## 6. Documentos de referência (anexar na próxima conversa)

1. Prompt original completo do usuário (conversa inicial: contrato de onboarding, fronteiras ERP/CRM, etapas, entregáveis).
2. `SEUMEI-PROMPT-GRAMATICAS-DS.md` — prompt e aceite da biblioteca de DS (G1–G5, regras, verificação por etapa).
3. `SEUMEI-GRAMATICAS-DS.md` — doc auxiliar: Gramática × Tinta × Modo × Densidade, 3 níveis de tokens, tabela das 6 gramáticas, interface `Grammar`, Laboratório, 6 regras, aceite G1–G5.
4. Este documento (`docs/CONTINUIDADE-ETAPA-7-VERIFICACAO-FINAL.md`).
5. `docs/RELATORIO-SPRINT-M1-M2.md` — seções 5–7.
6. `docs/SEUMEI-CONTRATOS-API.md` — ports, eventos, SSO (presente no repositório).
7. Anexos históricos, se ainda existirem: **PLANO-FASE-FINAL** (F1/F2/F3), **SEUMEI-ABSORCAO-CRM** (arquitetura, LGPD, mobile, plano das etapas) e o zip `matriz-crm-3` (tokens originais do WhatsApp). `docs/SEUMEI-ABSORCAO-CRM.md` **não está** no repositório; usar o anexo.

Mapa rápido do código da Etapa 7:

- Tokens: `packages/matrizlib/tokens/css/grammar.css` (gramáticas) e `seumei.css` (tintas, modo, densidade)
- Registro e voz: `packages/matrizlib/themes/src/grammar.ts`; hooks `useGrammarId`, `useVoice` e `<Voice>` em `scope.tsx`
- Sincronização e persistência: `apps/seumei/erp/src/screens/suite/appearance.tsx` (`useGrammar`, `AppearanceSync`), `domain/theme/shell.ts` (`GRAMMAR_COOKIE`), `domain/theme/preferences.ts`, `app/layout.tsx` (`firstPaintScript`), `mocks/store.tsx` (`setGrammar`)
- Laboratório: `screens/erp/system/appearance/grammar-lab.tsx` e `grammar-preview.tsx`
- Testes: `themes/src/grammar.test.ts`, `packages/matrizlib/literals.test.ts`, `domain/theme/crm-design-systems.test.ts`, `architecture.test.ts`

## 7. Prompt novo (prompt antigo + doc auxiliar + o que falta da Etapa 7 + verificação final)

```text
Trabalhe no monorepo SeuMei (packages/matrizlib + apps/seumei/erp). Escopo 100% front-end.
Textos de interface em português.

LEIA PRIMEIRO, nesta ordem:
1. docs/CONTINUIDADE-ETAPA-7-VERIFICACAO-FINAL.md (estado real, checklist com evidência, próximos passos)
2. SEUMEI-GRAMATICAS-DS.md (anexo: conceito, tokens, as 6 gramáticas, variantes, laboratório, regras, etapas)
3. SEUMEI-PROMPT-GRAMATICAS-DS.md (anexo: prompt e aceite G1–G5)
4. docs/RELATORIO-SPRINT-M1-M2.md (seções 5–7) e docs/SEUMEI-CONTRATOS-API.md
5. O prompt original completo e os anexos PLANO-FASE-FINAL e SEUMEI-ABSORCAO-CRM, se enviados
Depois leia o código citado na seção 6 da continuidade. O histórico não substitui a inspeção do checkout.

CONTEXTO: Design System = Gramática (data-grammar) × Tinta (data-theme) × Modo (data-mode) ×
Densidade (data-density). G1–G5 estão implementados e verificados (Etapa 7 ≈ 95%, programa ≈ 99%).
Balcão é o padrão e não pode mudar; WhatsApp é travada (locked, snapshot); Lambe-lambe e Cupom são
as surpresas. pnpm verify e pnpm build:check estavam verdes no fim da última rodada.

ANTES DE MUDAR QUALQUER COISA: confirme branch/commit, git status, e rode pnpm verify. Se não estiver
verde, corrija isso primeiro e registre a causa.

ENTREGAS que faltam, em ordem (seção 5 da continuidade):
P1 Diff visual do Balcão: capturas do commit 1fb4c8b × atual em Início, Clientes, Novo cliente e
   /crm/inbox, 360 e 1280 px, claro e escuro. Aceite: diferença zero ou só mudança intencional documentada.
P2 Densidade em 4 níveis (standard, compact, operational, spacious) com leitura tolerante e a opção
   "Usar a densidade da gramática" (defaults.density). Sem migração destrutiva.
P3 Variantes estruturais de navegação (topbar-large, rail, sidebar-labeled, sidebar-ruled) lidas em um
   só lugar (WorkspaceShell) a partir de findGrammar(id).variants.nav. Nada de if (grammar === …)
   espalhado. Balcão continua com a sidebar atual.
P4 Matriz no navegador: 8 gramáticas × claro/escuro × 360/1280 em Início, Clientes, Novo cliente e
   inbox. Registrar só problemas, sem prints em massa.
P5 Resumo das Etapas 2–6 no relatório, a partir do código e dos testes, sem mudar código.

REGRAS (iguais às do doc auxiliar): só tokens nos componentes (literals.test.ts tem de continuar
zerado); next/font só da gramática ativa; trocar gramática não muda rotas, dados nem funções; AA em
toda gramática × modo e AAA no Calmo (grammar.test.ts); prefers-reduced-motion respeitado;
persistência tolerante (padrão balcao) com override por usuário; sem flash (script inline no head).
Não introduza backend nem mexa em contratos de API. Se surgir risco de perda de dados ou decisão
sensível, pare e pergunte.

VERIFICAÇÃO FINAL: pnpm verify, pnpm build:check e o smoke test de P4. Atualize o relatório e a
continuidade com o checklist (✅/◐/⬜), o percentual com método explícito (critérios comprovados ÷
total), os arquivos alterados e as pendências de backend. Não declare 100% sem evidência de cada critério.
```
