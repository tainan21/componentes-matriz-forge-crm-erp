# SeuMei — Contratos de API (ports, eventos, idempotência e SSO)

> Estado: **desenho para o backend real**. Hoje cada port é atendido por um adapter mock no navegador (`src/adapters/*`, `src/mocks/*`). Trocar o adapter por HTTP não muda telas nem reducers (`src/domain/*`).

## 1. Princípios

1. **Um dono por entidade.** O ERP é dono do que é um para muitos (cliente-mestre, empresas PJ, catálogo, pedidos, financeiro, segmentos, modelos, campanhas). O CRM é dono do que é um para um (conversas, leads, funil, tarefas, suporte, conhecimento). O outro lado só **lê** pelo port ou **recebe evento**.
2. **Toda escrita entre apps é um evento** com `idempotencyKey` e `version`. Entrega *at-least-once*; o consumidor deduplica pela chave.
3. **Nada é apagado** quando um app é desligado: eventos ficam pendentes e são entregues uma única vez quando ele volta.
4. Contexto de empresa vem do **Hub** (token), nunca de path, subdomínio ou domínio próprio.

## 2. Ports

Todos recebem o contexto `{ tenantId, companyId, memberId, roles[] }` do token do Hub. Erros seguem a seção 5.

### 2.1 `CustomerPort` (dono: ERP · consumidor: CRM)
| Operação | Entrada | Saída | Observações |
|---|---|---|---|
| `list` | `{ cursor?, limit≤100, q?, kind?: 'PF'\|'PJ', segmentId? }` | `{ items: CustomerRef[], nextCursor }` | Só clientes ativos (`mergedInto` = null) |
| `get` | `{ id }` | `CustomerRef` | `404 NOT_FOUND` se unificado; o corpo traz `mergedInto` |
| `consent` | `{ id }` | `{ marketing: boolean\|null, channels, legalBasis, version }` | `null` = nunca perguntado (nunca presumido) |

`CustomerRef` = `{ id, name, phone, email, consentMarketing, totalCents, orderCount, lastOrderAt }` (`src/domain/crm/contracts.ts`).

### 2.2 `OrderPort` (dono: ERP · consumidor: CRM)
| Operação | Entrada | Saída |
|---|---|---|
| `listByCustomer` | `{ customerId, cursor?, limit≤50 }` | `{ items: { id, number, status, totalCents, completedAt }[], nextCursor }` |
| `createDraft` | `{ customerId, title, valueCents, sourceDealId, idempotencyKey }` | `{ orderId, status: 'draft' }` |

`createDraft` é o único caminho de `deal.won` → pedido; repetir a chave devolve o mesmo `orderId`.

### 2.3 `CrmPort` (dono: CRM · consumidor: ERP)
| Operação | Entrada | Saída |
|---|---|---|
| `customerSummary` | `{ customerId }` | `{ openDeals, wonCents, openTasks, nextTask, lastInteractionAt, updatedAt, ltvCents, lastOrderAt }` |
| `metrics` | `{ since }` | `CrmMetrics` (`src/domain/crm/pipeline.ts`) |

## 3. Eventos

Envelope único (`src/domain/events/outbox.ts` → `OutboxEnvelope`):

```ts
{ id, type, source: 'erp'|'crm', channel, idempotencyKey, version, at,
  deliveredAt, attempts, lastError, lastAttemptAt, payload }
```

| Evento | De → Para | Chave | Efeito no consumidor | Status |
|---|---|---|---|---|
| `deal.won` | CRM → ERP | `dealId:won` | Nota no cliente + notificação; rascunho de pedido (backend) | Implementado (mock) |
| `deal.lost` | CRM → ERP | `dealId:lost` | Nota no cliente | Implementado (mock) |
| `order.completed` | ERP → CRM | `orderId:completed` | `customerFacts` (LTV, nº de pedidos, última compra). Última versão vence por `completedAt` | **Implementado nesta fase** |
| `lead.converted` | CRM → ERP | `leadId:converted` | Cria cliente; o lead passa a apontar `customerId` | Etapa 3 |
| `campaign.delivered` / `campaign.replied` | ERP → CRM | `campaignId:customerId` | Abre ou continua a conversa no inbox do CRM, atribuída ao responsável | Etapa 5 |
| `ticket.opened` / `ticket.solved` | CRM → ERP | `ticketId:status` | Selo no pedido/cliente | Etapa 4 |
| `customer.updated` | ERP → CRM | `customerId:version` | Última versão vence | Etapa 3 |
| `consent.changed` | qualquer → ERP | `customerId:consent:version` | Bloqueia disparos imediatamente | Etapa 5 |

### 3.1 Payload de `order.completed`
```json
{ "orderId": "ord_1144", "customerId": "cus_12", "orderNumber": 1144,
  "orderTotalCents": 1450, "customerLtvCents": 23380, "customerOrderCount": 9,
  "completedAt": "2026-11-26T12:03:11.000Z" }
```
O ERP calcula os totais do cliente (ele é o dono). Pedido simulado entra com `orderTotalCents: 0`. Pedido sem cliente não gera evento.

## 4. Idempotência e entrega

- **Produtor:** `enqueueOnce` — uma chave, um evento, para sempre. Concluir de novo o mesmo pedido não gera um segundo evento.
- **Consumidor:** ledger de chaves processadas (`crmInbox` no ERP, `erpInbox` no CRM, limitado aos últimos 1 000). Chave repetida = no-op, mas é **confirmada** (o produtor marca como entregue).
- **Falha:** payload inválido ou tipo desconhecido volta como `failed { key, error }`. O evento fica em **Falhou** com o erro e só volta à fila em **Tentar de novo** (`retryKey`). Não há retry automático infinito.
- **Ordem:** não é garantida. Cada efeito é comutativo ou "última versão vence" (`completedAt`, `version`).
- **Visibilidade:** aba **Eventos** em `/erp/apps/[id]` (e `/erp/apps/crm`) lista a outbox real por canal: Pendente, Entregue, Falhou, com "Tentar de novo".
- **Backend:** tabela `outbox(id, company_id, type, key UNIQUE(company_id,key), payload jsonb, version, created_at, delivered_at, attempts, last_error)` + `inbox(company_id, key, processed_at, PRIMARY KEY(company_id,key))`. Worker com backoff exponencial até 5 tentativas; depois, `failed` visível.

## 5. Erros

| Código | HTTP | Quando |
|---|---|---|
| `VALIDATION` | 422 | Campos inválidos; corpo traz `fieldErrors` (mesmo formato do Zod no front) |
| `NOT_FOUND` | 404 | Entidade inexistente ou unificada (`mergedInto`) |
| `CONFLICT` | 409 | `expectedVersion` desatualizada |
| `DUPLICATE` | 200 | Chave de idempotência já processada: devolve o resultado original |
| `FORBIDDEN` | 403 | Papel sem permissão (seção 6) |
| `APP_NOT_INSTALLED` | 409 | O app de destino está desligado: o evento fica pendente, sem perda |
| `CONSENT_BLOCKED` | 409 | Envio para cliente com opt-out ou sem base legal |
| `RATE_LIMITED` | 429 | Limite de frequência por cliente ou horário de silêncio |

## 6. SSO pelo Hub (C5)

```
Navegador ──(1) login──▶ Hub ──(2) sessão do Hub (cookie httpOnly, domínio do Hub)
   │
   ├─(3) abre ERP ou CRM ──▶ app pede /hub/token?audience=erp|crm&companyId=…
   │                          Hub responde token de contexto (JWT, 5 min):
   │                          { sub: memberId, tid, cid, roles, apps, aud, exp }
   │
   └─(4) troca ERP ↔ CRM ──▶ o app de origem NÃO repassa o próprio token;
                              o destino pede outro token ao Hub com a nova audience.
```

- **Papéis** (vêm dos membros do Hub): `attendant` (inbox e tickets), `seller` (funil próprio), `manager` (tudo). O front só esconde; o backend valida em cada port.
- **Troca de empresa:** novo token com outro `cid`; o front remonta os stores (já são chaveados por `companyId`).
- **Logout:** o Hub revoga a sessão; tokens de contexto expiram em até 5 min.
- **Sem backend:** hoje o contexto é o snapshot do onboarding no cookie (`snapshot-cookie.ts`). O CRM não roda como app separado em produção até o Hub emitir o token.

## 7. Ordem de migração para o backend (recomendação: Neon + Better Auth no Hub)

1. **Clientes** (`CustomerPort`) — é o que os dois apps leem.
2. **Pedidos** (`OrderPort` + outbox do ERP).
3. **CRM** (funil, tarefas, interações, outbox do CRM, inbox de eventos).
4. Conversas e campanhas (dependem do provedor do WhatsApp).
