# Verificação funcional

Testes executados na instância local com dados fictícios.

| ID | Requisito | Verificação | Resultado |
|---|---|---|---|
| T01 | RF09 | API rejeita uma designação só com espaços. | HTTP 422 |
| T02 | RF09 | API rejeita quantidade negativa, texto, fração e valor nulo. | HTTP 422 |
| T03 | RF01, RNF02 | Criar e voltar a consultar um registo em Sala d'Ouro. | Localização preservada |
| T04 | RF06, RF07 | Alterar o projetor para Avariado e voltar a consultar a lista pela API. | Estado atualizado |
| T05 | RF05 | Confirmar que os dados da API contêm dois registos cujo nome inclui cadeira. | Dois registos. Pesquisa na interface por testar no navegador. |

A raiz web respondeu a pedidos HTTP e o caminho do ficheiro SQLite devolveu
HTTP 404. São verificações locais por HTTP. A aceitação pela Teresa no
navegador antiX continua pendente.

## Portal escolar

Verificações locais pela API: login nos três perfis, rejeição de perfil
incorreto, consulta com sessão, edição de inventário pelo Professor, bloqueio
de escrita pelo Aluno, restrição do painel à Direção, criação e remoção de
contas, revogação da sessão de contas removidas, proteção da conta principal,
atualização da identidade visual e encerramento de sessão.
