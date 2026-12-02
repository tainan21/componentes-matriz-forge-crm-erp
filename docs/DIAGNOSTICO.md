# SeuMei ERP — Diagnóstico e status (Sprints 1–8)

Atualizado em 07/11/2026. Fonte primária: o código em `apps/seumei/erp` e `packages/matrizlib`, conferido no navegador.

Legenda: **Funcional** · **Parcial** · **Só apresentação** · **Ausente** · **Integração futura**

## 1. Estado atual (inventário)

| Área | Rotas | Status | Arquivo principal |
|---|---|---|---|
| Onboarding v4 (Simples/Avançado) | `/onboarding` | Funcional (protegido, não alterado) | `src/screens/onboarding/onboarding-experience.tsx` |
| Demonstração | `/demo/start`, `/erp/demo` | Funcional | `app/demo/start/route.ts` |
| Início temporário + checklist | `/erp` | Funcional, agora por capability | `src/domain/experience/home.ts` |
| Dashboard configurável | `/erp/dashboard` | Funcional, métricas filtradas por capability | `src/screens/erp/dashboard/*` |
| Tour guiado (v2) | overlay | Funcional, etapas por capability | `src/domain/tutorial/erp-manifest.ts` |
| Shell (sidebar, topbar, bottom nav, ⌘K) | global | Funcional, uma fonte de verdade | `src/screens/erp/shell/*` |
| Vendas: balcão, pedidos, comanda, retirada, display | `/erp/orders/*`, `/erp/pickup/*` | Funcional | `src/screens/erp/orders/*` |
| Cozinha (KDS) | `/erp/kitchen` | Funcional; **corrigida** (só com `food.kitchen`) | `service-screens.tsx` |
| Caixa / Devoluções | `/erp/cash-register`, `/erp/returns` | Funcional (mock) | `cash-returns.tsx` |
| Produtos, ficha técnica, preços, import/export | `/erp/products/*`, `/erp/pricing` | Funcional | `src/screens/erp/products/*` |
| Produção e planejamento | `/erp/production/*` | Funcional | `production-screens.tsx` |
| Estoque, ingredientes, contagens, compras, fornecedores, inteligência, histórico | `/erp/stock*`, `/erp/ingredients`, `/erp/inventory-counts`, `/erp/purchases`, `/erp/suppliers` | Funcional; itens de estoque vêm do pacote de seed do perfil (Sprint 8) | `src/screens/erp/supply/*` |
| Dados de exemplo por perfil + versão | banner no shell | Funcional (Sprint 8): 6 pacotes, `SEED_VERSION`, atualizar sem perder dados | `src/mocks/fixtures/packs/*`, `src/mocks/seed-refresh.ts` |
| Clientes, funil (CRM interno), crescimento, campanhas, automações | `/erp/customers/*`, `/erp/crm`, ... | Funcional (mock) | `src/screens/erp/relationship/*` |
| Financeiro e relatórios | `/erp/finance/*`, `/erp/reports` | Funcional (mock) | `src/screens/erp/finance/*` |
| Loja e prévia | `/erp/store`, `/erp/store/preview` | Funcional (sem publicação real) | `store-screen.tsx` |
| Equipe / membros | `/erp/team`, `/erp/settings/team` | Funcional (mock): matriz módulo × ação só com módulos ativos, convite e auditoria | `team-screen.tsx` |
| Notificações + preferências | `/erp/notifications/*`, painel no sino | Funcional (mock): central no topo, categorias por capability | `notifications-audit.tsx` |
| Auditoria, importações | `/erp/audit`, `/erp/imports` | Funcional (mock) | `system/*` |
| Configurações | `/erp/settings/{general,business,modules,appearance,team,notifications,store,operations,devices,integrations,billing}` | Funcional; `business` usa o mesmo resolver | `settings-screen.tsx` |
| Aparência / temas | `/erp/settings/appearance`, `/erp/design` | Funcional: runtime, cookie anti-flash, prévia aplicar/cancelar | `src/domain/theme/*` |
| App Switcher ERP ↔ CRM | topbar | Funcional; CRM via `NEXT_PUBLIC_SEUMEI_CRM_URL` (sem URL = "não configurado") | `@matriz/shells` `app-switcher.tsx`, `src/domain/apps/registry.ts` |
| Agenda e serviços | `/erp/agenda`, `/erp/appointments/*`, `/erp/services` | Funcional (mock), `services.appointments` | `src/screens/erp/services/*` |
| Delivery | `/erp/delivery/*` | Funcional (mock), `fulfillment.delivery`; rastreio/entregador demonstrativos | `operations/delivery-screens.tsx` |
| Salão e reservas | `/erp/tables`, `/erp/reservations` | Funcional (mock), `dining.tables` / `dining.reservations` | `src/screens/erp/operations/*` |
| Multiunidade e transferências | `/erp/locations`, `/erp/transfers/*` | Funcional (mock), `stock.locations`; recebimento com conferência | `src/screens/erp/operations/*` |
| Dispositivos e operações do dia | `/erp/devices`, `/erp/operations` | Só apresentação honesta ("em breve" / sem hardware real) | `src/screens/erp/operations/*` |
| Ordens de serviço (OS) | — | Ausente | — |
| Auth, banco, pagamentos, fiscal | — | Integração futura | — |

## 2. Arquitetura (preservada)

- Monorepo pnpm sem Turbo; scripts na raiz (`dev`, `build`, `lint`, `typecheck`, `test`). Nada estrutural foi alterado.
- Regra de negócio em `apps/seumei/erp/src/domain`; estado mock em `src/mocks` (repositório local por empresa); composição em `src/screens`.
- MatrizLib em `packages/matrizlib/*` consumida por aliases `@matriz/*`. Nenhum pacote conhece tipo de negócio.

## 3. Business Experience Layer (implementada nesta sprint)

`src/domain/experience/capabilities.ts` — resolver puro:

```
Onboarding v4 (setup) + Configurações (modulesOff)
        └─ profileFromSnapshot() → BusinessProfile
               └─ resolveExperience() → { modules, capabilities, has(), whyUnavailable(), vocabulary }
```

- **Capabilities** (não persistidas, derivadas): `catalog.products`, `sales.orders`, `sales.pos`, `sales.returns`, `finance.cash-register`, `fulfillment.pickup`, `food.recipes`, `food.kitchen`, `food.production`, `stock.inventory`, `stock.ingredients`, `stock.purchasing`, `crm.relationships`, `finance.entries`, `storefront.online`.
- Cada capability declara módulos exigidos e, quando aplicável, condição de perfil (ex.: retirada exige balcão ou online e não vale para Serviços).
- `ModuleKey` e o contrato v4 **não mudaram**. Escolha explícita vence recomendação (OTHER que escolhe Cozinha ganha KDS).
- `whyUnavailable()` distingue: módulo desligado, módulo não escolhido e não aplicável ao perfil. Permissão de membro e aplicação instalada continuam conceitos separados (não resolvidos aqui).

**Consumidores (mesma fonte):** sidebar (`nav.tsx` → `requires`), bottom nav mobile, command palette (páginas, ações e registros), guard de rota (`ModuleGate requires=…`), Início (tarefas e denominador), tour (etapas `sell`/`sell-counter`, `catalog`/`catalog-plain`), dashboard (KPIs, seções, ações rápidas, fila operacional) e Configurações (prévia de impacto ao desativar).

### Caso da Cozinha — causa e correção
- Causa: `nav.tsx` ligava Cozinha e Retirada ao módulo `orders`; a tela exigia `restaurant`; a barra mobile mostrava Cozinha sempre; dashboard e Início linkavam `/erp/kitchen` fixo.
- Correção: `food.kitchen = restaurant + orders`, aplicado em todas as superfícies acima. Link direto mostra a tela "não faz parte da sua configuração" com caminho para Configurações.
- Verificado no navegador: onboarding Moda (presencial + online) → sem Cozinha/Produção/Ingredientes no menu, Início com 8 tarefas, `/erp/kitchen` mostra estado indisponível honesto.

### Desativação segura
Configurações → Módulos pede confirmação listando as capacidades que saem (via `impactOfDisabling`). Nenhum registro é apagado; KPIs salvos de módulo desligado ficam tracejados como "indisponível" (sem zero falso) e o Personalizar sugere troca.

## 4. MatrizLib
- Novo: `FeatureGate` em `@matriz/ui` (genérico; o app decide `allowed`).
- Reutilizados: `SystemState kind="not-installed"`, `StatCard provenance="unavailable"`, `ConfirmDialog`, `Callout`, `CommandPalette`, `SmartSidebar`, `MobileBottomNav`.

## 5. Testes
- `capabilities.test.ts`: Restaurante, Moda (bug original), Beleza, OTHER, escolha explícita, módulo desligado vs não escolhido, impacto, Início, tour e dashboard.
- Corrigido teste desatualizado do onboarding: tema legado `madrugada` já normalizava para `balcao` + escuro.
- `operations.test.ts` (agenda, delivery, mesas, transferências) e `theme.test.ts` (cookie e normalização).
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (59/59) e `pnpm build` passam.

### Sprints 2–7 (concluídas)
- Novas capabilities: `services.appointments`, `fulfillment.delivery`, `dining.tables`, `dining.reservations`, `stock.locations` — todas consumidas por sidebar, ⌘K, guard de rota, Início e dashboard.
- Estado mock em schema v4 com migração do v3 (`migrateV3`), sem apagar dados do usuário.
- Seed de delivery distribui os pedidos do dia pelas 4 colunas (separando → em rota) para o quadro nunca abrir vazio na demonstração. Quem já tinha estado salvo vê o novo seed após "Restaurar dados de exemplo".
- Testes: `operations.test.ts` e `theme.test.ts` adicionados; `pnpm test` 59/59.

### Sprint 8 — pendências H1–H5 (concluída)
| # | Pendência | Resultado |
|---|---|---|
| H1 | Build de produção | `pnpm build` passa (75 rotas). Nada precisou de correção estrutural. |
| H2 | Seed por perfil | `seedProfileFor()` deriva do mesmo `BusinessProfile` do resolver → pacotes `cafe`, `restaurant`, `fashion`, `beauty`, `workshop`, `other` em `src/mocks/fixtures/packs/`. `seed.ts` só monta; pedidos, caixa, auditoria e notificações vêm do pacote. |
| H3 | Navegador | Moda, Restaurante, Beleza e OTHER pelo onboarding real, desktop e 375px (ver abaixo). |
| H4 | Lint | 0 erros. 8 avisos `@next/next/no-img-element`, justificados: logos e fotos são data URL/blob enviados pelo usuário (o `next/image` não otimiza) e 2 estão na MatrizLib (área protegida). |
| H5 | Versão do seed | `state.seed = { version, profile }`. Dados antigos ou de outro perfil mostram o banner "Atualizar dados de exemplo"; a atualização troca só registros de exemplo, mantém o que a pessoa criou, pede confirmação e tem "Desfazer". "Manter como está" dispensa por versão. |

**Verificado no navegador**
- Moda: menu sem Cozinha/Produção/Ingredientes; produtos de moda (camisetas, vestidos, bolsa). Desativar Estoque → diálogo lista o que sai (Estoque, Compras, Locais); após salvar, somem do menu e `/erp/stock` mostra "Estoque está desativado" com caminho para reativar. 375px sem overflow.
- Restaurante: Cozinha, Salão, Reservas, Produção; cardápio de restaurante.
- Beleza: Agenda, Atendimentos, Serviços, Profissionais; sem Estoque/Cozinha; serviços de salão. Agenda em 375px sem overflow.
- OTHER: só Catálogo, Clientes, Financeiro e Loja; produtos de comércio geral.
- Oficina: coberta por teste unitário (peças, sem insumos alimentares), não pelo navegador.

**Corrigido durante a verificação**
- Notificações de áreas desligadas apareciam no sino, no contador e na central (OTHER via avisos de pedido, estoque e cozinha). Agora `visibleNotifications()` filtra nas três superfícies, conforme a regra "módulo desligado some das notificações". Os registros continuam guardados e voltam ao reativar (substitui o selo "Área desativada" das Sprints 1–7).
- Aviso "Impressora da cozinha" era `system` (transversal); passou a `production`. `SEED_VERSION` foi para 3, então quem já tinha dados vê o banner.
- Banner de atualização quebrava em 375px (botões ao lado do texto). Os botões foram para baixo do texto, sem alterar o `Callout` da MatrizLib.
- O convite do tour cobria a barra "Salvar alterações" em Configurações. Agora só aparece no Início e no Dashboard.
- A data da Agenda saía "07 De Novembro"; agora só a primeira letra fica maiúscula.

**Reaproveitado:** resolver de experiência, `impactOfDisabling`, `ConfirmDialog`, `Callout`, `SaveBar`, undo do store e `ModuleGate`. Nada foi duplicado.

**Checks finais:** `pnpm lint` (0 erros), `pnpm typecheck`, `pnpm test` (70/70) e `pnpm build` passam.

## 6. Limitações conhecidas
- O combo "Kit 3 camisetas" (Moda) mostra margem de 99% porque o custo dos componentes não é somado no combo; ajuste previsto junto da precificação assistida.
- Dispositivos de cozinha (impressora, KDS) ainda aparecem em Configurações → Dispositivos para perfis sem Cozinha.
- OS (ordem de serviço) ainda não existe; não há rota vazia.
- Convite, notificações, rastreio de entrega e dispositivos são mock: nada é enviado nem conectado.
- Visibilidade no cliente não é autorização: a futura integração deve revalidar no servidor.

## 7. Proposta de encaixe dos 18 recursos (Sprints 9–15) — não implementado
Sprints conforme `SEUMEI-FASE-2.md`. Todos passam pelo resolver (módulo desligado some do menu, da busca, do dashboard, do tour e das notificações).

| # | Recurso | Status no código | Sprint | Esforço |
|---|---|---|---|---|
| 1 | Assistente do dono (IA mock, pronto para AI SDK) | Ausente | 15 | M |
| 2 | Resumo do dia + envio simulado | Parcial: KPIs de vendas e ticket no dashboard; falta o card e o envio | 12 | P |
| 3 | Sugestão de compra | Parcial: já existe como "Sem reposição" + `/erp/purchases/new?sugerir=1` (só estoque mínimo); falta consumo médio | 11 | P |
| 4 | Precificação assistida | Parcial: já existe como Preços e margem (`pricing-studio`, margem desejada); falta preço sugerido por custo e alerta de margem baixa | 12 | P |
| 5 | Modo offline do PDV | Ausente (só status offline de dispositivos) | 11 | M |
| 6 | Atalhos F2/F4/F8 + modal "?" | Parcial: modal "?" global e atalho `F` no PDV; faltam F2/F4/F8 | 11 | P |
| 7 | Pix com QR demonstrativo | Parcial: Pix existe como forma de pagamento; falta QR e status | 11 | P |
| 8 | Comanda por QR na mesa → cozinha | Ausente (Salão e KDS existem) | 15 | M |
| 9 | Link público de agendamento | Ausente (Agenda existe) | 9 | M |
| 10 | Aniversariantes e reativação | Parcial: já existe como aviso "clientes sem compra há 21 dias" + Campanhas; falta aniversário e lista por X dias | 11 | P |
| 11 | Metas com gamificação | Parcial: metas simples no dashboard; falta por vendedor/unidade | 12 | M |
| 12 | Checklist de abertura/fechamento | Ausente (turno de caixa existe) | 15 | M |
| 13 | Modo TV / painel | Parcial: já existe como `/erp/pickup/display` (sem chrome) e KDS; faltam metas e tela cheia | 15 | P |
| 14 | Ajuda contextual por tela | Parcial: tour por manifesto e capability; falta o botão "?" por tela | 15 | M |
| 15 | Histórico por registro | Parcial: auditoria global + `history` em pedidos, compras e transferências; falta aba em produto e cliente | 12 | P |
| 16 | Exportação contábil CSV | Parcial: integração "Contabilidade" demonstrativa; falta o pacote CSV | 12 | P |
| 17 | Aplicar modelo de negócio | Parcial: as recomendações do resolver já existem; falta a ação em Configurações → Negócio (sem tocar no onboarding) | 15 | P |
| 18 | Saúde do negócio (0–100) | Ausente | 12 | M |

Sprints 10 (backend), 13 (Stripe) e 14 (fiscal) ficam sem recursos novos. O Pix real e o envio por WhatsApp/e-mail de verdade dependem de 13 e 10. Com esse encaixe, a Sprint 15 passa de M para G.

## 7b. Sprint Design System + Store Studio (entregue)
Escopo: só frontend do ERP e `packages/matrizlib` estritamente necessário. Sem backend, Prisma, migrations, auth, billing, pagamento ou frete.

**Design System global do ERP**
- `@matriz/themes/registry.ts` ampliado: 14 temas oficiais do design system SeuMei em coleções (Essenciais, Profissional, Acolhedor, Expressivo, Operacional), mantendo ids persistidos, modos claro/escuro/sistema, densidade e preview isolado (`ThemeScope`). Nenhum segundo motor.
- `domain/theme/policy.ts` (+ testes): precedência usuário → padrão da empresa → padrão global. O admin define o padrão e a lista permitida; cada membro escolhe dentro dela sem alterar empresa nem colegas. Só ids/flags são guardados (nada de CSS/tokens).
- `/erp/settings/appearance`: galeria por coleção, prévia isolada, sugestões por perfil e painel do design system. Sem editor livre de CSS/tokens.

**Store Studio (`/erp/store/studio`)** — identidade da loja independente do tema do ERP.
- Domínio `domain/store/*` (+ testes): temas visuais da loja com tokens claro/escuro (os presets legados continuam válidos e mapeados), 12 templates estruturais por segmento (cardápio, café/padaria, confeitaria, mercado, boutique, artesanal, construção, beleza, serviços com agenda, essencial…), componentes contextuais com regras de página, carrinho (variações, adicionais, cupons, mínimo) e montagem da mensagem de WhatsApp.
- Editor: abas Páginas (Início/Campanha/Sobre, ordenar, ocultar, duplicar, favoritos), Modelo (recomendação por nicho, miniaturas estruturais, pré-visualização sem aplicar, troca com opção de manter o visual), Visual e Pedido (fluxo sacola/encomenda/orçamento/agendamento, entrega/retirada, formas de pagamento, cupons). Canvas celular/computador, claro/escuro, seleção no canvas, propriedades, desfazer/refazer (Ctrl+Z, digitação agrupada), rascunho autossalvo e publicação local.
- Jornada interativa: produto → opções → sacola → cupom → revisão → mensagem do WhatsApp ou registro de pedido de demonstração no ERP (aparece em Pedidos). Catálogo real do ERP ou catálogos de exemplo por segmento.
- `/erp/store/preview` usa o mesmo renderizador (rascunho ou publicada). `/erp/store` ganhou atalho para o Studio.
- Onboarding (só modo Avançado, etapa Visual da loja): escolha do modelo estrutural recomendado; o tema visual continua no contrato atual.

**Demonstrativo (não é produção):** rascunho/publicação e o modelo escolhido no onboarding ficam no `localStorage` do navegador (por empresa), atrás de `use-store-studio.ts` — ponto de extensão para a API (Caju). O WhatsApp abre `wa.me` com a mensagem; nada é enviado sozinho. "Pagamento online" é só demonstração, sem cobrança. Frete não é calculado. O pedido de demonstração entra no mock do ERP.

**Checks:** `pnpm lint` (0 erros), `pnpm typecheck`, `pnpm test` (118/118) e `pnpm build` passam. Fluxos validados no navegador em desktop e celular.

## 7c. Evolução — Etapa 1: inteligência de módulos (entregue)
Plano aprovado em 5 etapas (1 módulos · 2 navegação · 3 operações · 4 Store Studio · 5 IA). Esta seção registra a Etapa 1.

**Entregue**
- `domain/modules/registry.ts`: 10 núcleos (`CoreId`) e 13 módulos internos (`ModuleId`) com tipo (`base | optional | addon`), status de entrega (`available | demo | planned`), `legacyModules` (adapter do `ModuleKey` v4, contrato intacto), `toggleKey` (valor guardado em `settings.modulesOff`), `dependsOn`, capabilities e entradas do menu (dono único), `entitlement` e features. DRE, markup, previsão etc. são **features**, não módulos.
- `domain/modules/entitlements.ts`: todo plano libera `modules.base` (promessa atual); adicionais (`addon.ai`) nunca vêm do plano; IDs desconhecidos são ignorados. Limites continuam em `billing/plans.ts`.
- `resolveExperience()` continua o único resolver: mesmas regras v4 primeiro, depois o estado do módulo dono (`module-disabled`, `not-entitled`, `dependency`). Novo `moduleStatus(id)` / `isModuleActive(id)`; `impactOfDisablingModule()` inclui capabilities de outros módulos e dependentes. `UnavailableReason` só ganhou variantes.
- Novo: **Agenda** (`scheduling`) pode ser desligada sozinha (`modulesOff: ['scheduling']`), sem afetar o Catálogo.
- `domain/modules/explain.ts`: um texto de indisponibilidade para `ModuleGate`, Configurações → Negócio e Módulos.
- Configurações → Módulos (`screens/erp/settings/modules-screen.tsx`): por núcleo, com estado, motivo, dependências, "também alimenta", recursos com selo e prévia de impacto antes de desligar. Interruptor só quando a empresa pode decidir.
- Planejados e sem telas: `people` (Gestão de pessoas) e `ai-assistant` (adicional), com o selo "Em preparação".

**Compatibilidade:** nenhum perfil (Restaurante, Moda, Beleza, OTHER) mudou de capabilities em nenhum plano (teste). `modulesOff` salvos continuam valendo.

**Checks:** `pnpm test` 167/167 (+21), `pnpm typecheck`, `pnpm lint` (0 erros, 16 avisos, mesma linha de base) e `pnpm build` passam. Tela validada no navegador (1280px e 375px, desligar/religar com prévia).

**Decisões do responsável (registradas para as próximas etapas)**
1. **Seletores no modo automático (Etapa 2):** o seletor de apps **e** o de menus passam para `smart` para todos, uma vez (são poucos usuários; não é preciso preservar o `pinned` salvo).
2. **Integrações vai para o menu de apps (Etapa 2)**, saindo do grupo Gerir. A rota `/erp/integrations` continua a mesma.
3. **Cupom SeuMei (Etapa 4):** campo de cupom de desconto da assinatura na etapa Plano do onboarding (só aplicar o código; nenhuma configuração de cupom ali) e em Configurações → Plano. Totalmente separado dos cupons da loja.

## 7d. Experiência modular + Shell compartilhado (entregue, front-end)

- **Composição** (`src/domain/usage/composition.ts`): indicadores separados para módulos, cobertura do perfil, conectores e apps. Cada um mostra numerador, denominador e escopo. Saem do denominador os itens planejados, não aplicáveis e indisponíveis por plano. Os números indicam o que está ligado, não uso real: não existe telemetria. Os dados vêm de `MODULE_REGISTRY`, `resolveExperience` e dos registros existentes de conectores e apps.
- **Indicador persistente** (`screens/suite/composition-indicator.tsx`): aparece nas topbars do ERP e do CRM, inclusive no mobile, e abre um popover com o detalhe.
- **Módulos:** o painel "Composição" mostra o rascunho antes de salvar e lista o que ficou "Fora da conta".
- **Shell:** as preferências são versionadas e sanitizadas, com variantes de navegação mobile (`MobileBottomNav` na MatrizLib), presets de layout e prévia ao vivo para desktop, tablet e mobile (`shell-live-preview.tsx`). O escopo de persistência não mudou.
- **Pendências conhecidas:** `registry.test.ts` ("toda entrada do menu tem um dono…") já falhava antes desta etapa; o menu tem 7 entradas a menos que o esperado. A verificação no navegador não rodou porque `agent-browser` não está instalado na VM.

## 8. Decisões pendentes
1. **URL do CRM** (`NEXT_PUBLIC_SEUMEI_CRM_URL`) e SSO agora ou depois.
2. **Backend:** Neon + Better Auth + Drizzle (recomendado). A Sprint 10 só começa com aprovação.
3. **Fornecedor de nota fiscal** (NFC-e/NF-e).
4. **Planos:** nomes, preços e limites.
5. **Domínio:** `app.`, `erp.`/`crm.` ou subpastas.
6. **Persistência do Store Studio** (rascunho, publicação, versões) no backend e publicação da loja no domínio público.
