const express = require('express');
const db = require('../db');
const { authMiddleware } = require('../auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ users: [] });
  const like = `%${q.toLowerCase()}%`;
  const rows = db.prepare(`
    SELECT id,name,email,phone,avatar_url FROM users
    WHERE id != ? AND (
      LOWER(name)  LIKE ? OR
      LOWER(email) LIKE ? OR
      phone        LIKE ?
    )
    ORDER BY name ASC
    LIMIT 30
  `).all(req.userId, like, like, like);
  res.json({ users: rows });
});

router.get('/contacts', (req, res) => {
  const rows = db.prepare(`
    SELECT u.id,u.name,u.email,u.phone,u.avatar_url
    FROM contacts c JOIN users u ON u.id = c.contact_id
    WHERE c.user_id = ?
    ORDER BY u.name ASC
  `).all(req.userId);
  res.json({ contacts: rows });
});

router.post('/contacts', (req, res) => {
  const { contactId } = req.body || {};
  if (!contactId) return res.status(400).json({ error: 'contactId_required' });
  if (contactId === req.userId) return res.status(400).json({ error: 'cannot_add_self' });
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(contactId);
  if (!target) return res.status(404).json({ error: 'user_not_found' });
  db.prepare(
    'INSERT OR IGNORE INTO contacts (user_id,contact_id,created_at) VALUES (?,?,?)'
  ).run(req.userId, contactId, Date.now());
  res.json({ ok: true });
});

router.delete('/contacts/:id', (req, res) => {
  db.prepare('DELETE FROM contacts WHERE user_id = ? AND contact_id = ?').run(req.userId, req.params.id);
  res.json({ ok: true });
});

module.exports = router;
