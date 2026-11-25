# Seumei — Fase 2: Próximos passos e telas

> Para usar num chat novo junto com `SEUMEI-DIRECAO-PRODUTO.md` (as áreas protegidas continuam valendo) e com o `docs/DIAGNOSTICO.md` atualizado pela sessão anterior.
> **O código e o `DIAGNOSTICO.md` valem mais que este documento.** Confirme cada item antes de usar.

---

## 0. Prompt da sessão

Você vai assumir a **Fase 2** do Seumei ERP (`apps/seumei/erp` + `packages/matrizlib`).

As Sprints 1 a 7 da fase anterior estão concluídas:
- a camada que adapta o sistema ao tipo de negócio, com a correção da Cozinha;
- temas, configurações, notificações, equipe e permissões;
- operações, delivery, mesas e reservas, locais e transferências, dispositivos e integrações;
- o seletor de aplicativos.

Leia primeiro, nesta ordem: `docs/DIAGNOSTICO.md`, `docs/SEUMEI-DIRECAO-PRODUTO.md` e este arquivo.

Regras:
- Mantenha as áreas protegidas: onboarding, estrutura do monorepo, tokens e API pública da MatrizLib.
- Os dados continuam **mock** até a Sprint 10. Na Sprint 10, só conecte backend depois de pedir aprovação.
- Evolua o que já existe; nunca duplique.
- Execute **uma sprint por vez**, a indicada na seção 5. Ao final, atualize o `DIAGNOSTICO.md`.
- Rode lint, typecheck, testes **e build de produção**. O build ficou sem rodar na última etapa.
- Responda em português.

---

## 1. Pendências herdadas (corrigir primeiro)

| # | Pendência | Origem |
|---|---|---|
| H1 | **Build de produção** não rodou depois das Sprints 6–7 | Relatório final |
| H2 | **Dados de exemplo iguais para todos os perfis**: uma loja de moda vê insumos de café | Sprint 1 |
| H3 | Faltam testes no navegador para **Restaurante, Beleza, OTHER**, para a confirmação de desativar módulo e para o **mobile** | Sprint 1 |
| H4 | **16 avisos** de lint | Relatório final |
| H5 | Dados demo salvos no navegador ficam desatualizados; falta um aviso de "versão nova dos dados, restaurar?" | Relatório final |
| H6 | `NEXT_PUBLIC_SEUMEI_CRM_URL` não está definida, então o CRM aparece como "Não conectado" | App switcher |
| H7 | **Ordem de serviço (OS)** e **Agenda** ainda não existem como telas | Diagnóstico |

---

## 2. Melhorias nas telas existentes

1. **Seed por perfil:** um conjunto de dados demonstrativos por tipo de negócio (café, restaurante, moda, beleza, oficina, OTHER), escolhido pelo próprio resolver.
2. **Versão do seed:** detecta seed antigo no navegador e oferece "Atualizar dados de exemplo" sem apagar o que o usuário criou.
3. **Mobile da operação:** revisar PDV, pedidos, cozinha, delivery e mesas em telas de 375px.
4. **Estados vazios inteligentes:** cada lista vazia sugere a primeira ação certa para o perfil.
5. **Dashboard por perfil:** os widgets padrão de cada perfil vêm de presets do resolver.
6. **Acessibilidade:** navegação só por teclado no PDV e no ⌘K, foco visível e contraste AA em todos os temas.
7. **Performance:** listas grandes com paginação ou virtualização (produtos, clientes, pedidos).

---

## 3. Telas novas da Fase 2 (20)

> Todas respeitam o resolver: só aparecem com a capability ativa.

### A. Serviços (beleza, clínica, oficina)
| # | Tela | Rota sugerida | Capability | Prior. |
|---|---|---|---|---|
| 1 | Agenda (dia / semana / profissional) | `/erp/schedule` | `service.schedule` | P1 |
| 2 | Novo agendamento + encaixe | modal | `service.schedule` | P1 |
| 3 | Profissionais e comissões | `/erp/staff/commissions` | `service.schedule` | P2 |
| 4 | Ordem de serviço (lista + detalhe) | `/erp/work-orders` | `service.workorder` | P1 |
| 5 | Orçamento com aprovação do cliente | `/erp/work-orders/[id]/quote` | `service.workorder` | P2 |
| 6 | Pacotes e planos de serviço | `/erp/packages` | `service.schedule` | P3 |

### B. Varejo e moda
| # | Tela | Rota | Capability | Prior. |
|---|---|---|---|---|
| 7 | Grade de variantes (tamanho × cor) | `/erp/products/[id]/variants` | `stock.variants` | P1 |
| 8 | Etiquetas e código de barras | `/erp/labels` | `stock.variants` | P2 |
| 9 | Promoções e cupons | `/erp/promotions` | núcleo | P2 |
| 10 | Programa de fidelidade | `/erp/loyalty` | núcleo | P3 |

### C. Financeiro e fiscal
| # | Tela | Rota | Prior. |
|---|---|---|---|
| 11 | DRE simplificada | `/erp/finance/dre` | P1 |
| 12 | Centro de custos e categorias | `/erp/finance/categories` | P2 |
| 13 | Notas fiscais (lista, status, "em breve") | `/erp/fiscal` | P2 |
| 14 | Configuração fiscal (regime, CFOP, NCM) | `/erp/settings/fiscal` | P3 |

### D. Gestão
| # | Tela | Rota | Prior. |
|---|---|---|---|
| 15 | Metas e comissões de vendedores | `/erp/goals` | P2 |
| 16 | Relatórios agendados (envio simulado) | `/erp/reports/scheduled` | P3 |
| 17 | Comparativo entre unidades | `/erp/units/compare` | P2 |
| 18 | Changelog / novidades do sistema | `/erp/whats-new` | P3 |

### E. Entrada e conta
| # | Tela | Rota | Prior. |
|---|---|---|---|
| 19 | Login / cadastro reais (Sprint 10) | `/entrar`, `/criar-conta` | P1 |
| 20 | Encerrar conta / exportar meus dados (LGPD) | `/perfil/privacidade` | P2 |

---

## 4. MatrizLib — o que adicionar

- `primitives`: **DatePicker / DateRange**, **TimeSlot**, **Combobox**, **FileUpload** (se ainda não existirem).
- `blocks`: **Calendar/Scheduler** (dia, semana, recurso), **Kanban** genérico (se o delivery ainda não tiver um reutilizável), **VariantGrid**, **StatCompare**.
- Documente cada componente novo na página `/erp/design`.
- Regra: os componentes não conhecem nenhum tipo de negócio. Use props e slots.

---

## 5. Sprints da Fase 2

| Sprint | Escopo | Esforço |
|---|---|---|
| **8** | H1–H5: build, seed por perfil, versão do seed, lint, testes de perfis e mobile | M |
| 9 | Serviços: Agenda (1, 2), OS (4, 5) + Calendar e DatePicker na lib | G |
| 10 | **Backend** (Neon + Better Auth + Drizzle): login (19), tenant, membros reais, autorização no servidor. **Exige aprovação antes de começar.** | G |
| 11 | Varejo: variantes (7), etiquetas (8), promoções (9) | M |
| 12 | Financeiro: DRE (11), categorias (12), metas (15) | M |
| 13 | Cobrança do Seumei com Stripe (planos e faturas reais) | M |
| 14 | Fiscal (13, 14) com provedor de NFC-e/NF-e | G |
| 15 | Restante: 3, 6, 10, 16, 17, 18, 20 | M |

### Sprint 8 — critérios de aceite
- `build` de produção passa.
- Onboarding como **Moda** → estoque sem insumos alimentares; como **Beleza** → serviços de salão; como **Oficina** → peças.
- Seed antigo detectado → banner "Atualizar dados de exemplo" funciona sem perder dados do usuário.
- Restaurante, Beleza e OTHER conferidos no navegador, em desktop e em 375px.
- Lint com 0 erros, e os avisos que sobrarem estão justificados.

---

## 6. Decisões pendentes (perguntar ao dono antes)

1. **CRM:** qual é a URL do CRM independente? O login vai ser compartilhado (SSO) agora ou depois?
2. **Backend:** Neon + Better Auth (recomendado) ou outro?
3. **Fiscal:** qual provedor de NFC-e/NF-e?
4. **Planos:** quais são os nomes, preços e limites reais?
5. **Domínio:** `app.seumei...`, `erp.` / `crm.` ou subpastas?
