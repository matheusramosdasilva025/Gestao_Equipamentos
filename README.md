# Gestao_Equipamentos
Estudo mais aprofundado do que foi pedido durante aula.


Inventário interno para consultar, pesquisar, adicionar e editar equipamentos.
A aplicação usa JavaScript no navegador, Node.js no servidor e SQLite para
persistência. A demonstração usa dados fictícios.

## Executar

Requer Node.js 22.13 ou superior. Antes do primeiro arranque, define
`ADMIN_PASSWORD` com uma palavra-passe própria de pelo menos oito caracteres.
A aplicação cria a conta `admin` no perfil Direção. Usa `npm start` para
uma base vazia ou `npm run demo` para preencher uma base vazia com exemplos.
Em produção, serve a aplicação por HTTPS e define `SECURE_COOKIES=1`.
Abre http://127.0.0.1:3000. Não há dependências npm para instalar.
As variáveis `HOST`, `PORT` e `INVENTORY_DB` permitem configurar o endereço,
a porta e o caminho da base. Por omissão, a aplicação escuta localmente
e guarda a base em `data/equipamentos.db`.

## Arquitetura

A estação antiX acede à interface pelo navegador. No servidor Debian,
o Node.js serve os ficheiros públicos e a API. A API valida os formulários
e usa instruções parametrizadas para gravar no SQLite. A base e o
esquema ficam fora das rotas públicas. A administração do Debian é por SSH.
A publicação no Debian e o acesso a partir do antiX ainda precisam de
validação no ambiente de destino.

Cada registo agrupa unidades com a mesma designação, localização e
estado. A versão aceita quantidade zero e disponibiliza os estados
Operacional, Em reparação, Avariado e Abatido. Estas escolhas devem ser
validadas com a Associação, tal como o preenchimento do inventário inicial
e as regras de acesso. A aplicação destina-se a uso interno.

## Portal escolar

- Aluno consulta o inventário.
- Professor consulta, adiciona e edita equipamentos.
- Direção também cria e remove utilizadores e personaliza nome, mensagem,
  cor e fotografia. A conta principal e a conta em uso estão protegidas
  contra remoção pelo painel.

A imagem inicial representa uma escola fictícia e foi gerada para a
demonstração.

Consulta a [verificação funcional](docs/testes.md).
