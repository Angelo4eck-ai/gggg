import React, { useEffect, useMemo, useRef, useState } from 'react';
import Avatar from './Avatar';
import Composer from './Composer';
import { api } from '../api';
import { formatTime, formatDay } from '../utils';

export default function ChatView({ me, token, socket, chat, onBack, onOpenInfo }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading]   = useState(false);
  const [typingUsers, setTypingUsers] = useState({});
  const listRef = useRef(null);
  const stickBottom = useRef(true);

  useEffect(() => {
    if (!chat) return;
    setLoading(true);
    api.messages(token, chat.id)
      .then(r => setMessages(r.messages))
      .finally(() => { setLoading(false); stickBottom.current = true; });
    setTypingUsers({});
  }, [chat?.id, token]);

  useEffect(() => {
    if (!socket) return;
    function onNew(m) {
      if (!chat || m.chat_id !== chat.id) return;
      setMessages(prev => {
        if (prev.find(x => x.id === m.id)) return prev;
        return [...prev, m];
      });
    }
    function onTyping({ chatId, userId, typing }) {
      if (!chat || chatId !== chat.id) return;
      setTypingUsers(prev => {
        const next = { ...prev };
        if (typing) next[userId] = Date.now();
        else delete next[userId];
        return next;
      });
    }
    socket.on('message:new', onNew);
    socket.on('typing', onTyping);
    return () => { socket.off('message:new', onNew); socket.off('typing', onTyping); };
  }, [socket, chat?.id]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (stickBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages, typingUsers]);

  function handleScroll() {
    const el = listRef.current; if (!el) return;
    const near = el.scrollHeight - (el.scrollTop + el.clientHeight) < 80;
    stickBottom.current = near;
  }

  const grouped = useMemo(() => {
    const out = [];
    let lastDay = null;
    for (const m of messages) {
      const day = new Date(m.created_at); day.setHours(0,0,0,0);
      const key = day.getTime();
      if (key !== lastDay) {
        out.push({ type: 'day', id: 'd_' + key, ts: m.created_at });
        lastDay = key;
      }
      out.push({ type: 'msg', id: m.id, msg: m });
    }
    return out;
  }, [messages]);

  const typingNames = Object.keys(typingUsers)
    .filter(uid => uid !== me.id)
    .map(uid => chat?.members.find(m => m.id === uid)?.name)
    .filter(Boolean);

  if (!chat) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-950 text-slate-400 p-6 text-center">
        <div>
          <div className="text-5xl mb-3">💬</div>
          <div className="text-lg font-medium text-slate-200 mb-1">Выберите чат</div>
          <div className="text-sm">или начните новый — найдите близких или создайте группу</div>
        </div>
      </div>
    );
  }

  const subtitle = chat.type === 'group'
    ? `${chat.members.length} участников`
    : (chat.members.find(m => m.id !== me.id)?.email || chat.members.find(m => m.id !== me.id)?.phone || '');

  return (
    <div className="flex-1 flex flex-col bg-slate-950 min-w-0">
      <div className="flex items-center gap-3 px-3 py-2.5 border-b border-white/5 bg-slate-900/60 backdrop-blur">
        <button onClick={onBack} className="md:hidden p-2 rounded-xl hover:bg-white/5 text-slate-300" title="Назад">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <button onClick={onOpenInfo} className="flex items-center gap-3 min-w-0 text-left hover:opacity-90 transition">
          <Avatar name={chat.name} id={chat.id} url={chat.avatar_url} size={40} />
          <div className="min-w-0">
            <div className="font-medium truncate text-slate-100">{chat.name}</div>
            <div className="text-xs text-slate-400 truncate">
              {typingNames.length > 0 ? `печатает: ${typingNames.join(', ')}…` : subtitle}
            </div>
          </div>
        </button>
      </div>

      <div
        ref={listRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto scrollbar-thin px-3 sm:px-5 py-4 space-y-1 bg-gradient-to-b from-slate-950 to-slate-900/50"
      >
        {loading && <div className="text-center text-xs text-slate-500 py-4">Загрузка…</div>}
        {!loading && messages.length === 0 && (
          <div className="text-center text-sm text-slate-500 py-10">Сообщений пока нет. Будьте первым!</div>
        )}
        {grouped.map(item =>
          item.type === 'day'
            ? (
              <div key={item.id} className="flex justify-center my-3">
                <span className="text-[11px] px-2.5 py-1 rounded-full bg-slate-800/80 text-slate-400">{formatDay(item.ts)}</span>
              </div>
            )
            : (
              <MessageBubble
                key={item.id}
                chat={chat}
                message={item.msg}
                me={me}
              />
            )
        )}
      </div>

      <Composer
        token={token}
        chatId={chat.id}
        socket={socket}
        onTyping={(t) => socket && socket.emit('typing', { chatId: chat.id, typing: t })}
      />
    </div>
  );
}

function MessageBubble({ chat, message, me }) {
  const mine = message.sender_id === me.id;
  const sender = chat.members.find(m => m.id === message.sender_id);
  const showSender = chat.type === 'group' && !mine;

  return (
    <div className={`flex gap-2 bubble-enter ${mine ? 'justify-end' : 'justify-start'}`}>
      {!mine && (
        <div className="self-end">
          <Avatar name={sender?.name || '?'} id={message.sender_id} url={sender?.avatar_url} size={28} />
        </div>
      )}
      <div className={`max-w-[78%] sm:max-w-[68%] rounded-2xl shadow-sm ${mine ? 'bg-brand-500 text-white rounded-br-sm' : 'bg-slate-800 text-slate-100 rounded-bl-sm'}`}>
        {showSender && (
          <div className="px-3 pt-2 text-xs font-medium text-brand-200">{sender?.name || 'Кто-то'}</div>
        )}
        <Content m={message} mine={mine} />
        <div className={`px-3 pb-1.5 text-[10px] ${mine ? 'text-white/70' : 'text-slate-400'} text-right`}>
          {formatTime(message.created_at)}
        </div>
      </div>
    </div>
  );
}

function Content({ m, mine }) {
  if (m.kind === 'text') {
    return <div className="px-3 py-2 whitespace-pre-wrap break-words">{m.body}</div>;
  }
  if (m.kind === 'image') {
    return (
      <a href={m.media_url} target="_blank" rel="noreferrer" className="block">
        <img src={m.media_url} alt={m.media_name || ''} className="rounded-2xl max-h-72 w-auto" />
      </a>
    );
  }
  if (m.kind === 'video') {
    return (
      <video src={m.media_url} controls className="rounded-2xl max-h-72 w-full" />
    );
  }
  if (m.kind === 'audio') {
    return (
      <div className="px-2 py-2 min-w-[220px]">
        <audio src={m.media_url} controls className="w-full" />
      </div>
    );
  }
  return (
    <a href={m.media_url} target="_blank" rel="noreferrer" download={m.media_name}
       className={`flex items-center gap-3 px-3 py-2 ${mine ? 'text-white' : 'text-slate-100'}`}>
      <div className={`p-2 rounded-xl ${mine ? 'bg-white/15' : 'bg-slate-700'}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 12.79V17a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h8l8 8z"/>
          <path d="M13 5v4a2 2 0 002 2h4"/>
        </svg>
      </div>
      <div className="min-w-0">
        <div className="truncate font-medium">{m.media_name || 'Файл'}</div>
        <div className={`text-xs ${mine ? 'text-white/70' : 'text-slate-400'}`}>{m.media_mime || 'файл'}</div>
      </div>
    </a>
  );
}
