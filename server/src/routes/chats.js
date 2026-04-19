const express = require('express');
const { nanoid } = require('nanoid');
const db = require('../db');
const { authMiddleware } = require('../auth');

const router = express.Router();
router.use(authMiddleware);

function getChatMembers(chatId) {
  return db.prepare(`
    SELECT u.id,u.name,u.email,u.phone,u.avatar_url, m.role
    FROM chat_members m JOIN users u ON u.id = m.user_id
    WHERE m.chat_id = ?
    ORDER BY u.name ASC
  `).all(chatId);
}

function chatSummary(chatId, userId) {
  const chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(chatId);
  if (!chat) return null;
  const members = getChatMembers(chatId);
  const last = db.prepare(
    'SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at DESC LIMIT 1'
  ).get(chatId);
  let displayName = chat.name;
  let avatar = chat.avatar_url;
  if (chat.type === 'private') {
    const other = members.find(m => m.id !== userId) || members[0];
    displayName = other ? other.name : 'Диалог';
    avatar = other ? other.avatar_url : null;
  }
  return {
    id: chat.id,
    type: chat.type,
    name: displayName,
    avatar_url: avatar,
    owner_id: chat.owner_id,
    created_at: chat.created_at,
    members,
    last_message: last || null,
  };
}

function isMember(chatId, userId) {
  return !!db.prepare('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?').get(chatId, userId);
}

router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT c.id FROM chats c
    JOIN chat_members m ON m.chat_id = c.id
    WHERE m.user_id = ?
    ORDER BY c.created_at DESC
  `).all(req.userId);
  const chats = rows.map(r => chatSummary(r.id, req.userId)).filter(Boolean);
  chats.sort((a, b) => (b.last_message?.created_at || b.created_at) - (a.last_message?.created_at || a.created_at));
  res.json({ chats });
});

function notifyChat(req, chatId) {
  const fn = req.app && req.app.locals && req.app.locals.broadcastChatToMembers;
  if (typeof fn === 'function') fn(chatId);
}

router.post('/private', (req, res) => {
  const { userId: other } = req.body || {};
  if (!other) return res.status(400).json({ error: 'userId_required' });
  if (other === req.userId) return res.status(400).json({ error: 'cannot_self_chat' });
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(other);
  if (!target) return res.status(404).json({ error: 'user_not_found' });

  const existing = db.prepare(`
    SELECT c.id FROM chats c
    JOIN chat_members m1 ON m1.chat_id = c.id AND m1.user_id = ?
    JOIN chat_members m2 ON m2.chat_id = c.id AND m2.user_id = ?
    WHERE c.type = 'private'
    LIMIT 1
  `).get(req.userId, other);

  let chatId;
  if (existing) {
    chatId = existing.id;
  } else {
    chatId = nanoid();
    const now = Date.now();
    db.prepare('INSERT INTO chats (id,type,owner_id,created_at) VALUES (?,?,?,?)').run(chatId, 'private', req.userId, now);
    const ins = db.prepare('INSERT INTO chat_members (chat_id,user_id,role,joined_at) VALUES (?,?,?,?)');
    ins.run(chatId, req.userId, 'member', now);
    ins.run(chatId, other,      'member', now);
  }
  notifyChat(req, chatId);
  res.json({ chat: chatSummary(chatId, req.userId) });
});

router.post('/group', (req, res) => {
  const { name, memberIds } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'name_required' });
  const members = Array.isArray(memberIds) ? [...new Set(memberIds)] : [];
  const chatId = nanoid();
  const now = Date.now();
  db.prepare('INSERT INTO chats (id,type,name,owner_id,created_at) VALUES (?,?,?,?,?)').run(chatId, 'group', String(name).trim(), req.userId, now);
  const ins = db.prepare('INSERT OR IGNORE INTO chat_members (chat_id,user_id,role,joined_at) VALUES (?,?,?,?)');
  ins.run(chatId, req.userId, 'owner', now);
  for (const uid of members) {
    if (uid && uid !== req.userId) {
      const u = db.prepare('SELECT id FROM users WHERE id = ?').get(uid);
      if (u) ins.run(chatId, uid, 'member', now);
    }
  }
  notifyChat(req, chatId);
  res.json({ chat: chatSummary(chatId, req.userId) });
});

router.post('/:id/members', (req, res) => {
  const chatId = req.params.id;
  const { userId } = req.body || {};
  const chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(chatId);
  if (!chat || chat.type !== 'group') return res.status(404).json({ error: 'group_not_found' });
  if (!isMember(chatId, req.userId)) return res.status(403).json({ error: 'forbidden' });
  const u = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!u) return res.status(404).json({ error: 'user_not_found' });
  db.prepare('INSERT OR IGNORE INTO chat_members (chat_id,user_id,role,joined_at) VALUES (?,?,?,?)').run(chatId, userId, 'member', Date.now());
  notifyChat(req, chatId);
  res.json({ chat: chatSummary(chatId, req.userId) });
});

router.delete('/:id/members/:userId', (req, res) => {
  const chatId = req.params.id;
  const chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(chatId);
  if (!chat || chat.type !== 'group') return res.status(404).json({ error: 'group_not_found' });
  const isOwner = chat.owner_id === req.userId;
  const isSelf  = req.params.userId === req.userId;
  if (!isOwner && !isSelf) return res.status(403).json({ error: 'forbidden' });
  db.prepare('DELETE FROM chat_members WHERE chat_id = ? AND user_id = ?').run(chatId, req.params.userId);
  notifyChat(req, chatId);
  res.json({ ok: true });
});

router.get('/:id/messages', (req, res) => {
  const chatId = req.params.id;
  if (!isMember(chatId, req.userId)) return res.status(403).json({ error: 'forbidden' });
  const before = parseInt(req.query.before || '0', 10);
  const limit  = Math.min(parseInt(req.query.limit || '50', 10), 200);
  const rows = before
    ? db.prepare('SELECT * FROM messages WHERE chat_id = ? AND created_at < ? ORDER BY created_at DESC LIMIT ?').all(chatId, before, limit)
    : db.prepare('SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at DESC LIMIT ?').all(chatId, limit);
  res.json({ messages: rows.reverse() });
});

module.exports = router;
module.exports.chatSummary = chatSummary;
module.exports.isMember = isMember;
