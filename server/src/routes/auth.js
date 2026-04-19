const express = require('express');
const bcrypt = require('bcryptjs');
const { nanoid } = require('nanoid');
const db = require('../db');
const { sign } = require('../auth');

const router = express.Router();

const MAX_USERS = parseInt(process.env.MAX_USERS || '20', 10);

function normalizePhone(p) {
  if (!p) return null;
  const digits = String(p).replace(/\D+/g, '');
  return digits ? '+' + digits : null;
}

function normalizeEmail(e) {
  return e ? String(e).trim().toLowerCase() : null;
}

router.post('/register', (req, res) => {
  const { name, email, phone, password } = req.body || {};
  if (!name || !password) return res.status(400).json({ error: 'name_and_password_required' });
  if (!email && !phone)   return res.status(400).json({ error: 'email_or_phone_required' });
  if (String(password).length < 6) return res.status(400).json({ error: 'password_too_short' });

  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count >= MAX_USERS) return res.status(403).json({ error: 'user_limit_reached', limit: MAX_USERS });

  const nEmail = normalizeEmail(email);
  const nPhone = normalizePhone(phone);

  const exists = db.prepare(
    'SELECT id FROM users WHERE (email IS NOT NULL AND email = ?) OR (phone IS NOT NULL AND phone = ?)'
  ).get(nEmail, nPhone);
  if (exists) return res.status(409).json({ error: 'user_already_exists' });

  const id   = nanoid();
  const hash = bcrypt.hashSync(String(password), 10);
  const now  = Date.now();

  db.prepare(
    'INSERT INTO users (id,name,email,phone,password,created_at) VALUES (?,?,?,?,?,?)'
  ).run(id, String(name).trim(), nEmail, nPhone, hash, now);

  const user = { id, name: String(name).trim(), email: nEmail, phone: nPhone };
  const token = sign(user);
  res.json({ token, user });
});

router.post('/login', (req, res) => {
  const { login, password } = req.body || {};
  if (!login || !password) return res.status(400).json({ error: 'login_and_password_required' });

  const isEmail = String(login).includes('@');
  const key = isEmail ? normalizeEmail(login) : normalizePhone(login);
  const row = db.prepare(
    isEmail ? 'SELECT * FROM users WHERE email = ?' : 'SELECT * FROM users WHERE phone = ?'
  ).get(key);

  if (!row) return res.status(401).json({ error: 'invalid_credentials' });
  if (!bcrypt.compareSync(String(password), row.password)) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }

  const user = { id: row.id, name: row.name, email: row.email, phone: row.phone, avatar_url: row.avatar_url };
  const token = sign(user);
  res.json({ token, user });
});

router.get('/me', (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const { verify } = require('../auth');
  const payload = token ? verify(token) : null;
  if (!payload) return res.status(401).json({ error: 'unauthorized' });
  const row = db.prepare('SELECT id,name,email,phone,avatar_url FROM users WHERE id = ?').get(payload.sub);
  if (!row) return res.status(401).json({ error: 'unauthorized' });
  res.json({ user: row });
});

module.exports = router;
