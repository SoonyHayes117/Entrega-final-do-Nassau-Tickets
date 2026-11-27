export const schema = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('ATENDENTE','GESTOR')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS counters (
  day TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('SP','SG','SE')),
  value INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(day, type)
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK(type IN ('SP','SG','SE')),
  state TEXT NOT NULL CHECK(state IN ('EMITIDA','AGUARDANDO','CHAMADA','CHAMADA_NOVAMENTE','EM_ATENDIMENTO','ATENDIDA','NAO_COMPARECEU','DESCARTADA')),
  issued_at TEXT NOT NULL,
  guiche INTEGER,
  attendant_id INTEGER REFERENCES users(id),
  started_at TEXT,
  finished_at TEXT,
  discarded_at TEXT,
  last_call_at TEXT
);
CREATE TABLE IF NOT EXISTS calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id),
  attendant_id INTEGER NOT NULL REFERENCES users(id),
  guiche INTEGER NOT NULL,
  call_number INTEGER NOT NULL,
  called_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS state_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id),
  state TEXT NOT NULL,
  changed_at TEXT NOT NULL,
  attendant_id INTEGER REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_tickets_state_type ON tickets(state, type);
CREATE INDEX IF NOT EXISTS idx_tickets_issued_at ON tickets(issued_at);
CREATE INDEX IF NOT EXISTS idx_calls_called_at ON calls(called_at);
`;
