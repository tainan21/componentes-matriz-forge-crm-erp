# SeuMei — Próximos passos (sem backend)

Onboarding, inteligência por nicho, design system (ERP + loja), responsividade e barra superior.

---

## 0. O que encontrei no código hoje

| Área | Estado atual | Problema |
|---|---|---|
| **Onboarding** | 10 cenas (`IDENTITY → REVIEW`), 7 módulos (`catalog, orders, stock, restaurant, customers, finance, store`) | O ERP já tem **~45 telas** e **20 capacidades** (`food.kitchen`, `dining.tables`, `services.appointments`, `stock.purchasing`…). O onboarding liga e desliga “blocos grandes” e o usuário nunca vê o que de fato ganhou. |
| **Inteligência** | `recommendModules`, `recommendPreset`, `recommendTemplates`, `seedProfileFor` (6 perfis), `CAPABILITY_RULES` | São 4 motores separados, cada um com uma regra própria. Não existe **um perfil de negócio único** que alimente todos, nem um “porquê” explicado ao usuário. |
| **Tokens** | `seumei.css` com ~540 linhas: cores (13 temas × light/dark), `radius`, `hard-shadow`, `dur-*`, `type-display*` | Quase tudo é **cor**. Não há escala de tipografia, espaçamento/densidade, forma por componente, elevação semântica, nem tokens de movimento além da duração. Daí a sensação de que os temas “só trocam a tinta”. |
| **Temas ERP × Loja** | 14 temas ERP (`balcao`, `feira`, `onix`…) + 18 presets de loja (`COSMIC_DINER`, `FORNO`, `TORRA`…) + 12 templates de layout | **São dois sistemas paralelos** que não conversam: um lojista escolhe a identidade duas vezes e o resultado não combina. |

---

## 1. Design system: de “paleta” para “identidade”

### Referências do mercado e o que aproveitar

| Sistema | Ideia útil para nós |
|---|---|
| **Material 3** | Tokens em 3 camadas (*ref → sys → comp*) e cor gerada a partir de **uma semente**, com contraste garantido. |
| **Shopify Polaris + temas Online Store 2.0** | O lojista ajusta pouquíssimas coisas (cor, fonte, cantos, espaçamento) e o tema cuida do resto. É o modelo de `settings_schema`. |
| **Radix Themes** | Poucos parâmetros globais (`accentColor`, `grayColor`, `radius`, `scaling`) já geram visuais bem diferentes. É simples e muito eficaz. |
| **Atlassian / IBM Carbon** | Densidade e elevação como tokens próprios. Bom para telas operacionais (cozinha, caixa, estoque). |
| **Linear / Vercel Geist** | Uma escala tipográfica rígida e contraste de cinzas bem calibrado. É isso que faz parecer “caro” sem esforço. |

### Proposta: tokens em 3 camadas

```
1. Primitivos   → escalas cruas: cor OKLCH (12 passos), fonte, espaço 4px, raio, sombra, curva
2. Semânticos   → papel: surface/*, text/*, action/*, status/*, space/density, elevation/1-4
3. Componente   → button/radius, card/padding, input/height, nav/item-height, table/row-height
```

Um **tema** passa a ser uma pequena receita, não um CSS gigante:

```ts
{
  seed: '#0E7A4F',            // gera a escala da marca com contraste AA garantido
  neutral: 'quente' | 'frio' | 'neutro',
  type: { display: 'Fraunces', body: 'Inter', scale: 1.2 },
  shape: 'reto' | 'equilibrado' | 'macio',      // → raios por componente
  depth: 'contorno' | 'suave' | 'carimbo',      // → elevações
  density: 'confortável' | 'padrão' | 'compacto',
  motion: 'calmo' | 'equilibrado' | 'ágil',
}
```

Vantagens:
- Os temas ficam bem diferentes uns dos outros (tipo, forma e profundidade mudam, não só a cor).
- Cada tema vira uns 10 parâmetros em vez de ~40 linhas de CSS por modo, e o **escuro é derivado** de forma consistente.
- O lojista pode criar **o tema dele** a partir da cor do logo, sem quebrar o contraste.
- `ThemeTraits` (que já existe como descrição) vira **valor real**.

### Unificar ERP e loja com a “Identidade da marca”

Um único objeto **Brand** (cor, fontes, forma, logo), escolhido uma vez no onboarding:
- **Loja:** usa a identidade de forma expressiva (hero, fotos, tipografia grande).
- **ERP:** usa a mesma identidade de forma **contida**: só o acento e a fonte de títulos. A legibilidade operacional continua protegida pelo tema do sistema.
- Os 18 presets de loja viram **“estilos de vitrine”** aplicados sobre a Brand, e não paletas soltas.

### Temas pensados para lojistas (por ofício, não por cor)

| Coleção | Exemplos | Caráter |
|---|---|---|
| Comida & bebida | Forno, Torra, Confeito, Feira | Fotos grandes, tons quentes, preço em destaque |
| Moda & beleza | Ateliê, Vitrine, Studio | Serifa editorial, muito respiro, cantos suaves |
| Serviços & agenda | Clínica, Oficina, Agenda | Calendário em evidência, botão “Agendar” fixo |
| Mercado & construção | Balcão, Usina, Depósito | Denso, foco em busca, categoria e estoque |
| Acessibilidade | Contraste, Leitura fácil | AAA, fontes maiores, sem movimento |

**Regra de qualidade:** cada tema passa por teste automático de contraste AA (já existe `theme.test.ts`, é só estender) e por uma “prancha de prova” visual com as mesmas 6 telas.

---

## 2. Onboarding: acompanhar o tamanho do sistema

### Princípios (Shopify, Square e Toast fazem isso bem)
1. **Perguntar o negócio, não a tecnologia.** Em vez de “ative módulos”, perguntar “Você vende para levar? Tem mesas? Faz entrega? Atende com hora marcada?”.
2. **Mostrar o resultado ao vivo.** O preview do ERP e da loja (que já existe) muda a cada resposta.
3. **Explicar o porquê.** Cada recomendação mostra o motivo, por exemplo “Ligamos Comandas porque você tem mesas”.
4. **Pular é sempre permitido.** Tudo pode ser ajustado depois, e o onboarding vira o checklist da home.

### Novo fluxo proposto (mesmo número de passos, mais inteligente)

| # | Cena | Muda o quê |
|---|---|---|
| 1 | **Seu negócio:** nome + nicho com busca e ícones (“padaria”, “barbearia”…) | O nicho escolhe um *arquétipo* |
| 2 | **Como você atende:** chips (balcão, mesas, delivery, retirada, agenda, online, atacado) | Liga as capacidades reais |
| 3 | **Tamanho e rotina:** sozinho / equipe, volume aproximado, horário | Define densidade, permissões e metas iniciais |
| 4 | **Seu sistema:** mapa das **capacidades** agrupadas, já recomendadas, com o “porquê” | Substitui os 7 módulos |
| 5 | **Sua marca:** cor do logo → Brand → tema ERP + estilo da loja, com preview lado a lado | Une as cenas `APPEARANCE` + `STORE_LOOK` |
| 6 | **Sua loja:** template recomendado + seções + fluxo de pedido (carrinho / pedido / orçamento / agenda) | Já existe, só fica mais esperto |
| 7 | **Plano + revisão:** com o resumo “o que você ganhou” | Já existe |

### Modo rápido (“3 cliques”)
Nome → nicho → **“Montar pra mim”**. O arquétipo preenche tudo e mostra a revisão. Hoje o modo simples só esconde cenas, sem preencher nada.

---

## 3. Inteligência e predição (tudo no cliente, sem backend)

### Um único motor: **Arquétipo de negócio**
Juntar `recommendModules`, `recommendPreset`, `recommendTemplates`, `seedProfileFor` e `CAPABILITY_RULES` em um só `BusinessArchetype`:

```ts
archetype('padaria') → {
  capabilities: { on: [...], suggested: [...], off: [...] , why: {...} },
  brand:   { seeds: [...], type: ..., shape: 'macio' },
  store:   { template: 'cafe-padaria', flow: 'order-request', sections: [...] },
  seed:    'cafe',                // dados de exemplo
  home:    { kpis: [...], shortcuts: [...], firstTasks: [...] },
  goals:   [{ metric: 'revenue', period: 'week', hint: '...' }],
  calendar:{ peaks: ['manhã', 'sábado'], seasonal: ['Páscoa', 'Festa Junina'] },
}
```

Sobre o motor:
- **Determinístico e testável.** É uma tabela de regras com pontuação, não “IA mágica”. Cada sugestão tem um `why`.
- **Combina sinais:** nicho + forma de atender + tamanho. Exemplo: padaria + delivery + equipe → liga Produção, Entrega e Escala de equipe.

### Predições úteis depois do onboarding (com os dados locais que já temos)
- **Próximo passo:** checklist ordenado por impacto (“Cadastre 5 produtos → ative Pix → publique a loja”).
- **Capacidade latente:** “Você registrou 12 pedidos de entrega este mês. Quer ligar a Entrega?”.
- **Estoque:** já existe `stock-intelligence`; dá para ligar alertas sazonais vindos do arquétipo.
- **Metas:** a meta inicial é sugerida pelo volume que a pessoa informou no passo 3.

---

## 4. Melhorias gerais + responsividade 100%

**Responsividade (incluindo o onboarding)**
- Onboarding no celular: preview em uma **gaveta inferior** (“Ver como fica”) em vez da coluna lateral. A barra de progresso fica compacta no topo e o botão principal fica fixo embaixo, na zona do polegar.
- Tabelas do ERP: no celular viram **cards** (padrão de lista com ações por swipe/menu).
- Usar **container queries** nos blocos, para o mesmo componente funcionar em painel, gaveta e página.
- Uma matriz de teste fixa: 360, 390, 768, 1024, 1280 e 1440 px, em claro/escuro, com captura automática via navegador.

**Qualidade geral**
- Estados vazios com ação (todas as ~45 telas): hoje muitos mostram só “nada aqui”.
- Skeletons padronizados e transições de rota consistentes.
- Auditoria de acessibilidade: foco visível, alvos de 44px no toque e `prefers-reduced-motion` em tudo.
- Copy: um glossário único (ex.: “Comanda” × “Pedido” × “Venda”) por arquétipo.

---

## 5. Barra superior: o que melhorar

Hoje ela tem breadcrumb, busca, ações, notificações, apps, avatar e agora os controles de posição. Pontos fracos: muitos ícones com o mesmo peso e pouco contexto.

| Proposta | Inspiração | Ganho |
|---|---|---|
| **Barra contextual:** à esquerda o título da tela + ações da tela (ex.: “Novo pedido”), em vez de só breadcrumb | Linear, Shopify Admin | A ação principal sempre no mesmo lugar |
| **Busca = paleta de comandos** com prévia de resultados e “ações rápidas” | Raycast, Vercel | Um só ponto de entrada |
| **Indicador de estado vivo:** caixa aberto/fechado, loja online, pedidos pendentes | Toast, iFood Gestor | Informação operacional de relance |
| **Agrupar ícones raros** (tema, atalhos, posição) num menu “Exibição” | Notion | Menos ruído visual |
| **Modo foco** (atalho): esconde menu + barra para caixa e cozinha | — | Telas de operação limpas |

---

## Ordem sugerida de implementação

| Fase | Entrega | Por que nessa ordem |
|---|---|---|
| **A** | Tokens em 3 camadas + receita de tema + gerador por semente (com testes de contraste) | Base para tudo o que é visual |
| **B** | Brand única ERP+Loja + nova galeria de temas por ofício (5 coleções) | Resolve “temas feios” rápido |
| **C** | `BusinessArchetype` unificado + `why` em cada recomendação | Base do onboarding inteligente |
| **D** | Novo onboarding (7 cenas, capacidades, modo “Montar pra mim”), mobile-first | Usa A + B + C |
| **E** | Barra superior contextual + menu “Exibição” + modo foco | Refino do shell |
| **F** | Varredura de responsividade + estados vazios + checklist pós-onboarding | Acabamento |

---

## Decisões que preciso de vocês

1. **Tema próprio do lojista** (gerado da cor do logo): liberar para todos ou só para planos pagos?
2. **No ERP, a marca do lojista** aparece só no acento e no logo (recomendado, protege a legibilidade) ou pode mudar fonte e forma também?
3. **Capacidades no onboarding:** mostrar todas as 20 agrupadas (completo) ou só as ~8 mais relevantes ao nicho com “ver mais” (recomendado)?
4. **Por onde começar:** Fase A+B (visual primeiro) ou Fase C+D (onboarding primeiro)? Minha recomendação é **A+B**, porque o onboarding novo depende da Brand.
