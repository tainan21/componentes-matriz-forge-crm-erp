# Relatório — Sprint Gramáticas + Design Systems

Status: **100% concluído** (testes adicionais ficaram fora do escopo, a pedido).
Verificação: `pnpm verify` verde — typecheck, lint e 360/360 testes.

## 1. Implementado (sprint de gramáticas, etapas 1–7)

- **8 gramáticas** em `@matriz/themes/grammar.ts` + tokens em `@matriz/tokens/css/grammar.css` (`[data-grammar]`): Balcão, Caderno, Painel, Vitrine, Calmo, Lambe, Cupom e WhatsApp (travada, só o CRM aplica).
- **Voice packs** por gramática (salvo, criado, removido, erro, vazio, confirmação, desfazer, fechar, falha de carga), com concordância de gênero em português.
- **Contraste por gramática**: `contrastPairsFor()` é fonte única do teste puro e do verificador ao vivo (16 pares AA/AAA verificados).
- **Persistência**: gramática da empresa + override pessoal (respeitando a política de aparência), cookie `seumei_grammar` para a primeira pintura sem piscar.
- **Laboratório de Gramática** (Aparência → aba Gramática): prévia atual × candidata por tela, tinta, modo e densidade, com relatório de contraste ao vivo.
- **Fontes** declaradas sem preload: o navegador só baixa a família da gramática ativa.
- Correções de lint/typecheck, sidebar inteligente e verificação de overflow em 360 px.

## 2. Implementado nesta rodada (Design Systems)

- **Novo registro** `packages/matrizlib/themes/src/design-systems.ts`: um design system = tinta (`data-theme`) + gramática (`data-grammar`), oferecido como identidade pronta.
  - **SeuMei** (original): Balcão + gramática Balcão.
  - **Caderno** (novo): tinta Revista + gramática Caderno — editorial, serifa leve, réguas finas.
  - Helpers: `findDesignSystem`, `designSystemForTheme`, `grammarForTheme`, `isFrozenTheme`, `designSystemIntegrity`.
- **Temas antigos congelados**: continuam registrados (empresas existentes seguem pintando igual), mas não são mais oferecidos no onboarding. A cor própria da marca também saiu da escolha nova; quem já tem continua com ela.
- **Onboarding → Identidade (parte 2)**: a galeria de temas foi trocada pelo seletor de design system (cartões em grupo de rádio acessível, etiqueta Original/Novo, gramática e fonte de títulos).
- **Gramática ao vivo no onboarding**: escolher um design system pinta a gramática na hora e grava o cookie da empresa.
- **ERP adota o design system**: sem gramática explícita salva, a gramática da empresa vem do design system do tema (`grammarForTheme`). Temas congelados → Balcão (comportamento anterior preservado).
- **"Monte pra mim"**: não sugere mais tema antigo; cai no SeuMei original, respeitando escolhas já feitas.
- `setCompany` da gramática agora grava sempre o id (antes Balcão virava `null`, o que faria uma empresa Caderno voltar para Caderno ao escolher Balcão).

## 3. Modificado

| Arquivo | Mudança |
|---|---|
| `packages/matrizlib/themes/src/design-systems.ts` | Novo |
| `packages/matrizlib/themes/src/index.ts` | Exporta design systems |
| `apps/seumei/erp/src/screens/onboarding/scenes/setup-scenes.tsx` | `ThemePackPicker` → seletor de design system |
| `apps/seumei/erp/src/screens/onboarding/onboarding-experience.tsx` | Aplica gramática + cookie |
| `apps/seumei/erp/src/screens/onboarding/auto-build.ts` / `auto-build-card.tsx` | Sem temas congelados |
| `apps/seumei/erp/src/screens/suite/appearance.tsx` | Gramática derivada do design system; `setCompany` |
| `apps/seumei/erp/src/domain/archetype/archetype.test.ts` | Expectativa: SeuMei original |

Ponto de atenção: empresas que já usavam o tema **Revista** sem gramática salva passam a ver a gramática Caderno (é o mesmo design system agora).

## 4. Próximos 10 passos sugeridos

1. **Aparência do ERP**: trocar a galeria de temas (abas "Para mim" e "Empresa") pelo mesmo seletor de design system, com os temas congelados num bloco "Legado".
2. **Persistir `designSystem` no servidor** (contrato do onboarding + `updatePreferencesAction`) em vez de derivar do tema.
3. **Unificar tema e gramática** num único atributo/cookie `data-ds`, mantendo `data-theme`/`data-grammar` como saída.
4. **Migração suave**: banner para empresas em tema congelado oferecendo o design system mais próximo, com prévia e desfazer.
5. **Novos design systems** a partir das gramáticas prontas: Painel (operacional), Vitrine (moda), Calmo (serviços), Lambe e Cupom.
6. **Sugestão por arquétipo** apontando para design systems (hoje o arquétipo ainda lista temas antigos; não são mais usados no onboarding).
7. **MatrizLib**: seção Design Systems mostrando os pares tinta + gramática, com os temas antigos marcados como congelados.
8. **Loja online**: aplicar o design system também na vitrine pública (hoje usa preset próprio).
9. **Prévia do ERP no onboarding** (`ErpPreview`) refletindo a gramática escolhida nos componentes, não só nas cores.
10. **Testes** (adiados a pedido): integridade do registro (`designSystemIntegrity`), contraste por par tinta × gramática e E2E do fluxo de identidade.
