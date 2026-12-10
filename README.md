# Gestao_Equipamentos
Estudo mais aprofundado do que foi pedido durante aula.


Inventário interno para consultar, pesquisar, adicionar e editar equipamentos.
A aplicação usa JavaScript no navegador, Node.js no servidor e SQLite para
persistência. A demonstração usa dados fictícios.

## Executar

Requer Node.js 22.13 ou superior. A partir da raiz, usa `npm start` para
uma base vazia ou `npm run demo` para preencher uma base vazia com exemplos.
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
e as regras de acesso. A aplicação é proposta para uso interno e esta
versão ainda não implementa contas ou perfis.

Consulta a [verificação funcional](docs/testes.md).
