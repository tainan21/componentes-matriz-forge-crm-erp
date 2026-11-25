# Seumei — Direção de Produto e Áreas Protegidas

> Documento complementar ao `SEUMEI-DOCUMENTO-UNICO.md`. Ele explica **o que o Seumei quer ser**, **como decidir** quando houver dúvida e **o que não deve ser mexido**.

---

## 1. O que é o Seumei

Um ERP para **pequenos negócios brasileiros** (restaurante, padaria, varejo, moda, beleza, serviços, oficina) que **se monta sozinho** a partir do onboarding. Cada dono de negócio deve sentir que o sistema foi feito para o negócio dele, e não um sistema genérico cheio de telas que ele nunca vai usar.

**Promessa:** "Você conta como é seu negócio e o Seumei já chega pronto."

### Princípios de produto
1. **Menos é mais:** o que o cliente não usa não aparece. Um módulo desligado some do menu, da busca, do dashboard, do tour e das notificações.
2. **Onboarding é contrato:** o que foi escolhido no onboarding é a fonte de verdade. Depois, só Configurações > Negócio muda isso.
3. **Linguagem do balcão:** escreva "Vendas", "Caixa" e "Estoque baixo", nunca "Transações" ou "SKU threshold". O português é simples e direto.
4. **Primeira venda em minutos:** toda tela nova responde à pergunta "isso ajuda o dono a vender ou a controlar o dinheiro?".
5. **Honestidade:** o que ainda é mock ou futuro aparece como "em breve" ou "demonstrativo". Nunca finja uma integração.
6. **Celular primeiro na operação:** caixa, pedidos, cozinha e estoque precisam funcionar bem no celular e no tablet.

---

## 2. Áreas protegidas

Só altere estas áreas em **necessidade extrema**: um bug que impede a Sprint, uma quebra de build ou falha de segurança. Mesmo nesses casos, faça a **mudança mínima** e **justifique** na entrega, com arquivo, motivo e impacto.

| Área | Pode | Não pode |
|---|---|---|
| **Onboarding (v4)** | **Ler** a configuração que ele gera; adicionar um adaptador que converte essa configuração para o resolver | Mudar perguntas, etapas, ordem, textos, layout ou formato dos dados salvos |
| **Estrutura do monorepo** | — | Mudar `pnpm-workspace.yaml`, mover apps/pacotes, adicionar Turbo, trocar versões de Next, React ou Tailwind |
| **Tokens da MatrizLib** | Adicionar tokens novos e temas novos | Renomear ou remover tokens existentes |
| **API pública da MatrizLib** | Adicionar props opcionais e componentes novos | Quebrar props ou exports usados pelo app |
| **`proxy.ts`** | Adicionar a regra de módulo desativado, se for o melhor lugar | Reescrever a lógica atual |
| **Demonstração (`/demo/*`)** | Ajustar o seed para respeitar os módulos | Remover o fluxo de demo |
| **Mocks / seed** | Estender e organizar por tipo de negócio | Trocar por banco real nesta fase |
| **Design atual das telas prontas** | Ajustar para usar tokens e o tema | Fazer redesign sem pedido |
| **CRM independente** | Apenas linkar | Alterar o código dele a partir do ERP |

**Regra de ouro:** se a mudança exigir mexer numa área protegida, **pare e descreva a necessidade** na entrega, em vez de seguir em frente.

---

## 3. Como decidir quando houver dúvida

1. **Já existe?** Então evolua o que existe. Nunca crie `xxx-v2` ou `xxx-new`.
2. **É regra de negócio?** Fica no app (`src/domain`). **É visual e genérico?** Fica na MatrizLib.
3. **Depende de backend?** Faça a interface com mock e um selo "em breve" ou "demonstrativo".
4. **Afeta um tipo de negócio só?** Use uma capability, nunca um `if (businessType === ...)` espalhado pelas telas.
5. **Ficou grande?** Divida e entregue a parte que funciona de ponta a ponta.
6. **Duas soluções boas?** Escolha a mais simples e anote a outra em "decisões pendentes".

---

## 4. Modelo mental do Engine

```
Onboarding v4  ──►  adaptador  ──►  BusinessProfile
                                        │
                                        ▼
                               resolveExperience()
                                        │
        ┌──────────┬──────────┬─────────┼──────────┬───────────┬──────────┐
        ▼          ▼          ▼         ▼          ▼           ▼          ▼
     Menu      Guard rota  Dashboard  Tour     Command     Notificações  Seed mock
                                              palette
```

- **BusinessProfile:** segmento, nicho, operação (balcão, mesa, delivery, agenda) e módulos escolhidos.
- **Capabilities:** o que o negócio faz (`food.kitchen`, `food.tables`, `sales.delivery`, `service.schedule`, `service.workorder`, `stock.ingredients`, `stock.variants`).
- **Módulos:** o que aparece. Cada um declara as capabilities que exige.
- Configurações > Negócio usa **o mesmo** resolver. Não pode existir uma segunda lógica.

### Exemplos esperados
| Perfil | Aparece | Não aparece |
|---|---|---|
| Restaurante com mesa + delivery | Pedidos, Cozinha, Mesas, Delivery, Insumos, Caixa | Agenda, OS, Variantes |
| Padaria balcão | Pedidos, Produção, Insumos, Caixa, Retirada | Mesas, Agenda, OS |
| Moda / Varejo | Vendas, Estoque com variantes, Compras, Loja, Trocas | Cozinha, Insumos, Mesas |
| Beleza | Agenda, Clientes, Pacotes, Caixa | Cozinha, Produção, Insumos |
| Oficina | OS, Agenda, Estoque de peças, Clientes | Cozinha, Mesas, Cardápio |
| OTHER | Núcleo: Vendas, Clientes, Estoque, Caixa, Relatórios | Todos os módulos específicos |

---

## 5. Padrões de interface

- **Toda lista tem:** busca, filtro, estado vazio com uma ação, estado de carregamento e paginação ou scroll.
- **Todo formulário tem:** validação clara em português, botão principal à direita e confirmação antes de excluir.
- **Toda tela nova:** usa o shell `workspace`, os tokens e o tema ativo. Nada de cor fixa.
- **Acessibilidade:** foco visível, labels nos campos, contraste AA e navegação por teclado (principalmente no PDV).
- **Feedback:** toast para sucesso, mensagem inline para erro e skeleton durante o carregamento.
- **Números e datas:** formato brasileiro (`R$ 1.234,56`, `07/11/2026`).

---

## 6. Visão de médio prazo (não implementar agora)

Fica registrado para orientar as decisões, sem virar escopo:
- Integração real com o **Matriz2027**: os adaptadores de mock devem ter a mesma forma que a futura API.
- **Multiempresa e multiunidade:** um usuário em várias lojas, com estoque por unidade.
- **Fiscal:** NFC-e e NF-e, marcados como "em breve".
- **Dispositivos:** impressora térmica, balança, leitor de código e TEF.
- **IA assistente:** sugestão de compra, preço e alerta de queda de vendas.
- **App do cliente final:** catálogo, pedido e fidelidade.

Ao tomar uma decisão hoje, prefira a que **não fecha a porta** para esses itens.

---

## 7. Checklist antes de entregar qualquer sprint

- [ ] Procurei o que já existia antes de criar.
- [ ] Não mexi em área protegida (ou justifiquei).
- [ ] O módulo desligado some de **todos** os lugares.
- [ ] Funciona em tema claro, escuro e em pelo menos 2 temas.
- [ ] Funciona no celular.
- [ ] Lint, typecheck, testes e build passam.
- [ ] O que é mock está sinalizado.
- [ ] O `docs/DIAGNOSTICO.md` foi atualizado com o novo status.
