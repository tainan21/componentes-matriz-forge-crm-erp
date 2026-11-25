# SeuMei — Plano de UI/UX, auditoria e evolução da MatrizLib

> Documento de decisão para a próxima etapa. **Não implementa mudanças no produto.** Baseado na auditoria visual `SEUMEI-AUDITORIA-UX.pdf` e nos documentos de direção já existentes em `docs/`.

## Leitura executiva

A auditoria encontrou, entre outros pontos: Relatórios excedendo a largura no mobile; ações primárias parcialmente fora da tela no onboarding mobile; uma etapa de tema que não avançou durante o teste mobile (causa ainda não confirmada); tela Equipe aparentemente vazia; navegação lateral composta por trilhos de ícones; inconsistências de progresso entre intake e configuração; cartões do dashboard com espaço ocioso; páginas mobile muito longas; e nomes diferentes para Catálogo/Produtos.

**Importante:** o PDF é um registro visual amplo, não prova que cada rota, variação de estado e viewport foi testada. A captura mobile do onboarding parou na etapa de tema; rotas dinâmicas e fluxos secundários também ficaram pendentes. O próximo agente deve separar fatos reproduzidos, hipóteses e lacunas — sem tratar hipótese como bug confirmado.

## Próximos 10 passos simples

Ordem sugerida: resolver primeiro falhas de leitura/interação, depois consistência e refinamento. “Simples” significa mudanças focadas, não necessariamente sem teste.

| # | Passo | Resultado esperado | Prioridade |
|---|---|---|---|
| 1 | **Ocultar a scrollbar do menu lateral minimizado**, preservando rolagem por mouse, trackpad e teclado; manter um indicador discreto de que há mais itens. | Sidebar mais limpa sem perder descoberta nem acessibilidade. | P1 |
| 2 | **Refinar as scrollbars dos painéis com rolagem própria**: trilho discreto, thumb visível no hover/foco, contraste adequado em claro/escuro e dimensões coerentes por plataforma. | Rolagem percebida como parte do produto, não como elemento estranho. Evitar depender apenas de hover. | P2 |
| 3 | **Melhorar o menu lateral de apps**: agrupar por tarefa, dar rótulos ou tooltips acessíveis, destacar seleção e foco, explicar badges numéricos e revisar a diferença entre sidebar expandida e minimizada. | Menos adivinhação e menor custo de encontrar módulos. | P1 |
| 4 | **Fazer o topbar refluído e redimensionável, sem posicionamento absoluto para o conteúdo principal**: ao recolher controles, o layout redistribui espaço e não deixa uma “parte minimizada” sobreposta. | Topbar previsível em desktop/tablet e em estados recolhidos. | P1 |
| 5 | **Corrigir overflow em Relatórios no mobile**: gráfico, legenda e abas se adaptam ao contêiner; nenhum eixo ou controle fica cortado. | Leitura e operação sem rolagem horizontal acidental. | P0 |
| 6 | **Fixar e reorganizar ações do onboarding mobile**: CTA ocupa a largura disponível, respeita safe-area e teclado e não compete com a prévia. | Continuar/Voltar sempre visíveis e acionáveis. | P0 |
| 7 | **Explicar validação e estados vazios/carregando/erro**: confirmar por que o tema não avançou; garantir que Equipe mostre skeleton, estado vazio ou erro em vez de parecer em branco. | Usuário entende o que ocorreu e o que fazer. | P0 — investigar primeiro |
| 8 | **Reorganizar a grade do dashboard**: altura natural, hierarquia por tarefa, menos áreas vazias e atividade recente em posição mais útil. | Primeira dobra mostra o essencial para abrir e operar o dia. | P2 |
| 9 | **Unificar nomenclatura e navegação de Catálogo/Produtos** em onboarding, menu, rotas, títulos e busca. | Um conceito, um rótulo consistente, sem destino que pareça duplicado. | P2 |
| 10 | **Fazer uma passada de acessibilidade operacional**: foco visível, ordem de tabulação, alvos de toque, nomes acessíveis para ícones e respeito a `prefers-reduced-motion`. | Fluxos críticos usáveis por teclado, leitor de tela e toque. | P1 |

### Os quatro exemplos pedidos, em linguagem de execução

1. Remover a barra visível do menu lateral minimizado sem remover a capacidade de rolar.
2. Melhorar o visual das scrollbars internas, preservando contraste, foco e convenções do sistema operacional.
3. Refinar o menu lateral de apps (grupos, rótulos, tooltips, estados selecionado/foco e badges compreensíveis).
4. Refatorar o topbar para ocupar espaço no fluxo normal e redimensionar/refluir ao recolher; não sobrepor o conteúdo nem deixar um fragmento minimizado.

## Dois passos complexos

### Complexo A — Transformar MatrizLib em um sistema de UI distribuível

**Objetivo:** tornar a MatrizLib uma plataforma de design system sustentável, aproveitando sua estrutura atual (`tokens`, `themes`, `primitives`, `ui`, `blocks`, `product-ui`, `shells`, `react-utils`) em vez de recomeçar ou clonar shadcn.

**Etapas internas sugeridas:**
1. Auditar exports, dependências, consumidores reais no ERP, duplicações e estabilidade da API pública.
2. Definir a fronteira: tokens e primitivas genéricas na lib; linguagem, regras de negócio e composição específica no app.
3. Consolidar tokens primitivos, semânticos e de componente; documentar temas claro/escuro, densidade, estados, acessibilidade e compatibilidade.
4. Padronizar contrato de cada componente: props, slots, teclado, estados, responsividade, exemplos, depreciações e testes.
5. Criar catálogo/documentação visual e exemplos executáveis; adicionar matriz de temas e tamanhos com testes visuais e de acessibilidade.
6. Decidir distribuição: pacotes versionados para componentes estáveis **e**, se houver demanda, um registry de blocos copiáveis/customizáveis inspirado no fluxo do shadcn.
7. Definir versionamento, changelog, política de breaking changes, CI e processo de contribuição.

**Recomendação:** não tratar “parecer shadcn” como objetivo. O shadcn/ui é especialmente conhecido por distribuir componentes como código editável no projeto consumidor; a MatrizLib já é um monorepo de pacotes compartilhados. Primeiro fortaleça a API/pacotes. Um registry copiável pode ser uma camada complementar, não uma migração obrigatória. Evite manter duas implementações do mesmo componente.

**Aceite:** um componente pode ser consumido no ERP com API estável, exemplos documentados, tema claro/escuro, teclado funcional, testes automatizados e sem dependência de conceito de negócio.

### Complexo B — Reorganizar onboarding, navegação e shell por jornadas

**Objetivo:** alinhar as respostas de negócio, capabilities, navegação, dashboard e onboarding em jornadas claras e consistentes, sem quebrar dados persistidos nem regras de perfil.

**Escopo de análise:** mapa de rotas e estados; modelo de capabilities/archetypes; fonte do progresso; organização do menu desktop/mobile; topbar colapsável; preview/CTA mobile; destinos e nomenclatura; estados vazios e limites de módulos; transições, foco e teclado.

**Aceite:** jornadas validadas por perfil (ex.: restaurante, varejo, beleza e oficina), com progresso compreensível, sem overflow em larguras suportadas, navegação acessível e testes de regressão. Qualquer mudança em onboarding/contratos deve ser proposta separadamente antes de ser implementada, pois há instruções existentes que tratam o onboarding como área protegida.

## O que o próximo agente deve analisar além do código

Não basta ler arquivos. Fazer uma auditoria de comportamento e contexto:

1. **Requisitos e histórico:** comparar `DIAGNOSTICO.md`, `SEUMEI-DIRECAO-PRODUTO.md`, `SEUMEI-FASE-2.md`, guia de onboarding, auditoria PDF e instruções de áreas protegidas. Marcar conteúdo desatualizado ou contraditório.
2. **Inventário de rotas:** rotas estáticas/dinâmicas, redirects, links quebrados, rotas sem entrada visível, entradas sem destino, permissões/capabilities, links profundos e fluxos de retorno.
3. **Navegador real:** testar páginas e tarefas em desktop, tablet e mobile; temas claro/escuro; menu expandido/recolhido; hover, foco, teclado, toque e rolagem. Incluir hover nos módulos, como pedido original.
4. **Estados e interações:** carregando, vazio, erro, sucesso, desabilitado, validação, modal aberto, confirmação, hover/focus/active; testar botões e formulários, não só capturar telas estáticas.
5. **Responsividade:** overflow horizontal, sticky/fixed/absolute e empilhamento, teclado virtual, safe-area, zoom e larguras 360/390/768/1024/1280/1440 px. Anotar viewport e evidência de cada achado.
6. **Acessibilidade:** semântica, labels, nomes acessíveis, foco e ordem de tabulação, leitor de tela, contraste, alvos de toque e movimento reduzido; combinar ferramentas automatizadas com verificação manual.
7. **Consistência visual:** tokens e temas, tipografia, espaçamento, raios/bordas, ícones/logos, densidade, mensagens, estados e padrões duplicados entre app e MatrizLib.
8. **Arquitetura e manutenção:** quem importa cada pacote, API pública, dependências circulares, duplicação, fronteira genérico/domínio, compatibilidade e impacto de mudanças.
9. **Dados e honestidade do produto:** diferenciar mock/demonstração/real, persistência e reset, mensagens de integração, dados de seed por perfil e comportamentos que parecem reais sem serem.
10. **Desempenho e estabilidade:** peso por rota, imagens, renderizações, listas grandes, erros de console/rede, Web Vitals quando relevante e comportamento sob carregamento lento.
11. **Testes existentes e ausentes:** ligar cada achado a teste que reproduz; propor unitário, integração e navegador. Registrar passos de reprodução e critérios objetivos de aceite.
12. **Risco e plano de rollout:** arquivos/contratos afetados, dados persistidos, compatibilidade, áreas protegidas, dependências entre entregas e plano de reversão.

**Formato de cada achado:** `ID | severidade | fato/hipótese | página/viewport/estado | passos para reproduzir | evidência | impacto | causa provável (se confirmada) | recomendação | critério de aceite | confiança`.

## Prompt de 6 linhas para o próximo agente

```text
1. Analise o repositório inteiro e leia primeiro docs/DIAGNOSTICO.md, docs/SEUMEI-DIRECAO-PRODUTO.md, docs/SEUMEI-FASE-2.md, docs/ONBOARDING-GUIDE.md e docs/SEUMEI-AUDITORIA-UX.pdf; respeite áreas protegidas e não altere arquivos nesta fase.
2. Mapeie rotas, componentes, pacotes MatrizLib, capabilities, dependências, docs conflitantes, fluxos e estados; identifique o que é real, mock, duplicado, obsoleto, inacessível ou sem cobertura.
3. Reproduza no navegador os fluxos críticos em desktop/tablet/mobile, claro/escuro e menu aberto/recolhido; teste hover, teclado, toque, scrollbars, topbar, validação, loading, vazio, erro e overflow.
4. Audite acessibilidade, consistência visual, responsividade, desempenho, segurança de fluxo e dados, console/rede e regressões; diferencie evidência confirmada de hipótese e lacuna.
5. Entregue inventário, screenshots nomeados por rota/viewport, achados priorizados com reprodução/impacto/aceite, riscos, dependências e proposta de 10 passos simples + 2 complexos, sem implementar.
6. Aguarde aprovação explícita; depois implemente somente o escopo aprovado em etapas pequenas, com testes e comparação visual, sem quebrar contratos, persistência ou API pública da MatrizLib.
```

## Decisões para o dono antes de implementar

- Aprovar primeiro os 4 refinamentos de navegação/topbar ou priorizar os bloqueios P0?
- A MatrizLib será somente pacote versionado, registry copiável, ou combinação dos dois?
- Quais breakpoints e navegadores são oficialmente suportados?
- Quais telas de onboarding são protegidas contra redesign e qual é o processo para aprovar uma exceção?
- Qual nomenclatura fica: “Catálogo” ou “Produtos”?

## Documentos relacionados

- `docs/SEUMEI-AUDITORIA-UX.pdf` — capturas e achados visuais da auditoria.
- `docs/DIAGNOSTICO.md` — inventário/status do produto e implementação.
- `docs/SEUMEI-DIRECAO-PRODUTO.md` — princípios e áreas protegidas.
- `docs/SEUMEI-FASE-2.md` — proposta de evolução funcional.
- `docs/ONBOARDING-GUIDE.md` — histórico e fluxo do onboarding.
