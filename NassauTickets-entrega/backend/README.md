# Backend nassauTickets

API REST em Node.js 22, Express e SQLite. O SQLite foi escolhido por ser permitido no edital e permitir execução local sem servidor externo; a camada de serviço mantém as regras separadas das rotas e as operações críticas usam transações SQLite em modo WAL.

## Execução

```bash
cp .env.example .env
npm install
npm run dev
```

No PowerShell (Windows) os mesmos comandos funcionam; para copiar o `.env` use `copy .env.example .env`. A pasta `data/` do banco é criada automaticamente.

**Fora do expediente (7h-17h):** a API recusa emitir e chamar senhas, conforme a regra de negócio. Para demonstrações e testes fora do horário, coloque `IGNORE_WORKING_HOURS=true` no `.env` e reinicie.

A API sobe em `http://localhost:3000`. Documentação: `http://localhost:3000/api/docs`.

Usuários seed: `atendente / nassau123` (ATENDENTE) e `gestor / gestor123` (GESTOR). Em ambiente real, substitua as senhas e o `JWT_SECRET`.

## Endpoints principais

- `POST /api/auth/login`
- `POST /api/tickets` (anônimo; `{ "type": "SP" }`)
- `POST /api/tickets/next` (Bearer; `{ "guiche": 1 }`)
- `POST /api/tickets/:id/repeat`, `/start`, `/finish`, `/no-show` (Bearer)
- `GET /api/panel`, `GET /api/state`
- `GET /api/reports?period=day|month` (GESTOR)
- `GET /api/health`

As transições inválidas são rejeitadas e cada estado/chamada é registrado em `state_history` e `calls`. A seleção da próxima senha e a atualização do ticket ocorrem dentro da mesma transação, evitando duplicidade entre chamadas concorrentes no processo/banco.

## Testes

```bash
npm test
```

## Problemas comuns

- **`npm install` falha em `better-sqlite3` pedindo Python/Visual Studio:** a versão instalada não tem binário pronto para o seu Node. O projeto usa `better-sqlite3@^12` (binários para Node 22 e 24 no Windows); apague `node_modules` e rode `npm install` de novo. Evite rodar o projeto dentro de `Downloads`/OneDrive, onde o Windows costuma bloquear a instalação (erro `EPERM`).
- **`Cannot find package 'dotenv'` ou `vitest não é reconhecido`:** o `npm install` não terminou. Resolva o erro de instalação primeiro.
