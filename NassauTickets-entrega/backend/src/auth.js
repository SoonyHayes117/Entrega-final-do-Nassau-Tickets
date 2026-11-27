import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import db from './db.js';
const secret = process.env.JWT_SECRET || 'dev-only-change-me';
export function login(username, password) {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) return null;
  return { token: jwt.sign({ sub: user.id, username: user.username, role: user.role }, secret, { expiresIn: '8h' }), user: { id: user.id, username: user.username, role: user.role } };
}
export function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) throw new Error();
    req.user = jwt.verify(header.slice(7), secret);
    next();
  } catch { res.status(401).json({ error: 'Não autenticado.' }); }
}
export const requireRole = (...roles) => (req, res, next) => roles.includes(req.user?.role) ? next() : res.status(403).json({ error: 'Acesso não autorizado.' });
