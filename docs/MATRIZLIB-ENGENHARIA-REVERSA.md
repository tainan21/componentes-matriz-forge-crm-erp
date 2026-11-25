# MatrizLib — engenharia reversa de sistemas existentes

Como trazer componentes, telas, temas e tokens de um sistema já existente (ex.: o app de academia isolado) para a MatrizLib sem levar regra de negócio para a lib.

## Ferramenta: `@matriz/intake`

```bash
pnpm matriz:scan ../academia --product academia --out docs/intake/academia.json
```

- Só lê o projeto escaneado, nunca escreve nele.
- Gera um **manifesto rascunho** (`ImportManifestSchema`, em `packages/matrizlib/intake/src/contract.ts`):
  - `tokens`: cada variável CSS → token da MatrizLib (`mapped` se o nome for igual, `review` se o papel for parecido, `new` se não houver equivalente).
  - `components`: cada componente exportado → camada (`primitives`, `blocks`, `shells`, `ui`, `product-ui`, `app`) + decisão (`reuse`, `adapt`, `promote`, `keep-local`, `drop`) + termos de negócio encontrados + bibliotecas de UI usadas.
  - `themes`: cores fixas mais usadas, como semente de `ThemeRecipe`.
- O schema **recusa** promover para camadas genéricas um componente com termos de negócio (aluno, treino, plano…). Ele precisa ir para `product-ui/<produto>` ou ter a regra extraída antes.

## Processo (um PR por camada)

1. **Scan** → rascunho em `docs/intake/<produto>.json`.
2. **Revisão humana** do manifesto (é o registro versionado de "o que veio de onde e por quê").
3. **Tokens**: mapear para os tokens semânticos; os novos entram em `tokens/css` com par claro/escuro e contraste validado.
4. **Temas**: as cores da marca viram `ThemeRecipe` em `@matriz/themes` (contraste garantido pelo gerador).
5. **Primitives/blocks**: `reuse` troca o import; `adapt` cria um adaptador fino e mantém a API Matriz; `promote` entra na lib sem vocabulário de domínio (props + slots), com teste e página no catálogo `apps/matrizlib`.
6. **product-ui/<produto>**: vocabulário e composições específicas (ex.: `AlunoCard` = `Panel` + campos de aluno).
7. **Telas** (`app`): continuam no app de origem, agora montadas com as peças Matriz.

Critério de pronto de cada etapa: lint, typecheck, testes, build e verificação claro/escuro em 375/768/1280.
