# SeuMei: o que somos

## Intenção
O SeuMei existe para que um pequeno negócio tenha um sistema feito sob medida sem precisar contratar alguém para montá-lo. A pessoa conta como trabalha, e o sistema se monta em volta disso: só os módulos que fazem sentido, com os nomes do dia a dia dela e já com uma primeira tarefa real para fazer.

## Que tipo de sistema somos
- **Um sistema híbrido e montável.** Não somos um ERP fixo com tudo ligado. Somos uma base (o ERP) mais módulos, apps e integrações que entram e saem conforme a empresa muda.
- **Um ecossistema de apps com um único dono de cada dado.** O ERP, o CRM e a MatrizLib são apps diferentes que conversam entre si e não duplicam informação.
- **Um produto de operação, não de configuração.** O primeiro minuto é para vender, atender ou cadastrar. Ajustar o sistema vem depois.

## Leis
1. **Cada dado tem um dono.** O ERP é dono de clientes, produtos, pedidos e financeiro. O CRM é dono do funil, das tarefas e das interações. Quem não é dono só lê e mostra "atualizado em".
2. **Nada é cadastrado duas vezes.** Os apps leem o cadastro mestre por uma porta (port/adapter) e nunca o copiam.
3. **Tudo pode ser adicionado depois.** Módulo, app ou integração: escolher hoje nunca prende. Remover esconde, mas não apaga.
4. **O sistema mostra só o que foi montado.** Menu, tour, tarefas e avisos saem da composição real da empresa. Duas empresas montadas de jeitos diferentes veem sistemas diferentes.
5. **Eventos entre apps são idempotentes.** Cada fato (por exemplo, "oportunidade ganha") é entregue uma única vez, com chave e versão, e nunca é reprocessado.
6. **Consentimento nunca é presumido.** Sem registro, a resposta é "não perguntado", não "sim".
7. **O que é simulado diz que é simulado.** Dados de demonstração levam o selo "Demonstrativo" ou "Simulação".
8. **Calma no primeiro dia.** Uma empresa que acabou de chegar não vê dados de exemplo como se fossem trabalho atrasado.
9. **Uma pergunta por vez.** Um convite, um próximo passo e uma ação principal por tela.
10. **Contratos tipados nas bordas.** Toda entrada é validada (zod) antes de virar estado, e o erro volta campo a campo, em português simples.

## Verdades
- Quem usa o SeuMei não é especialista em sistemas. É especialista no próprio negócio.
- A interface deve ser explicável a um balconista em uma frase.
- O mock de hoje tem o formato da API de amanhã. Trocar o repositório não muda as telas.
- Um número que aparece em dois lugares precisa ser o mesmo nos dois.
- Encerrar o Início é uma conquista, não um abandono: o Dashboard assume.
