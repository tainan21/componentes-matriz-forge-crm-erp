# SeuMei — Guia do onboarding e próximos passos

## 0. Onboarding V2 (atual)

**Fluxo:** entrada com 4 blocos → identidade (nome, logo, cor; uma pergunta por tela) → cidade + "Montado para você" → (passo a passo ou "Montar tudo e revisar") → revisão → ativar → final com **Publicar loja / Editar loja** → `/erp`.

| Área | Entrega | Onde |
| --- | --- | --- |
| Entrada | 4 blocos, cada um com uma única pergunta e opções do mesmo tipo: atividade (+ nicho opcional), onde atende (múltipla, pré-marcada pelo ramo), o que organizar (até 2), rotina. Todos podem ser pulados. Painel "Seu SeuMei" mostra os módulos se montando ao vivo. | `screens/onboarding/intake.tsx`, `intake-live-panel.tsx` (substitui `entry-picker.tsx`) |
| Contrato | `PrioritySchema`, `RoutineSchema`, `MAX_PRIORITIES`. `BUSINESS` aceita `priorities?` e `routine?` (omitido mantém o salvo). `CompanySetup.priorities?/routine?` opcionais: snapshots antigos seguem válidos. `SaveStepsInputSchema.land?: 'REVIEW' \| 'NEXT'` (padrão REVIEW). | `domain/onboarding/contracts.ts` |
| Domínio | `recommendModules(..., signals)` (prioridades só adicionam módulos), `PRIORITY_MODULES`, `firstOpenStep`, `intakeSignals`. | `domain/onboarding/domain.ts`, `service.ts` |
| Engine | `businessArchetype` recebe `priorities`/`routine`: reordena capacidades (prioridade → rotina → nicho), `featuredModules`, `suggestedPriorities`, `suggestedMode` (equipe/muitos pedidos → Avançado), densidade (muitos pedidos → compacta). Sem as novas respostas, o resultado é idêntico ao v4. "Agenda" liga `services.appointments` para qualquer tipo (`BusinessProfile.priorities`). | `domain/archetype/archetype.ts`, `domain/experience/capabilities.ts` |
| Modo | Nunca é pergunta. A rotina sugere o modo uma vez (na primeira entrada) se a pessoa não mexeu no seletor do topo. | `finishIntake` em `onboarding-experience.tsx` |
| Identidade | 3 telas: nome (endereço/CNPJ num "Endereço e documento" recolhido, só no Avançado), logo (Pular), cor (cores do logo + do ramo + "Outra"). A cor vira tema de marca na hora e é salva como preferência. | `scenes/company-scenes.tsx`, `IDENTITY_PARTS` em `copy.ts` |
| Cidade | Perguntada uma única vez, na tela "Em que cidade você está?", junto do cartão de sugestões. | `LocalizationScene` + `auto-build-card.tsx` |
| Editar respostas | Rail (Negócio/Operação), revisão ("Seu negócio") e "Mudar respostas" reabrem a entrada no bloco certo; salvar volta para a primeira cena aberta (ou a revisão). | `go()` / `INTAKE_BLOCK` |
| ChoiceCard | Card único (ícone, título, uma linha, área inteira clicável, mola na seleção, 1 coluna no celular). `ChoiceGrid` usa ele por dentro. | `screens/onboarding/choice-card.tsx` |
| Final | Publicar loja (ação existente) + Editar loja. No Simples, a loja mínima recebe um rascunho publicável a partir das sugestões ao ativar. | `scenes/completed-scene.tsx` |
| Editor da loja | `?loja=editar` em qualquer rota do ERP abre o Studio existente num painel em tela cheia (sobe com mola), com Salvar e Descartar (restaura o rascunho do momento em que abriu). | `screens/erp/store-studio/store-studio-overlay.tsx`, `StoreStudioScreen({ embedded })`, `replaceDraft` |
| Motion | Transição entre blocos, seleção com mola, progresso contínuo (entrada e cenas), entrada escalonada; tudo com `MotionConfig reducedMotion="user"`. | — |

Testes: 7 novos em `archetype.test.ts` (compatibilidade v4, ordem por prioridade, agenda como capacidade, rotina → densidade/modo, `land: 'NEXT'`, edição sem perder dados, máximo de 2, snapshot antigo). Total: 139.

**Pendências da V2:** logos de marcas (WhatsApp, Instagram, iFood) nos cards de canal ainda não entraram; o painel do Studio no celular herda o layout empilhado do editor (funciona, mas merece um modo de abas próprio); "Descartar" com alterações não pede confirmação; Esc só fecha o painel sem alterações.

## 1. O que já foi feito (V1)

| Área | Entrega | Onde |
| --- | --- | --- |
| Entrada | (Substituída na V2, ver seção 0.) As 4 portas antigas misturavam canal, categoria e modo. | — |
| Arquétipo | Nicho → módulos, funções, tema, loja e calendário sugeridos, sempre com o "porquê". | `src/domain/archetype/archetype.ts` |
| Sugestões prontas | 1ª opção: "Usar sugestões e conferir cada passo". 2ª: "Montar tudo e revisar" (salva tudo de uma vez, tudo ou nada). | `auto-build-card.tsx`, `auto-build.ts`, `saveSteps` no service |
| Cidade | A cidade digitada no cartão de sugestões fica guardada e já aparece preenchida na etapa de localização. | `onCityChange` no `onboarding-experience.tsx` |
| Módulos | Mapa "O que você ganha": 8 principais no simples, agrupado por área no avançado. | `scenes/setup-scenes.tsx` |
| Ambiente | Cor da marca (pelo logo ou por sugestões), 3 temas recomendados, catálogo completo opcional. | `brand-theme-picker.tsx` |
| Revisão | "O que você ganhou" + datas fortes do ramo. Editar uma etapa volta direto para a revisão. | `scenes/review-scene.tsx`, `nextStepAfter` |
| Final | "Editar minha loja" (abre o editor) no lugar de "Publicar minha loja". | `scenes/completed-scene.tsx` |
| Celular | Prévia em gaveta (botão "Prévia" na barra inferior). | `onboarding-experience.tsx` |
| Barra superior | Estado da operação (pedidos, caixa, loja), menu "Exibição", modo foco (Shift+F). | `screens/erp/shell/topbar.tsx` |
| Produção | Corrigido o erro ao abrir `/erp` na Vercel (ver seção 2). | `domain/onboarding/snapshot-cookie.ts` |

## 2. O erro do `/erp` na versão publicada

**Causa:** o repositório do onboarding guarda os dados na memória do servidor. Aqui no preview existe um único servidor, então funciona. Na Vercel, cada requisição pode cair numa instância diferente. A instância que abria o `/erp` não tinha a empresa salva e mandava a pessoa de volta para o onboarding, ou dava erro.

**Correção provisória (feita):** cada ação que dá certo grava uma cópia compactada dos dados em cookies seguros (httpOnly). Se uma instância estiver vazia, ela recupera os dados desses cookies. O logo enviado como imagem embutida (data URL) fica de fora para respeitar o limite de tamanho dos cookies.

**Correção definitiva (próximo passo):** criar o adaptador Neon para `OnboardingRepository`. Ele usaria uma tabela `onboarding_snapshots(company_id pk, data jsonb, version int)`, mais `idempotency_keys` e `products`. Antes disso, a interface precisa virar assíncrona (`load`/`save` com `Promise`), e o service e as páginas precisam ser ajustados.

## 3. O que faltou

- Persistência real (Neon) e autenticação (Better Auth). Hoje a sessão é só um cookie de sandbox.
- Produtos e respostas repetidas (idempotência) ainda ficam só na memória; não são copiados para os cookies.
- O logo enviado não sobrevive à troca de instância (precisa do Blob storage).
- O fundo do popover "Exibição" no tema escuro não foi conferido com o menu já aberto.
- Não existe teste de ponta a ponta automatizado (só testes de unidade com Vitest, 132 passando).

## 4. Próximos passos (em ordem)

1. **Neon + repositório assíncrono:** acaba de vez com o problema do `/erp` e permite várias pessoas usando ao mesmo tempo.
2. **Loja como foco:** depois do onboarding, abrir direto o editor da loja com um checklist de 3 itens: produtos, fotos e publicar. A publicação passa a acontecer só dentro do editor.
3. **Menos texto (regra):** título com até 6 palavras, apoio com até 8 e no máximo uma linha de ajuda por campo. Revisar `domain/onboarding/copy.ts`, as cenas e a revisão.
4. **Portas da entrada mais inteligentes:** cada porta também esconde as etapas que não importam. Por exemplo, "Vender no balcão" pula Vitrine e Loja até a pessoa ligar a loja.
5. **Blob para o logo:** enviar o arquivo para o Blob e guardar só o endereço.
6. **Teste de ponta a ponta** do fluxo: entrada → sugestões → revisão → ativar → `/erp`.
7. **Barra superior:** a contagem de pedidos deve se atualizar sozinha em tempo real, e o modo foco precisa funcionar também no celular.

## 5. Como continuar

- Os tipos são verificados com `npx tsc --noEmit -p apps/seumei/erp/tsconfig.json`.
- Os testes rodam com `npx vitest run`.
- Para ver o onboarding do zero, use uma sessão nova do navegador (sem cookies).
