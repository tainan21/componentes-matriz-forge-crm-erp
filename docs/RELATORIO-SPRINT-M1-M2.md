# Relatório da sprint: Missões 1 e 2

Data: 25/11/2026. Escopo: onboarding finalizado (M1), ativação e primeira operação (M2), CRM simplificado em `/crm` conectado ao ERP. O Hub ficou fora, como combinado.

## 1. O que foi implementado

### Missão 1: onboarding
- Correções O1 a O7 do plano: o nicho aparece logo após escolher o tipo, o indicador de etapa não se repete, "Pular" virou "Não sei / um pouco de cada" (`OTHER`), o CTA secundário vira link em telas estreitas, os cards alinham ícone e título, o modo de cor segue o sistema e a montagem usa os nomes do `MODULE_REGISTRY`.
- Módulos aparecem em grupos (`domain/onboarding/module-groups.ts`), com os mesmos nomes do menu.
- Novo passo **Apps** (`scenes/apps-scene.tsx`): o ERP vem marcado e não pode ser desmarcado. CRM e MatrizLib são opcionais. Se o app não for escolhido, ele não aparece no menu de apps.

### Composição (base da Missão 3)
- `domain/apps/installed.ts`: catálogo de apps instaláveis, `normalizeApps` (ERP sempre presente), `missingModulesFor` (o CRM exige o módulo de clientes) e `modulesRequiredByApps`.
- **Configurações → Aplicativos** (`/erp/settings/apps`): instalar e remover depois da montagem. Ao remover um app, ele some do menu e os dados continuam guardados.
- Módulos, apps e integrações podem ser alterados a qualquer momento e o sistema se remonta. O atalho "+ Adicionar módulo" fica no rodapé do menu lateral.

### CRM simplificado (`/crm`)
- Telas: Painel, Funil (kanban por etapa), Tarefas e Clientes, com detalhe do cliente.
- **O ERP é o cadastro mestre de clientes.** O CRM lê os clientes por uma porta (`domain/crm/erp-port.ts`) e nunca cria cliente.
- **O CRM é dono do funil, das tarefas e das interações.** As tarefas antigas do ERP são migradas uma única vez (idempotente por id) e a tela `/erp/crm` deixou de ter lista própria de tarefas. Ela virou "Momentos dos clientes" e mostra o resumo do CRM só para leitura.
- Integração por eventos. `deal.won` e `deal.lost` vão para um outbox com chave de idempotência. O ERP consome uma única vez (`crmInbox`) e grava no histórico do cliente ("Oportunidade ganha no CRM…"). Reabrir e ganhar de novo não gera um segundo evento.
- O cliente no ERP ganhou o bloco **Relacionamento**, com oportunidades e tarefas abertas, total ganho, "atualizado em" e o link "Abrir no CRM".
- As tarefas criadas pelo assistente de IA vão para o CRM quando ele está instalado.
- O seed do CRM é determinístico e muda conforme o tipo de negócio. Ele usa só clientes do ERP, e os ganhos do seed não aparecem como histórico falso no primeiro acesso.

### Missão 2: ativação
- **F1:** o anel, a lista, o menu lateral e o selo do menu usam a mesma contagem (`home.steps` / `home.stepsDone`, que somam as tarefas e o tour).
- **F2:** existe um único convite de tour. O botão do hero saiu, e o item da lista não repete o convite enquanto o popover está aberto.
- **F3:** no primeiro dia (`isSettlingIn`, 24 h após a montagem), o menu mostra só o contador de primeiros passos. O sino mostra apenas um ponto, sem número, e a barra inferior do mobile fica sem selos.
- **F4:** a barra superior no mobile tem 4 controles (menu, busca, sino e conta). Apps, assistente e tema foram para o menu da conta.
- **F5:** "Início · temporário" virou "Primeiros passos".
- **Primeira operação por perfil** (`firstOperationFor`): Alimentação começa vendendo, Varejo cadastrando um produto e Serviços marcando um atendimento (nova tarefa `services.first-booking`, ligada ao evento `appointment.created`). Essa tarefa fica no topo, marcada como "Primeira operação".
- **Tour adaptativo (v3):** o motor (`@matriz/blocks/tour-manifest`) passou a aceitar textos em função do contexto, `priority` e `maxSteps`. O tour do ERP muda conforme o tipo de negócio, os apps instalados, o nome da empresa e a primeira operação, e tem no máximo 8 passos. Há passos novos para apps e para "o sistema cresce". Duas montagens diferentes geram tours diferentes.
- Correção no TourRunner: o cartão posicionado acima do alvo saía da tela (o `transform` do motion sobrescrevia `translateY`). Agora ele é ancorado por `bottom`, e a rolagem usa `nearest`.

### Incongruências removidas
- O rodapé do seletor de apps dizia que "Funil de clientes" era uma área do ERP e que o CRM tinha login próprio. Agora aponta para "Gerenciar apps".
- O item de menu "Funil de clientes" virou "Momentos dos clientes", porque o funil agora é do CRM.
- O passo do tour "Início é temporário" virou "Seus primeiros passos".

## 2. Validação
| Verificação | Resultado |
| --- | --- |
| Typecheck (`pnpm typecheck`) | ok |
| Lint (`pnpm lint`) | 0 erros (21 avisos antigos, nenhum novo bloqueante) |
| Testes (`pnpm test`) | 23 arquivos, 218 testes ok. Novos: `crm/pipeline.test.ts` (13), testes de ativação em `home.test.ts`, tour adaptativo em `onboarding.test.ts` |
| Build (`next build`, pasta separada `NEXT_DIST_DIR=.next-build`) | ok |
| Navegador | Fluxo demo: CRM → Ganhar → ERP registra no histórico uma vez (inbox verificado). Tour de 8 passos com textos adaptados. Mobile 390 px: topbar com 4 controles, menu da conta, CRM sem quebra. Desktop 1280 px |

## 3. O que continua simulado
- A persistência do ERP e do CRM é local (localStorage por empresa), atrás de repositórios com a mesma forma de uma API.
- O transporte de eventos CRM → ERP roda em memória, dentro do mesmo app (`CrmOutboxBridge`). O contrato (outbox, idempotência, versão) já é o de produção.
- Login e sessão são de demonstração. O CRM usa a sessão do ERP.
- Os KPIs e os seeds são fictícios e ficam marcados como "Demonstrativo" ou "Simulação".

## 4. Próximas pendências (para o uso HIGH)
1. **Missão 3, composição:** um manifesto de instalação versionado (apps, módulos e integrações) com plano de migração e reversão. Hoje a remontagem é imediata, sem prévia do que muda.
2. **Missão 4, CRM real:** levar ao CRM o repositório do zip (pipelines configuráveis, campos personalizados, permissões por equipe) e trocar `erp-port.ts` por um adapter HTTP.
3. **Módulos após a montagem:** revisar a sequência de montagem e a tela de módulos (agrupamento, prévia do que entra no menu e estados vazios por módulo). Nesta sprint entrou só o atalho "+ Adicionar módulo".
4. Repetir a matriz de 4 viewports nos 4 perfis (Restaurante, Moda, Beleza, OTHER) depois da Missão 3.
5. Limpar os 21 avisos de lint antigos (imports sem uso e `<img>` na prévia de produto).
6. Backend real: banco, autenticação e fila de eventos. Os contratos tipados já estão prontos para isso.

---

## 5. Absorção do CRM — Etapa 0 (fechamento M1–M4)

Data: 26/11/2026.

| Item | O que mudou | Testes |
|---|---|---|
| F1.1 Snapshot do payload v4 | `onboarding/contract-snapshot.test.ts` roda o onboarding completo para Restaurante, Moda, Beleza e OTHER e congela `company`, `setup`, `activation`, `store` e `onboarding` | 4 |
| F1.2 Snapshot do `ResolvedExperience` | Mesmo arquivo: módulos, capabilities, estado de cada módulo do registro, vocabulário e conectores escolhidos por perfil | 4 |
| F1.3 `order.completed` ERP → CRM | Outbox única (`domain/events/outbox.ts`) usada pelos dois lados. Pedido concluído (unitário ou em lote) gera um evento com chave `orderId:completed`; o CRM aplica em `customerFacts` (LTV, nº de pedidos, última compra) com ledger `erpInbox`. A ficha do cliente no CRM mostra "Última compra · LTV" | `crm/order-completed.test.ts` (7): chave, idempotência, evento atrasado não regride, falha visível e "Tentar de novo" |
| F1.4 Aba "Eventos" | `screens/suite/outbox-panel.tsx` em toda página `/erp/apps/[id]` e nova `/erp/apps/crm`: Pendente, Entregue, Falhou e "Tentar de novo", nas duas direções | coberto pelo read-model (`outboxRows`, `outboxCounts`) |
| F2 Lint | 15 → 0 avisos. `<img>` só renderiza ativos do usuário (data URL ou https livre, que o `next/image` não otimiza): regra desligada com justificativa no `eslint.config.mjs`. Dependência corrigida em `blocks/menu.tsx` | — |
| F3 Contratos | `docs/SEUMEI-CONTRATOS-API.md`: ports, envelope, tabela de eventos, idempotência, erros e SSO pelo Hub | — |

**Validação:** typecheck ok · lint 0 erros, 0 avisos · 28 arquivos, 254 testes · `build:check` ok · navegador: pedido #1144 entregue → evento `ord_1144:completed` aparece como Entregue em `/erp/apps/crm`, 1280 e 360 px sem rolagem horizontal.

**Pendências de backend:** transporte real da outbox (worker com backoff), `createDraft` de pedido a partir de `deal.won`, token de contexto do Hub (C5). Desfazer a conclusão de um pedido não retrata o evento (exigiria `order.reopened`).

## 6. Absorção do CRM — Etapa 1 (Fundação)

Decisões da seção 10: 1, 3 e 4 resolvidas no pedido; **2 = por papel** (atendente começa no WhatsApp, vendedor e gestor no Padrão); **5 = ignorar** o site e o blog do zip.

| Item | O que mudou | Testes |
|---|---|---|
| Fronteira ERP × CRM | `architecture.test.ts`: `domain/crm` ↛ `screens/erp`, `domain/erp` ↛ `screens/crm`, `screens/erp` ↛ `screens/crm` e nenhum disparo em massa em `screens/crm` (busca `bulk`, `broadcast`, `campaign.send`, "disparo em massa"…, ignorando comentários) | 3 |
| Experiência por pessoa | `domain/crm/experience.ts` (porte de `navItems` + `waLabel` + `waPrimary`): um catálogo de rotas, papéis do Hub → atendente/vendedor/gestor, padrão por papel, escolha pessoal em `ui.crmExperience[memberId]`. Itens não construídos ficam fora do menu (sem link morto). `/crm/settings` com as duas experiências e "Voltar ao padrão do papel" | `crm/experience.test.ts` (13): mesmos destinos nas duas experiências por papel, toda rota pronta tem página e rótulo nas duas |
| `wppcrm` travado + `crmpadrao` editável | `ThemeDefinition.locked`; `wppcrm` portado do `globals.css` do zip (claro/escuro, oklch → hex), fora de `visibleThemes`/estantes e recusado por `isRegisteredTheme` (onboarding, política e cookie). Aplicado só no DOM pelo CRM (`AppearanceSync themeOverride`): o cookie e o ERP nunca herdam. `crmpadrao` = aparência do ERP. Tokens de conversa (`whatsapp`, `whatsapp-strong`, bolhas, `chat-bg`) em todos os temas | `theme/crm-design-systems.test.ts` (6): travado, snapshot dos tokens, swatch = tokens, AA (texto, botão, `whatsapp-strong`, bolha, status) |
| `ExperienceRail` (MatrizLib) | `shells/experience-rail.tsx`: trilho compacto com rótulo curto, selo com significado, "Mais" com setas e Esc. `WorkspaceShell.sidebarRail` / `SuiteShell.rail`; no celular continua o menu em folha + barra inferior | `shells/experience-rail.test.ts` (3) |
| ⌘K, sino e "+ Criar" únicos | `suite/command-sources.tsx` (provedor comum: páginas do outro app + criar), `suite/notifications-bell.tsx` (movido do topo do ERP), `suite/quick-create.tsx` + `domain/experience/quick-create.ts` (registro por dono e papel). Oportunidade e tarefa abrem por link (`?novo=1`, `?nova=1`) | `experience/quick-create.test.ts` (3) |

**Blocos novos na MatrizLib:** `ExperienceRail` (shells), slot `sidebarRail` no `WorkspaceShell`, campo `locked` e `isLockedTheme` em `@matriz/themes`, tokens de conversa em `@matriz/tokens`.

**Validação:** typecheck ok · lint 0 erros, 0 avisos · 32 arquivos, 282 testes · `build:check` ok · navegador: `/crm` e `/crm/settings` em 1280 (claro e escuro) nas duas experiências, `/crm/tasks` em 360 escuro sem rolagem horizontal, `?nova=1` abre e limpa a URL, ⌘K do ERP lista as páginas do CRM com o vocabulário da pessoa, tema do ERP continua `balcao` depois de usar o `wppcrm`.

**Pendências:** papéis reais vêm do Hub (hoje do mock de membros); o primeiro paint do CRM no WhatsApp ainda sai com o tema do ERP e troca na hidratação (o servidor não conhece a experiência; resolver com um cookie próprio do CRM na Etapa 7). O início da experiência WhatsApp passa a ser `/crm/inbox` quando a Etapa 2 marcar a rota como pronta.

## 7. Etapa 7 — Design systems por gramática (G1–G5)

Referências: `SEUMEI-GRAMATICAS-DS.md` (conceito, tabela das 6 gramáticas, regras, G1–G5) e `SEUMEI-PROMPT-GRAMATICAS-DS.md` (aceite). Continuidade e próximos passos: `docs/CONTINUIDADE-ETAPA-7-VERIFICACAO-FINAL.md`.

**Estado encontrado na retomada:** `typecheck` ok, mas `lint` com 1 erro (`Date.now()` no render de `broadcast-panel.tsx`) e 1 teste de arquitetura quebrado (`screens/erp/home` importava `@/screens/crm/today-queue`). Não havia teste de gramática, teste de literais nem Laboratório na UI.

| Etapa | O que existe agora | Evidência |
|---|---|---|
| G1 Tokens + Grammar | `tokens/css/grammar.css` com 3 níveis (primitivos, semânticos, de componente), `[data-grammar]` / `[data-grammar-scope]`, `data-density` (`standard`/`compact`). `themes/src/grammar.ts`: `GrammarDefinition`, `GRAMMARS`, `normalizeGrammar` tolerante, `selectableGrammars`. Balcão não tem bloco próprio: herda os valores anteriores da tinta | teste "leitura tolerante"; altura do item de menu no Balcão = 36 px (igual ao `h-9` anterior) |
| G2 Primitivos/blocos | Button, Input/Select (`data-slot=control`), Panel/Card, StatCard, Badge, Dialog/Sheet, Toast, DataTable, Charts (`--chart-stroke/--chart-radius`) e item do menu lateral (`--nav-item-h`) lendo tokens; variantes por CSS `[data-grammar]`, sem `if (grammar === …)` | `packages/matrizlib/literals.test.ts`: 0 ocorrências de `rounded-[`, `shadow-[`, `duration-` ou `#hex` (allowlist só `themes/registry.ts` e `themes/recipe.ts`, que são a fonte das tintas) |
| G3 Gramáticas | Balcão, Caderno, Painel, Vitrine, Calmo, WhatsApp (`locked`, só com a tinta `wppcrm`) + surpresas Lambe-lambe e Cupom | `themes/src/grammar.test.ts`: 16 combinações gramática × claro/escuro (12 da especificação + 4 das surpresas) passam AA; Calmo passa AAA (7:1) em todos os pares; snapshot dos tokens do WhatsApp |
| G4 Voice packs | `VoicePack` com sucesso, erro, vazio, confirmação, desfazer, dispensar e falha de carga, com concordância de gênero. Ligado em ConfirmDialog (cancelar/confirmar), Toast (dispensar), UndoToast (desfazer/dispensar) e SystemState (falha). `Voice` = ilha client para componentes de servidor | testes de voz: falas completas, Balcão idêntico ao texto atual, tom da tabela da especificação, gênero |
| G5 Laboratório | Aba **Aparência → Gramática** (`?aba=grammar`): escolha com prévias reais (Início, Tabela, Formulário, Conversa) em `ThemeScope`, atual × candidata lado a lado, tinta/modo/densidade ao vivo, contraste medido nos tokens reais da prévia, "Aplicar só para mim" / "Aplicar para a empresa" e desfazer por 10 s. Sem flash: script inline no `<head>` lê o cookie `seumei_grammar` | navegador (abaixo) |

**Correções colaterais:** `today-queue.tsx` movido para `screens/suite/` (usado pelo Início do ERP e pelo Hoje do CRM, fronteira respeitada); `broadcast-panel.tsx` usa `useNow()`.

**Validação:** `pnpm verify` ok (typecheck · lint 0 erros, 0 avisos · 40 arquivos, 360 testes) · `pnpm build:check` ok (99 páginas). Navegador, 1280 e 360 px: Início e Clientes carregam; Laboratório com Caderno (claro) e Painel (escuro, tabela em grade + mono); "Aplicar só para mim" pinta `html[data-grammar=painel]` e grava o cookie; "Desfazer" volta ao Balcão sem trocar de rota; HTML do servidor já sai com a gramática do cookie (válida → mantida; desconhecida ou `whatsapp` → `balcao`); 360 px sem rolagem horizontal.

**Limites conhecidos (não bloqueiam o aceite do front-end, ver continuidade):** densidade tem 2 níveis (a tabela pede também "operacional" e "espaçosa"); variantes estruturais de navegação (`topbar-large` da Vitrine, `rail` do WhatsApp, `sidebar-labeled` do Calmo) estão no registro, mas o shell ainda não troca de estrutura; a comparação Balcão antes × depois foi feita por tokens e medidas, não por diff de pixels; persistência da gramática é do repositório mock (backend real pendente).
