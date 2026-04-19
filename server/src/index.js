require('dotenv').config();
const path = require('path');
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const { nanoid } = require('nanoid');

const db = require('./db');
const { verify } = require('./auth');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const chatRoutes = require('./routes/chats');
const uploadRoutes = require('./routes/uploads');
const { chatSummary, isMember } = chatRoutes;

const PORT = parseInt(process.env.PORT || '4000', 10);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

const app = express();
app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: '2mb' }));

const uploadDir = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(__dirname, '..', 'uploads');
app.use('/uploads', express.static(uploadDir, { maxAge: '30d' }));

app.get('/health', (_req, res) => res.json({ ok: true, time: Date.now() }));

app.use('/api/auth',    authRoutes);
app.use('/api/users',   userRoutes);
app.use('/api/chats',   chatRoutes);
app.use('/api/uploads', uploadRoutes);

const clientDist = process.env.CLIENT_DIR
  ? path.resolve(process.env.CLIENT_DIR)
  : path.resolve(__dirname, '..', '..', 'client', 'dist');
const fs = require('fs');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/uploads|\/socket\.io).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CORS_ORIGIN, credentials: true },
  maxHttpBufferSize: 2 * 1024 * 1024,
});

io.use((socket, next) => {
  const token = socket.handshake.auth && socket.handshake.auth.token;
  const payload = token ? verify(token) : null;
  if (!payload) return next(new Error('unauthorized'));
  socket.userId = payload.sub;
  next();
});

function userRoom(userId) { return `user:${userId}`; }
function chatRoom(chatId) { return `chat:${chatId}`; }

io.on('connection', (socket) => {
  const userId = socket.userId;
  socket.join(userRoom(userId));

  const myChats = db.prepare('SELECT chat_id FROM chat_members WHERE user_id = ?').all(userId);
  for (const c of myChats) socket.join(chatRoom(c.chat_id));

  io.to(userRoom(userId)).emit('presence', { userId, online: true });

  socket.on('message:send', (payload, ack) => {
    try {
      const { chatId, kind, body, media } = payload || {};
      const allowedKinds = ['text','image','audio','file','video'];
      if (!chatId || !allowedKinds.includes(kind)) {
        return ack && ack({ error: 'bad_request' });
      }
      if (!isMember(chatId, userId)) return ack && ack({ error: 'forbidden' });
      if (kind === 'text' && !String(body || '').trim()) return ack && ack({ error: 'empty' });

      const id = nanoid();
      const now = Date.now();
      db.prepare(`
        INSERT INTO messages (id,chat_id,sender_id,kind,body,media_url,media_name,media_mime,created_at)
        VALUES (?,?,?,?,?,?,?,?,?)
      `).run(
        id, chatId, userId, kind,
        kind === 'text' ? String(body).trim() : (body || null),
        media?.url || null,
        media?.name || null,
        media?.mime || null,
        now
      );

      const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
      io.to(chatRoom(chatId)).emit('message:new', message);
      ack && ack({ ok: true, message });
    } catch (e) {
      ack && ack({ error: 'server_error' });
    }
  });

  socket.on('typing', ({ chatId, typing }) => {
    if (!chatId || !isMember(chatId, userId)) return;
    socket.to(chatRoom(chatId)).emit('typing', { chatId, userId, typing: !!typing });
  });

  socket.on('chat:join', ({ chatId }) => {
    if (chatId && isMember(chatId, userId)) socket.join(chatRoom(chatId));
  });

  socket.on('chat:refresh', (chatId, ack) => {
    try {
      const s = chatSummary(chatId, userId);
      ack && ack({ chat: s });
    } catch { ack && ack({ error: 'server_error' }); }
  });

  socket.on('disconnect', () => {
    io.to(userRoom(userId)).emit('presence', { userId, online: false });
  });
});

function broadcastChatToMembers(chatId) {
  const members = db.prepare('SELECT user_id FROM chat_members WHERE chat_id = ?').all(chatId);
  for (const m of members) {
    const summary = chatSummary(chatId, m.user_id);
    io.to(userRoom(m.user_id)).emit('chat:updated', summary);
    const sockets = io.sockets.adapter.rooms.get(userRoom(m.user_id));
    if (sockets) {
      for (const sid of sockets) {
        const s = io.sockets.sockets.get(sid);
        if (s) s.join(chatRoom(chatId));
      }
    }
  }
}

app.locals.io = io;
app.locals.broadcastChatToMembers = broadcastChatToMembers;

app.use((req, _res, next) => { req.app.locals.broadcastChatToMembers = broadcastChatToMembers; next(); });

function start(port = PORT, host = '0.0.0.0') {
  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const addr = server.address();
      const realPort = typeof addr === 'object' && addr ? addr.port : port;
      console.log(`[messenger-server] listening on http://${host}:${realPort}`);
      resolve({ server, io, port: realPort });
    });
  });
}

if (require.main === module) {
  start();
}

module.exports = { start, app, server, io };
