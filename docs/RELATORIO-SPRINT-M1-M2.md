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
