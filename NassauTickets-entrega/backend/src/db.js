import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { schema } from './schema.js';

dotenv.config();
const file = process.env.DB_FILE || './data/nassautickets.db';
// O Git não versiona pasta vazia: garante que a pasta do banco exista num clone novo.
if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
const db = new Database(file);
db.pragma('journal_mode = WAL');
db.exec(schema);
const seed = db.transaction(() => {
  const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (!count) {
    const insert = db.prepare('INSERT INTO users(username,password_hash,role) VALUES (?,?,?)');
    insert.run('atendente', bcrypt.hashSync('nassau123', 10), 'ATENDENTE');
    insert.run('gestor', bcrypt.hashSync('gestor123', 10), 'GESTOR');
  }
});
seed();
export default db;
export const transaction = (fn) => db.transaction(fn);
