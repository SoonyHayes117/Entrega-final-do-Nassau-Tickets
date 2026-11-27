# Arquitetura e decisões

O backend é uma API REST Express. O fluxo é: React → API → serviço de fila → SQLite. O banco possui tickets, chamadas, histórico de estados e usuários. O cliente é anônimo; atendente e gestor usam JWT.

## Concorrência

A chamada da próxima senha seleciona o tipo e o primeiro ticket aguardando dentro de uma transação SQLite. O banco usa WAL e a atualização do ticket e a inserção da chamada são atômicas. Assim, duas requisições não podem confirmar o mesmo ticket como chamado. Em uma implantação com múltiplas instâncias, deve-se usar MySQL com `SELECT ... FOR UPDATE SKIP LOCKED` ou um coordenador distribuído.

## Falha e recuperação

`GET /api/health` permite monitoramento. Erros da API retornam JSON padronizado; o frontend mantém o último estado recebido e informa falha de atualização. O arquivo SQLite deve ser incluído em rotina de backup antes da implantação. O backend não armazena dados pessoais do cliente.
