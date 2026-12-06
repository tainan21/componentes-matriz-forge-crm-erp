# SEUMEI — Product Baseline

> Auditoria do estado atual, feita somente por leitura de código (sem execução de telas).
> Data: 06/12/2026 · Branch com 27 commits · Último commit: `45ae95e feat: add forecast, lost reasons, gallery demo, integrations redirect`
> Objetivo: permitir continuar o desenvolvimento de forma incremental, sem reconstruções.

---

## 0. Resumo executivo

| Item | Estado |
|---|---|
| Produto | SeuMei — ERP + CRM para pequeno negócio brasileiro (MEI/ME), com loja pública, agendamento e onboarding guiado por tipo de negócio |
| Stack | Next.js 16.3.3 (App Router, Turbopack) · React 19 · Tailwind v4 · Base UI · Zod 4 · Vitest 5 · pnpm workspace |
| Fase | **Protótipo funcional de alta fidelidade ("visual lab")**: toda a UI e as regras de domínio existem; **persistência é em memória + cookie** (decisão: sem backend/banco nesta fase) |
| Telas | ~130 `page.tsx` (ERP ~105, CRM 16, públicas 5, utilitárias 4) |
| Rotas de API | 5 handlers (`/api/stripe/return`, `/api/stripe/webhook`, `/api/t`, `/l/[slug]`, `/demo/start`) |
| Integração real | **Stripe** (assinatura do plano, modo teste) — única integração externa ativa |
| Qualidade | `tsc` limpo · 389 testes passando (46 arquivos) · 0 TODO/FIXME · `ignoreBuildErrors` removido · testes de arquitetura, contraste e fonte ativos |
| Bloqueio para produção | Persistência (dados somem em cold start/instância nova), autenticação real, e-mail transacional |

---

## 1. Decisões existentes (preservar)

1. **Sem backend/banco nesta fase.** Estado vive em `mocks/store.tsx` (cliente) + repositório em memória do servidor (`domain/onboarding/repository.ts`, `domain/edge/memory.ts`) + cookie assinado de snapshot (`domain/onboarding/snapshot-cookie.ts`).
2. **Stripe é a fonte da verdade do plano.** O retorno do checkout é verificado no servidor (`app/api/stripe/return/route.ts`) e aplica o plano via `confirmPayment` no domínio de onboarding; customerId guardado no snapshot para o portal.
3. **Arquitetura em camadas com teste que a impõe** (`src/architecture.test.ts`): `domain/` não importa de `screens/`; telas do CRM não podem ter “envio em massa”; CRM fala com ERP por **port/adapter** (`adapters/erp-crm-port.ts`).
4. **matrizlib é a design system/lib interna** (`packages/matrizlib/*`), consumida como `@matriz/*` via workspace. Tokens/temas/gramáticas vêm dela; o app não define cores próprias.
5. **Design systems = tema (cores) × gramática (forma/tipo/movimento).** Contraste é garantido por construção e por teste (`themes/src/contrast.test.ts`). Fonte de efeito (`--type-display`) só em títulos; números usam `font-data` (teste `display-font.test.ts`).
6. **Módulos por capability.** `domain/modules/registry.ts` define 13 módulos; menu, onboarding e permissões derivam dele (teste garante que todo item de menu tem dono).
7. **Auth de protótipo:** `proxy.ts` cria cookie `seumei_company` (sessão sandbox). OTP por e-mail existe (`domain/auth/otp.ts`, HMAC, TTL 10 min, 5 tentativas).
8. **Rotas duplicadas resolvidas por redirect**, nunca removendo o endereço (links antigos continuam vivos).
9. **Segurança de headers** em `next.config.mjs` (nosniff, referrer-policy, permissions-policy). Sem `X-Frame-Options` (o app é exibido em iframe na prévia).

---

## 2. Arquitetura

```
/ (raiz do workspace — scripts dev/build/test apontam para apps/seumei/erp)
├─ apps/
│  ├─ seumei/erp/          ← APP PRINCIPAL (Next.js)
│  │  ├─ app/              rotas (App Router)
│  │  ├─ proxy.ts          sessão sandbox (cookie seumei_company)
│  │  └─ src/
│  │     ├─ domain/        regras puras + contratos Zod (26 áreas, ver §5)
│  │     ├─ adapters/      port ERP→CRM, imagens
│  │     ├─ actions/       server actions (onboarding)
│  │     ├─ mocks/         estado do ERP/CRM em memória (store, seeds, selectors, types)
│  │     ├─ screens/       telas (auth, common, crm, erp/*, onboarding, public, suite)
│  │     └─ formatters/
│  └─ matrizlib/           vitrine/documentação da lib (rota /matrizlib)
├─ packages/matrizlib/
│  ├─ tokens      CSS base, utilitários (font-data, keyframes)
│  ├─ themes      30 temas + gramáticas + recipe de contraste
│  ├─ primitives  Button, Input, Upload (BlobUploader), Checkbox…
│  ├─ ui          componentes compostos (StatCard…)
│  ├─ blocks      DataTable, CommandPalette, Overlay, Toast, Skeletons, Tour, ImageGallery, Workflows, Conversation, Record, useAction
│  ├─ shells      ERP/CRM shell, navegação
│  ├─ product-ui  telas específicas do SeuMei (home ERP)  ⚠ ver risco R6
│  ├─ react-utils hooks
│  └─ intake      scanner (matriz:scan)
├─ docs/          13 documentos de produto/engenharia (manifesto, direção, contratos API, sprints)
└─ data/          3 briefs/decisões (.docx)
```

**Fluxo de dados hoje**

```
Onboarding (server action) → repositório em memória + cookie snapshot
                                    ↓
ERP/CRM (client) ← mocks/store.tsx (seed por tipo de negócio) ← adapters (CRM)
Loja/agenda públicas → /api/t (beacon) → edge/memory (telemetria em memória)
Plano → Stripe Checkout → /api/stripe/return → confirmPayment → snapshot
```

**Configuração**: `next.config.mjs` carrega `.env*` da raiz, `turbopack.root` = workspace, `images.unoptimized`, `serverActions.bodySizeLimit 4mb`. `vercel.json`: build `pnpm build`, output `apps/seumei/erp/.next`.

---

## 3. Dependências

| Pacote | Versão | Uso |
|---|---|---|
| next | 16.3.3 | framework |
| react / react-dom | 19 | UI |
| @base-ui/react | ^1.5 | primitivos acessíveis |
| tailwindcss + @tailwindcss/postcss | ^4.3 | estilo |
| zod | ^4.6 | contratos/validação |
| motion | ^14 | animação |
| lucide-react | ^1.16 | ícones |
| class-variance-authority, clsx, tailwind-merge | — | variantes/classes |
| tw-animate-css | ^1.4 | animações utilitárias |
| @vercel/analytics | 1.6.1 | analytics |
| server-only | — | guarda de módulos servidor |
| shadcn | ^4.11 | CLI (dev) |
| vitest | ^5 | testes |
| eslint + eslint-config-next | 9 / 16 | lint |
| typescript | 5.7.3 | tipos |

Stripe é chamado via **REST** (`domain/billing/stripe.ts`), sem SDK.

**Variáveis de ambiente**

| Variável | Status | Uso |
|---|---|---|
| `STRIPE_SECRET_KEY` | configurada | checkout, portal, verificação |
| `STRIPE_WEBHOOK_SECRET` | configurada | assinatura do webhook |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` / `STRIPE_PUBLISHABLE_KEY` | configuradas | não essenciais (checkout hospedado) |
| `AUTH_OTP_SECRET` | **ausente** | sem ela, chave por processo (códigos não sobrevivem a restart) |
| `RESEND_API_KEY` | **ausente** | envio real de e-mail (OTP/convites) |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SEUMEI_CRM_URL` | opcionais | origem/links |
| `NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL`, `STRIPE_MCP_KEY` | presentes, não usadas | — |

---

## 4. Inventário de rotas

Legenda **Status**: ✅ funcional (no escopo de protótipo) · 🟡 incompleto · ↪ redirect (duplicata resolvida) · ⚠ duplicada sem resolução
Legenda **Classe**: **L** essencial para lançamento · **M** melhoria necessária · **F** evolução futura

### 4.1 Públicas / entrada

| Rota | Função | Status | Classe |
|---|---|---|---|
| `/onboarding` | Onboarding guiado (tipo de negócio → módulos → design system → prévia) | ✅ | L |
| `/entrar` | Login por OTP | 🟡 sem envio real de e-mail | L |
| `/convite/[token]` | Aceite de convite de equipe | 🟡 depende de e-mail | L |
| `/loja/[slug]` | Loja pública | 🟡 checkout = demo, sem cobrança | L |
| `/agendar/[slug]` | Agendamento público | ✅ | L |
| `/demo/start` (route) | Entra direto na empresa demo | ✅ | M |
| `/l/[slug]` (route) | Link curto rastreável | ✅ memória | M |
| `/matrizlib` | Vitrine da design system | ✅ | F (interno) |

### 4.2 ERP — núcleo de venda

| Rota | Status | Classe |
|---|---|---|
| `/erp` → `/erp/dashboard` (ou `/onboarding` sem empresa) | ↪ | L |
| `/erp/dashboard` | ✅ | L |
| `/erp/orders`, `/[id]`, `/[id]/comanda`, `/new` | ✅ | L |
| `/erp/cash-register` | ✅ | L |
| `/erp/pickup`, `/pickup/display` | ✅ | M |
| `/erp/delivery`, `/[id]` | ✅ | M |
| `/erp/tables`, `/reservations` | ✅ | M |
| `/erp/kitchen` | ✅ | M |
| `/erp/returns` | ✅ | M |
| `/erp/service-orders` | ✅ | M |

### 4.3 ERP — catálogo, produção, estoque, compras

| Rota | Status | Classe |
|---|---|---|
| `/erp/products`, `/[id]`, `/[id]/edit`, `/[id]/recipe`, `/new`, `/import`, `/export` | ✅ (fotos não persistem) | L |
| `/erp/catalogo` → products | ↪ | — |
| `/erp/variants`, `/combos`, `/markup`, `/pricing` | ✅ | M |
| `/erp/services`, `/professionals` | ✅ | L (serviços) |
| `/erp/production`, `/production/planning`, `/ingredients`, `/[id]/edit` | ✅ | M |
| `/erp/stock`, `/[id]`, `/[id]/purchase`, `/stock-history`, `/stock-intelligence` | ✅ | L (stock) / F (intelligence) |
| `/erp/inventory-counts`, `/[id]`, `/transfers`, `/[id]`, `/locations` | ✅ | M |
| `/erp/purchases`, `/[id]`, `/new`, `/suppliers`, `/[id]`, `/new` | ✅ | M |

### 4.4 ERP — clientes, relacionamento, agenda

| Rota | Status | Classe |
|---|---|---|
| `/erp/customers`, `/[id]`, `/new`, `/import`, `/export` | ✅ | L |
| `/erp/customers/duplicates` | ✅ (CRM linka para cá) | M |
| `/erp/customers/loyalty`, `/reactivation` | ✅ | F |
| `/erp/campaigns`, `/automations`, `/growth`, `/links` | ✅ memória | F |
| `/erp/crm` | ⚠ sobrepõe app `/crm` | M |
| `/erp/agenda` e `/erp/appointments`, `/[id]` | ⚠ dois pontos de entrada para agenda | M |

### 4.5 ERP — financeiro, relatórios, metas

| Rota | Status | Classe |
|---|---|---|
| `/erp/finance`, `/[id]` | ✅ | L |
| `/erp/dre` | ✅ | M |
| `/erp/reports` | ✅ | M |
| `/erp/goals` | ✅ | F |
| `/erp/operations` | ✅ | M |

### 4.6 ERP — loja online

| Rota | Status | Classe |
|---|---|---|
| `/erp/store`, `/store/studio`, `/store/preview` | ✅ | L |
| `/erp/settings/store` → store | ↪ | — |

### 4.7 ERP — sistema e configurações

| Rota | Status | Classe |
|---|---|---|
| `/erp/settings` (hub) | ✅ | L |
| `/erp/settings/billing` (Plano/Stripe) | ✅ teste | L |
| `/erp/settings/business`, `/general`, `/companies`, `/operations`, `/modules`, `/shortcuts` | ✅ | L/M |
| `/erp/settings/appearance` + `/interface` | ✅ abas Tema/Interface | M |
| `/erp/design` → appearance | ↪ | — |
| `/erp/settings/team`, `/erp/people` | ✅ | L |
| `/erp/team` → settings/team | ↪ | — |
| `/erp/integrations` (hub + saúde) | ✅ | M |
| `/erp/settings/integrations` → integrations | ↪ | — |
| `/erp/apps`, `/[id]`, `/erp/settings/apps` | ⚠ duas telas de apps (catálogo × instalados) — rótulos distintos, conteúdo sobreposto | M |
| `/erp/audit` → settings/audit | ↪ | M |
| `/erp/devices` → settings/devices | ↪ | M |
| `/erp/notifications`, `/preferences` · `/erp/settings/notifications` → ↪ | ✅ | M |
| `/erp/imports` | ✅ | M |
| `/erp/telemetry` e `/crm/telemetry` | ⚠ duas telas de telemetria | F |
| `/erp/demo` | ✅ | F |
| `/erp/[...missing]` | ✅ 404 contextual | — |

### 4.8 CRM (`/crm`)

| Rota | Função | Status | Classe |
|---|---|---|---|
| `/crm` | Visão geral | ✅ | L |
| `/crm/today` | Tarefas/sinais do dia | ✅ | L |
| `/crm/pipeline` | Funil + previsão ponderada + motivos de perda | ✅ | L |
| `/crm/leads`, `/[id]` | Leads + pontuação + ações em lote | ✅ | L |
| `/crm/customers`, `/[id]` | Clientes (via port do ERP) + campos personalizados | ✅ | L |
| `/crm/inbox`, `/[id]` | Conversas (WhatsApp simulado) | 🟡 sem canal real | M |
| `/crm/support`, `/[id]` | Atendimento com SLA | ✅ | M |
| `/crm/knowledge` | Base de conhecimento | ✅ | F |
| `/crm/tasks` | Tarefas | ✅ | L |
| `/crm/analytics` | Relatórios | ✅ | M |
| `/crm/settings` | Configurações | ✅ | M |
| `/crm/telemetry` | Telemetria | ⚠ duplica ERP | F |
| `/crm/[...missing]` | 404 | ✅ | — |

### 4.9 API / handlers

| Endpoint | Método | Função | Status |
|---|---|---|---|
| `/api/stripe/return` | GET | Verifica Checkout Session no Stripe e aplica plano | ✅ |
| `/api/stripe/webhook` | POST | Verifica assinatura; **apenas registra** eventos | 🟡 |
| `/api/t` | POST | Beacon de telemetria (loja/chat/agenda) | ✅ memória |
| `/l/[slug]` | GET | Redireciona link curto e registra clique (`after()`) | ✅ memória |
| `/demo/start` | GET | Cria empresa demo e redireciona | ✅ |
| Server actions | — | `actions/onboarding.ts`, `app/erp/settings/billing/actions.ts` (checkout, portal) | ✅ |

**Estados de rota**: `loading.tsx` em todas as áreas do ERP/CRM (skeletons contextuais da matrizlib); `error.tsx` e `not-found.tsx` em `/erp` e `/crm`.

---

## 5. Módulos e domínio

### 5.1 Módulos de produto (`domain/modules/registry.ts`)

`overview` · `sales` · `scheduling` · `catalog` · `production` · `inventory` · `relationship` · `finance` · `storefront` · `team` · `people` · `system` · `ai-assistant`

### 5.2 Áreas de domínio (`src/domain`, nº de arquivos)

| Área | Arq. | Conteúdo | Status |
|---|---|---|---|
| onboarding | 16 | contratos, composição por tipo de negócio, serviço, repositório, snapshot-cookie, empresa demo | ✅ |
| crm | 17 | pipeline (forecast, lost reasons), leads/score, today, contratos, eventos ERP↔CRM | ✅ |
| store | 13 | loja/vitrine, `store-info` | ✅ |
| theme | 9 | aplicação de tema/gramática | ✅ |
| experience | 9 | preferências de interface | ✅ |
| operations | 5 | operações | ✅ |
| relationship | 5 | campanhas, broadcast, consentimento | ✅ |
| apps | 5 | catálogo de 24 conectores, instalados, saúde | 🟡 conectores simulados |
| billing | 4 | Stripe REST, planos, allowlist de origem | ✅ |
| catalog | 4 | produtos/variações | ✅ |
| modules | 4 | registro de módulos/capabilities | ✅ |
| navigation | 3 | menu derivado | ✅ |
| edge | 3 | telemetria, links (memória) | ✅ memória |
| ai | 3 | simulador do assistente | 🟡 simulado, sem LLM |
| auth | 2 | OTP (HMAC), convite | 🟡 sem e-mail |
| finance, goals, people, usage, archetype, erp | 1–2 | regras específicas | ✅ |
| company, events, messaging, supply, tutorial | 1 | contratos/templates | ✅ |

### 5.3 Conectores do catálogo de apps (simulados)

`accounting` `busy` `campaigns` `catalog` `conversions` `crm` `erp` `events` `fees` `hours` `inbox` `issue` `links` `listings` `matrizlib` `menu` `orders` `pause` `payments` `reconcile` `statement` `status` `stock` `whatsapp`
→ Todos **simulados** (sem OAuth/API real). Apenas Stripe é real.

### 5.4 Camada de dados (`src/mocks`, 4.458 linhas)

| Arquivo | Linhas | Papel |
|---|---|---|
| `store.tsx` | 1.318 | store cliente do ERP (ações + estado) |
| `types.ts` | 851 | tipos do ERP (inclui `customFields`) |
| `actions-ops.ts` | 627 | ações operacionais |
| `seed.ts` / `seed-ops.ts` | 589 / 317 | dados iniciais por tipo de negócio |
| `crm-store.tsx` | 310 | store do CRM |
| `selectors.ts` | 286 | derivações |

⚠ **100 telas importam `@/mocks` diretamente** (ver R2).

---

## 6. Frontend e design system

- **matrizlib**: 60 módulos fonte em 9 pacotes. Blocos principais: `DataTable` (com seleção), `CommandPalette`, `Overlay/Dialog`, `Toast` (variantes, ação, barra de tempo), `Skeletons` (tabela, dashboard, cards, formulário, detalhe, conversa, configurações), `Tour` + `tour-manifest`, `ImageGallery` (lightbox teclado), `ImageUploadGallery`, `Workflows`, `Conversation`, `Record`, `useAction`, `SelectionActionBar`.
- **Temas**: 30 registrados (setoriais: comida, moda, serviços, mercado…; expressivos: pitanga, maresia, cerrado, azulejo, jabuticaba, fliperama, erva-mate, papiro; base: seumei). Gramáticas por tipo/forma/movimento. Fontes de gramática com `preload:false`.
- **Client components**: 188 arquivos `'use client'` — esperado, dado o estado no cliente.
- **Acessibilidade**: Base UI, rótulos ARIA na galeria, `prefers-reduced-motion` respeitado, contraste testado (4.5:1; 7:1 nos temas acessíveis).
- **Navegação**: shells ERP/CRM com navegação mobile, paleta de comandos, atalhos.

---

## 7. Qualidade e testes

| Verificação | Estado |
|---|---|
| `pnpm typecheck` | ✅ limpo |
| `pnpm test` | ✅ 389 testes / 46 arquivos (rodar **da raiz**; alias `@/` não resolve dentro do app) |
| Testes de arquitetura | ✅ camadas, imports proibidos, regra de “envio em massa” |
| Snapshot de contratos | ✅ onboarding, temas |
| Contraste / fonte de efeito | ✅ |
| Lint | não executado nesta auditoria |
| Build de produção | não executado nesta auditoria (`pnpm build:check` disponível) |
| E2E / browser | ausente |

---

## 8. Ponto exato do desenvolvimento

**Concluído nas últimas sprints**
1. Saúde do Next: `ignoreBuildErrors` removido; `loading.tsx` por área; skeletons contextuais.
2. Sistema de resposta: toasts com variantes/ação; `useAction` (loading → toast); confirmações.
3. Stripe ponta a ponta sem banco: checkout → verificação servidor → plano aplicado → portal; allowlist de origem.
4. Duplicatas de rota consolidadas por redirect (integrations, design, team, audit, devices, catálogo, store, notifications).
5. Menu: todos os itens com módulo dono (`apps`, `dre`, `links`, `markup`, `variants`, `telemetry`, `service-orders`).
6. CRM: motivo de perda (sugeridos + agrupamento), previsão ponderada, ações em lote em leads, atalho para duplicados, campos personalizados em **clientes**.
7. Imagens: `ImageGallery` + `ImageUploadGallery`; painel “Fotos” no detalhe do produto (não persiste).
8. Design systems: teste de contraste em todos os temas; `font-data` para números.

**Em aberto (próximo item da fila)**
- CRM: campos personalizados em **negócios** (reaproveitar `crm-custom-fields.tsx`).
- Imagens: corte antes de enviar; persistir fotos no produto.
- Design systems novos: Clínica / Financeiro / Campo (atenção: já existe tema `clinica` — avaliar se é gramática nova ou variante).

---

## 9. Riscos

| # | Risco | Impacto | Mitigação sugerida (sem backend) |
|---|---|---|---|
| R1 | Repositório em memória no servidor: em produção (serverless) cada instância/cold start começa vazia | Usuário volta ao onboarding; telemetria/links somem | Snapshot-cookie já mitiga onboarding; mover dados do ERP para IndexedDB no cliente |
| R2 | 100 telas acopladas a `@/mocks` | Trocar por dados reais exigirá tocar em todas | Expandir padrão port/adapter (`adapters/`) e migrar tela a tela |
| R3 | `store.tsx` com 1.318 linhas | Manutenção e re-render | Fatiar por módulo (sales, catalog, finance…) mantendo a API `useErp`/`useErpActions` |
| R4 | Sem `AUTH_OTP_SECRET`/`RESEND_API_KEY` | Login real impossível; códigos expiram a cada restart | Configurar ambas antes do lançamento |
| R5 | Webhook Stripe só registra | Cancelamento/renovação fora do app não refletem | Sem banco: consultar assinatura no Stripe ao carregar Plano (fonte da verdade) |
| R6 | `product-ui/seumei-erp` dentro da matrizlib | Acopla lib ao produto | Mover para o app quando houver refatoração da home |
| R7 | Cookie de sessão `sameSite: none` sem auth real | Qualquer navegador vira uma empresa sandbox | Aceitável no protótipo; substituir por auth real |
| R8 | Checkout da loja pública é demo | Não há venda real online | Checkout Session `mode: payment` com preço recalculado no servidor |
| R9 | Sem E2E e sem build verificado nesta auditoria | Regressões visuais não detectadas | Rodar `pnpm build:check` e smoke tests com browser antes do release |
| R10 | 30 temas para manter | Custo de QA visual | Curadoria: destaque para ~6 no onboarding |

---

## 10. Pendências (backlog priorizado)

### Essencial para lançamento (L)
1. Persistência no cliente (IndexedDB) para estado do ERP/CRM, com versão de schema.
2. Login real: configurar `AUTH_OTP_SECRET` + envio de e-mail (Resend) para OTP e convites.
3. Checkout real da loja pública (Stripe `mode: payment`, validação de preço/quantidade no servidor).
4. Sincronizar plano com o Stripe ao abrir Plano (cobre cancelamento/renovação sem banco).
5. Build de produção verificado + smoke test das rotas principais.

### Melhoria necessária (M)
6. Unificar `/erp/agenda` × `/erp/appointments` e `/erp/crm` × `/crm` (redirect, como os demais).
7. Diferenciar ou unir `/erp/apps` × `/erp/settings/apps`; unir telemetria ERP/CRM.
8. Campos personalizados em negócios; permissões por papel no CRM.
9. Fotos do produto persistidas + corte.
10. Fatiar `mocks/store.tsx` e migrar telas para adapters.
11. Canal real do inbox (WhatsApp) — depende de conector.

### Evolução futura (F)
12. Assistente de IA real (AI Gateway) substituindo `domain/ai/simulator.ts`.
13. Conectores reais do catálogo (contabilidade, marketplaces, pagamentos).
14. NPS pós-atendimento, previsão por vendedor, inteligência de estoque avançada.
15. Novos design systems (Financeiro, Campo) e curadoria da vitrine.
16. Backend/banco (quando a decisão de “sem backend” for revista) — os contratos Zod em `domain/*/contracts.ts` e `docs/SEUMEI-CONTRATOS-API.md` já definem as fronteiras.

---

## 11. Oportunidades

- **Contratos já prontos para API**: Zod em `domain/` + `docs/SEUMEI-CONTRATOS-API.md` permitem plugar backend sem reescrever telas, desde que R2 seja resolvido.
- **Port/adapter do CRM** é o modelo a replicar no ERP inteiro.
- **Stripe como fonte da verdade** evita banco para billing de forma definitiva.
- **Seeds por tipo de negócio** viram “modelos de empresa” para marketing/demos.
- **Telemetria própria** (`/api/t`, links curtos) é base para analytics de loja sem terceiros.

---

## 12. Regras para continuar (Codex / agentes)

1. **Não recriar**: telas, domínio e blocos existem; procure em `src/screens`, `src/domain` e `packages/matrizlib/blocks` antes de criar.
2. **Testes da raiz**: `pnpm test` e `pnpm typecheck` na raiz do workspace. `pnpm verify` = typecheck + lint + test.
3. **Respeitar testes de guarda**: arquitetura, contraste, fonte de efeito, registro de módulos, snapshots. Se falhar, corrija a causa — não afrouxe a regra.
4. **Domínio não importa de telas**; tipos compartilhados vão para `domain/`.
5. **Item de menu novo** precisa de módulo dono em `domain/modules/registry.ts`.
6. **Rota duplicada**: resolver com `redirect()` no `page.tsx` antigo.
7. **Estilo**: só tokens da matrizlib; durações via token de movimento; números com `font-data`; fonte de efeito só em títulos.
8. **Feedback**: usar `useAction` + `Toast`; carregamento via `Skeletons`.
9. **Stripe**: nunca confiar no cliente; verificar sessão no servidor; origem pela allowlist (`domain/billing/origin.ts`).
10. **Sem backend** até nova decisão: persistência no cliente ou no Stripe.

---

## 13. Inventário estruturado (machine-readable)

```yaml
project: seumei
phase: prototype-hifi
persistence: memory+cookie   # decisão: sem banco
framework: { next: 16.3.3, react: 19, tailwind: 4, zod: 4, vitest: 5 }
app_root: apps/seumei/erp
lib_root: packages/matrizlib
checks:
  typecheck: pass
  tests: { files: 46, passing: 389 }
  lint: not_run
  build: not_run
integrations:
  stripe: { status: active, mode: test, scope: [subscription_checkout, return_verify, portal, webhook_log] }
  resend: { status: missing_env }
  otp: { status: partial, missing: AUTH_OTP_SECRET }
  connectors_catalog: { status: simulated, count: 24 }
  ai_assistant: { status: simulated }
modules: [overview, sales, scheduling, catalog, production, inventory, relationship, finance, storefront, team, people, system, ai-assistant]
routes:
  public:  { "/onboarding": ok, "/entrar": partial, "/convite/[token]": partial, "/loja/[slug]": partial, "/agendar/[slug]": ok, "/matrizlib": ok }
  api:     { "/api/stripe/return": ok, "/api/stripe/webhook": partial, "/api/t": ok_memory, "/l/[slug]": ok_memory, "/demo/start": ok }
  redirects:
    "/erp": "/erp/dashboard"   # ou /onboarding quando não há empresa
    "/erp/catalogo": "/erp/products"
    "/erp/design": "/erp/settings/appearance"
    "/erp/team": "/erp/settings/team"
    "/erp/audit": "/erp/settings/audit"
    "/erp/devices": "/erp/settings/devices"
    "/erp/settings/integrations": "/erp/integrations"
    "/erp/settings/store": "/erp/store"
    "/erp/settings/notifications": "/erp/notifications/preferences"
  duplicates_open:
    - ["/erp/agenda", "/erp/appointments"]
    - ["/erp/crm", "/crm"]
    - ["/erp/apps", "/erp/settings/apps"]
    - ["/erp/telemetry", "/crm/telemetry"]
crm_features:
  pipeline: ok
  forecast_weighted: ok
  lost_reasons: ok
  leads_scoring: ok
  bulk_actions_leads: ok
  duplicates_merge: ok_via_erp
  custom_fields_customers: ok
  custom_fields_deals: missing
  roles_permissions: missing
  nps: missing
  inbox_real_channel: missing
media:
  image_gallery: ok
  upload_gallery: ok
  product_photos_persist: missing
  crop: missing
design_systems:
  themes: 30
  contrast_test: ok
  display_font_rule: ok
  new_ds_pending: [clinica?, financeiro, campo]
risks: [R1_memory_repo, R2_mock_coupling_100_screens, R3_store_1318_lines, R4_auth_env, R5_webhook_log_only, R6_product_ui_in_lib, R7_sandbox_cookie, R8_store_checkout_demo, R9_no_e2e_build, R10_theme_count]
next_up:
  - client_persistence_indexeddb
  - real_login_otp_email
  - storefront_stripe_payment
  - plan_sync_from_stripe
  - build_and_smoke
```

> Destinos de redirect conferidos no código (`redirect()` de cada `page.tsx`). `/erp/audit`, `/erp/catalogo`, `/erp/design` e `/erp/team` preservam a query string.
