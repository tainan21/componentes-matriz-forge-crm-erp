# SeuMei — Continuidade da Etapa 7 e verificação final

**Estado desta entrega:** documentação de continuidade. A implementação foi explicitamente congelada neste turno: nenhum código de produto foi alterado, nenhum teste foi executado e nenhum arquivo de aplicação foi tocado.

## 1. Resumo executivo

- **Etapas 0–6:** consideradas concluídas conforme o histórico de execução e os checkpoints anteriores. O trabalho cobriu o fechamento das pendências da absorção, fundação, conversas, registros, vendas/atendimento, crescimento no ERP e analytics/surpresas.
- **Etapa 7 — Design Systems:** em andamento. O histórico confirma trabalho já feito na camada CSS de gramáticas/tokens, adaptação inicial de componentes MatrizLib, hooks `data-slot`, inclusão da gramática no contexto de preferências/layout e integração inicial com `AppearanceSync`/aparência do CRM. Isso é evidência de implementação parcial, não comprova critérios de aceite.
- **Estimativa de progresso:** aproximadamente **90% do escopo total** (7 etapas anteriores concluídas de 8 marcos, mais Etapa 7 parcialmente implementada). Logo, estamos a cerca de **10 pontos percentuais de 100%**. É uma estimativa de planejamento, não uma medição baseada em checklist completo. Não declarar 100% até rodar e registrar as verificações abaixo.
- **Estado técnico agora:** o `git status --short` e `git diff --stat` do checkout consultado não retornaram alterações pendentes. Isso não prova que o trabalho histórico esteja completo ou que os checks estejam verdes; exige confirmar o branch/commit e executar a validação em uma retomada autorizada.

## 2. Limite de segurança solicitado

**Não continuar nem aplicar mudanças de implementação sem autorização explícita posterior.** Neste momento, apenas preparar a continuidade. Preservar código e dados; não remover temas legados, não executar migrações, não substituir arquivos, não publicar e não fazer push.

Na retomada autorizada, trabalhar de forma incremental, com escopo front-end no monorepo `SeuMei` (`apps/seumei/erp` + `packages/matrizlib`), e conferir o diff após cada grupo de mudanças sensíveis.

## 3. Fontes e documentos que devem acompanhar a retomada

Ler, nesta ordem, os documentos do repositório e os anexos originais da conversa:

1. `docs/SEUMEI-ABSORCAO-CRM.md` — separação ERP/CRM, mapa de telas, contratos, decisões, riscos e requisitos das Etapas 0–7.
2. `docs/RELATORIO-SPRINT-M1-M2.md` — auditoria das missões, critérios anteriores e progresso histórico.
3. `docs/SEUMEI-CONTRATOS-API.md` — ports, eventos e desenho de SSO, se presente no checkout; o histórico diz que foi criado, mas confirmar existência e estado.
4. Anexo **PLANO-FASE-FINAL** (histórico: F1/F2/F3 e lacunas das missões).
5. Anexo **SEUMEI-GRAMATICAS-DS** (histórico: conceito Gramática × Tinta × Modo × Densidade, níveis de tokens, seis gramáticas, regras e G1–G5).
6. Anexo **SEUMEI-PROMPT-GRAMATICAS-DS** (histórico: prompt e aceite detalhado para a biblioteca de DS).
7. Anexo **SEUMEI-ABSORCAO-CRM** (histórico: arquitetura, escopo, eventos, LGPD, mobile, desempenho, surpresas e plano das etapas).
8. Prompt original completo do usuário (registrado na conversa inicial, incluindo contrato de onboarding, fronteiras ERP/CRM, etapas e entregáveis).
9. Referência CRM `matriz-crm-3-upUvE.zip`, se ainda necessária para conferir tokens WhatsApp; no histórico, a cópia de trabalho foi extraída em `/tmp/crm`. Confirmar que está disponível antes de depender dela.

Os anexos acima são fontes de requisito; não inventar conteúdo que não esteja no checkout/anexos. Caso um arquivo referido não exista no clone, registrar isso como bloqueio de acesso e usar a cópia da conversa quando disponível.

## 4. O que já há de evidência para a Etapa 7

Pelo histórico, já foram iniciados/registrados:

- CSS de gramática com três níveis (primitivos, semânticos, componente), variações para Balcão, Caderno, Painel, Vitrine, Calmo, WhatsApp e duas gramáticas-surpresa (Lambe e Cupom), suporte a movimento reduzido e escopos de preview.
- Migração inicial de estilos de Button, controles de formulário, painéis/cards, badges, overlays/toasts e DataTable para tokens.
- Inclusão inicial de `data-slot` em componentes relevantes.
- Tipo/registro de gramática e integração preliminar com preferência, cookie, primeiro paint e `AppearanceSync`.
- Fontes para as gramáticas adicionadas com intenção de não pré-carregar todas.

**Não comprovado ainda:** a lista completa de arquivos migrados; aplicação consistente de variantes nos componentes requeridos; equivalência visual do Balcão; contrato/tokens congelados do WhatsApp; snapshots; AA/AAA em todas as combinações; voice packs; Laboratório de DS funcional; persistência e desfazer; ausência de flash; lint sem literais; compatibilidade de rotas/dados/funções; build e testes finais.

## 5. Pendências da Etapa 7 — checklist de retomada

### G1 — Gramática e tokens
- [ ] Auditar `packages/matrizlib/tokens`, `themes` e estilos globais contra o doc de gramáticas.
- [ ] Confirmar `Grammar` tipado, registro de IDs, defaults compatíveis e tolerância a valor ausente/desconhecido (Balcão).
- [ ] Garantir `data-grammar` e `data-density` no documento e escopos de preview sem alterar tinta/modo.
- [ ] Confirmar que Balcão continua identidade principal e não sofre regressão visual; refinamento não pode descaracterizar.
- [ ] Preservar temas/IDs antigos como tintas compatíveis; nenhuma remoção destrutiva.

### G2 — MatrizLib
- [ ] Completar auditoria/migração de Button, Input, Select, Card, Badge, Tabs, Dialog/Sheet, DataTable, EmptyState, StatCard, Charts, Sidebar/Nav e Toast para tokens semânticos/de componente.
- [ ] Substituir estilos hard-coded só onde seguro, sem mudanças acidentais de layout nem dependência de `if (grammar === ...)` espalhada.
- [ ] Adicionar teste/lint focado para literais proibidos (`rounded-[`, `shadow-[`, hex de cor e durações), com allowlist explícita apenas se necessária e justificada.
- [ ] Confirmar estados de foco, teclado e `prefers-reduced-motion`.

### G3 — Gramáticas
- [ ] Validar seis gramáticas-base: Balcão, Caderno, Painel, Vitrine, Calmo e WhatsApp travada.
- [ ] Conferir as duas surpresas (Lambe e Cupom) como gramáticas distintas, com identidade real e sem deslocar Balcão da posição padrão.
- [ ] Confirmar WhatsApp `locked`, excluída de edição/aplicação indevida, e snapshot estável dos tokens relevantes.
- [ ] Confirmar AA nas combinações de gramática × modo claro/escuro (12 pares para seis gramáticas) e AAA para Calmo, com teste puro sobre tokens.
- [ ] Confirmar contraste do verde WhatsApp em texto pequeno pela variante forte apropriada.

### G4 — Voice packs
- [ ] Adicionar packs tipados para sucesso, erro, vazio e confirmação.
- [ ] Integrar em toast, EmptyState e confirmações sem reescrever textos de domínio indevidamente.
- [ ] Testar seleção por gramática e fallback para português/Balcão.

### G5 — Laboratório de DS em Aparência
- [ ] Comparar prévias reais, lado a lado, em escopo isolado (`ThemeScope` ou equivalente), sem interferir na tela ativa.
- [ ] Incluir tinta, modo e densidade em tempo real e verificador de contraste legível.
- [ ] Implementar “Aplicar só para mim” e “Aplicar para a empresa” de acordo com a política/permissão existente.
- [ ] Incluir desfazer de 10 segundos e estados de sucesso/erro acessíveis.
- [ ] Persistência tolerante: gramática da empresa + override do membro; a experiência WhatsApp do CRM não deve sobrescrever a preferência persistida global.
- [ ] Evitar flash de tema/gramática no primeiro paint; comprovar a estratégia existente do script de `<head>`.

## 6. Verificação final necessária (não executada neste turno)

Fazer na retomada aprovada; usar scripts realmente definidos no `package.json` do monorepo e não presumir comandos inexistentes.

1. **Antes de alterar:** confirmar branch/commit, `git status`, existência dos documentos e dependências do workspace; ler `package.json`, config de lint e scripts de validação.
2. **Verificação técnica:** executar o conjunto exigido pelo repositório (incluindo `pnpm verify` e `pnpm build:check`, conforme disponíveis), testes de tokens/gramáticas/contraste/snapshot, typecheck e lint. Registrar contagens, avisos e falhas reais.
3. **Acessibilidade:** teclado/foco, nomes acessíveis, zoom/reflow e reduced motion. Cobrir AA/AAA automatizado e uma verificação manual breve dos pontos de maior risco.
4. **Navegador:** smoke test responsivo em 360 e 1280 px, modo claro e escuro, nas telas reais pedidas nos docs — Início, uma tabela, um formulário e inbox/CRM — nas gramáticas disponíveis. O usuário dispensou rodada visual extensa e screenshots; não produzir prints em massa. Registrar apenas resultados e problemas.
5. **Regressão funcional:** confirmar que trocar gramática não altera rotas, dados, permissões nem ações; CRM WhatsApp usa a aparência travada; instalação/conector e outbox permanecem com fonte única.
6. **Fechamento:** atualizar `docs/RELATORIO-SPRINT-M1-M2.md` (ou renomear somente com cuidado e referências ajustadas), incluir Etapa 7, evidências, pendências e limitações de backend; revisar o diff integral e confirmar nenhum segredo/dado pessoal.
7. **Aceite 100%:** todas as caixas do checklist e etapas 0–7 com evidência, verificações verdes e relatório atualizado. Dependências de backend/SSO devem permanecer explicitamente fora do escopo, sem serem contadas como falha do front-end.

## 7. Composição para continuar em uma nova conversa

Anexar/colar na nova conversa: **(a)** o prompt original completo do usuário; **(b)** este documento; **(c)** os documentos de referência listados na seção 3, especialmente os dois anexos novos de gramáticas; **(d)** se possível, o ZIP CRM original. Assim o contexto de requisitos é preservado sem depender do histórico da conversa.

### Prompt novo de retomada (usar somente após liberar a implementação)

```text
Estamos continuando o monorepo SeuMei. Leia integralmente o prompt original anexado e este documento `docs/CONTINUIDADE-ETAPA-7-VERIFICACAO-FINAL.md`, além dos documentos de referência listados nele: absorção CRM, relatório de sprint, plano de fase final, especificação de gramáticas e prompt de gramáticas. Leia também os arquivos atuais do checkout; o histórico não substitui a inspeção do estado real.

Escopo: concluir a Etapa 7 (G1–G5) e a verificação final, front-end apenas. O usuário pediu para manter a implementação congelada até uma autorização explícita; não altere código antes dessa autorização. Quando autorizada, faça mudanças pequenas, auditáveis e reversíveis, preservando dados e temas legados. Balcão permanece o padrão principal e deve continuar reconhecivelmente SeuMei; preserve WhatsApp travada. As duas gramáticas-surpresa Lambe e Cupom já aparecem no histórico como iniciadas: confirme sua presença e identidades no código antes de editar.

Primeiro, faça auditoria dos arquivos, do branch/diff, dos scripts e de cada critério G1–G5. Não assuma que o trabalho histórico está válido: rode checks após a autorização e registre evidências. Feche apenas lacunas confirmadas. Não introduza backend nem altere contratos fora do escopo. Preserve separação ERP/CRM, persistência tolerante, acessibilidade e compatibilidade com IDs antigos.

Critérios: tokens em três níveis; `data-grammar`/`data-density`; componentes MatrizLib adotando tokens/variantes; snapshots do WhatsApp; contraste AA em todas as gramáticas × modos e AAA no Calmo; voice packs; Laboratório de DS com preview real, aplicação pessoal/empresa e desfazer; ausência de flash; lint/teste para literais; reduced motion; Balcão padrão sem descaracterização; duas gramáticas-surpresa distintas. Complete o smoke test enxuto em 360/1280, claro/escuro nas telas relevantes, execute `pnpm verify` e `pnpm build:check` (ou os scripts equivalentes confirmados no monorepo), e atualize o relatório de sprint.

No final, entregue: status por G1–G5 e por etapas 0–7; percentual com método explícito; testes e resultados concretos; arquivos alterados; riscos e itens de backend ainda pendentes. Não declare 100% sem evidência de aceite para cada critério. Se surgir decisão sensível ou risco de perda de dados, pare e pergunte antes de agir.
```

## 8. Como calcular a conclusão ao final

Usar checklist ponderado e evidência:

- Etapas 0–6: validar no relatório/histórico e marcar apenas critérios comprovados.
- Etapa 7: contar G1–G5 por critérios de aceite comprovados, não por quantidade de código escrito.
- Percentual = critérios comprovados ÷ critérios totais × 100, com critérios bloqueados declarados separadamente.
- Considerar 100% somente quando todos os critérios de front-end e verificação final estiverem comprovados. SSO/backend e integrações reais seguem como pendências fora do escopo, se assim confirmarem os documentos.
