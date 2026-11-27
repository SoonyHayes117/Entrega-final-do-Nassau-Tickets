# nassauTickets

Sistema de Controle de Atendimento para um Laboratório de Análises Clínicas. O projeto final possui uma API REST em Node.js/Express/SQLite e um frontend React/Vite.

## Equipe

| Nome | Matrícula | Papel |
|---|---|---|
| Davi Henrique | 24009979 | Scrum Master |
| Igor Santos | 01815246 | Documentador |
| Lucas Jose | 01815708 | Desenvolvedor |
| Pedro Vieira | 01679503 | Desenvolvedor |
| Lucas Roberto | 01835544 | Testador |

## Tecnologias e versões

- Node.js 22 ou superior;
- Backend: Express 4, SQLite via better-sqlite3 12 (binários prontos para Node 22 e 24), JWT, bcryptjs, Zod, Swagger UI;
- Frontend: React 19, Vite 6 e React Router;
- Testes: Vitest e Supertest.

SQLite foi escolhido por ser permitido no edital e facilitar a execução local. A camada de persistência está isolada e pode ser migrada para MySQL usando transações e bloqueio de linha.

## Execução do zero

Terminal 1 — backend:

```bash
cd backend
cp .env.example .env
npm install
npm test
npm run dev
```

Terminal 2 — frontend:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Abra `http://localhost:5173`. A API estará em `http://localhost:3000`; o Swagger fica em `http://localhost:3000/api/docs` e o health check em `http://localhost:3000/api/health`.

Fora do horário de expediente (7h-17h) a API recusa emitir e chamar senhas; para demonstrar fora do horário, use `IGNORE_WORKING_HOURS=true` no `backend/.env`.

O arquivo `.env` não deve ser versionado. O banco é criado automaticamente em `backend/data/nassautickets.db`, e o modelo está em `backend/src/schema.js`.

## Usuários de teste

- Atendente: `atendente` / `nassau123`;
- Gestor: `gestor` / `gestor123`.

Troque as senhas e `JWT_SECRET` antes de uma implantação real. O cliente emite senha anonimamente; somente atendentes autenticados chamam e conduzem atendimentos. Relatórios exigem o perfil gestor.

## Funcionalidades implementadas

- Emissão anônima de SP, SG e SE;
- numeração diária `YYMMDD-PPSQ`;
- alternância SP → SE/SG → SP com tratamento de filas vazias;
- expediente de 7h às 17h;
- chamada, chamada novamente, início, encerramento e não comparecimento;
- validação de transições e histórico de estados;
- concorrência protegida por transação SQLite/WAL;
- JWT, hash de senha e perfis ATENDENTE/GESTOR;
- painel das cinco últimas chamadas;
- relatórios diário e mensal com contagens, médias e auditoria;
- Swagger/OpenAPI;
- health check e respostas JSON de erro;
- frontend React integrado à API, áudio e atualização periódica;
- testes automatizados básicos.

## Pendências conhecidas e limites

- A taxa aproximada de 5% de não comparecimento é registrada pela operação de não comparecimento; não há sorteio automático para não retirar uma senha do cliente durante a demonstração.
- Para múltiplas instâncias do backend, usar MySQL com `SELECT ... FOR UPDATE SKIP LOCKED` ou um coordenador distribuído; a entrega local usa transações SQLite.
- Backup do arquivo SQLite deve ser agendado pela infraestrutura. A estratégia está descrita em `docs/architecture/decisoes.md`.

## API e arquitetura

A API está documentada em `/api/docs`. Os endpoints principais são `POST /api/auth/login`, `POST /api/tickets`, `POST /api/tickets/next`, ações em `/api/tickets/:id`, `GET /api/panel` e `GET /api/reports?period=day|month`.

O frontend não mantém mais a fila no `localStorage`: ele consulta o backend e mantém apenas o token JWT na sessão. O modelo, a estratégia de concorrência e o comportamento de falha estão em `docs/architecture/decisoes.md`; requisitos, casos de uso, MER e máquina de estados estão em `docs/`.

## Branches e entrega

O desenvolvimento deve ocorrer na branch `dev` e ser integrado na `main` por merge. Antes do envio, conferir no GitHub as branches, o repositório público, os colaboradores e criar a tag `v1.0-entrega`.

## Declaração de IA

O uso de IA como apoio à implementação e revisão está declarado em `docs/IA.md`. Todos os integrantes devem revisar e saber explicar o código na apresentação.
