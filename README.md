# Gestao_Equipamentos
Estudo mais aprofundado do que foi pedido durante aula.


Inventário interno para consultar, pesquisar, adicionar e editar equipamentos.
A aplicação usa JavaScript no navegador, Node.js no servidor e SQLite para
persistência. A demonstração usa dados fictícios.

## Executar no Debian ou Windows

Instala o Node.js 24 LTS. Abre o terminal na raiz do projeto e executa
`npm run demo` no Debian ou `npm.cmd run demo` no PowerShell.
Depois abre <http://localhost:3000>.

A demonstração local já traz a conta **Direção**, utilizador **admin**,
palavra-passe **Atlantico-Lab!7mQ4**, e registos fictícios. Guarda os dados
em `data/equipamentos-demo.db`.

Para uma instalação própria, define `ADMIN_PASSWORD` antes do primeiro
arranque e usa `npm start` (`npm.cmd start` no PowerShell). A base padrão
dessa instalação é `data/equipamentos.db`. Para acesso pela rede, define
`HOST` com o endereço de escuta, serve a aplicação por HTTPS e define
`SECURE_COOKIES=1`. A palavra-passe fixa da demonstração só funciona
quando a aplicação escuta localmente. `PORT` e `INVENTORY_DB` permitem
configurar a porta e o caminho da base.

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
