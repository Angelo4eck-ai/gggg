import React, { useEffect, useState } from 'react';
import Avatar from './Avatar';
import { api } from '../api';
import { formatTime, lastMessagePreview } from '../utils';

export default function Sidebar({
  me, token, chats, activeChatId, onPick, onLogout,
  onOpenContacts, onNewGroup, onOpenSearch, onCloseMobile,
}) {
  const [tab, setTab] = useState('chats');
  const [contacts, setContacts] = useState([]);

  useEffect(() => {
    if (tab !== 'contacts' || !token) return;
    api.contacts(token).then(r => setContacts(r.contacts)).catch(() => {});
  }, [tab, token]);

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 border-r border-white/5">
      <div className="p-3 flex items-center gap-3 border-b border-white/5">
        <Avatar name={me?.name} id={me?.id} size={40} />
        <div className="flex-1 min-w-0">
          <div className="font-medium truncate">{me?.name}</div>
          <div className="text-xs text-slate-400 truncate">{me?.email || me?.phone}</div>
        </div>
        <button
          onClick={onLogout}
          className="p-2 rounded-xl hover:bg-white/5 text-slate-400 hover:text-rose-300 transition"
          title="Выйти"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H9m4 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
          </svg>
        </button>
      </div>

      <div className="flex items-center gap-2 p-3 border-b border-white/5">
        <button
          onClick={onOpenSearch}
          className="flex-1 flex items-center gap-2 px-3 py-2 bg-slate-800/80 hover:bg-slate-800 rounded-xl text-slate-400 text-sm transition"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
          </svg>
          Найти людей…
        </button>
        <button
          onClick={onNewGroup}
          className="p-2 bg-brand-500 hover:bg-brand-400 rounded-xl text-white transition"
          title="Новая группа"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/>
          </svg>
        </button>
      </div>

      <div className="flex border-b border-white/5 text-sm">
        <TabBtn active={tab==='chats'}    onClick={() => setTab('chats')}>Чаты</TabBtn>
        <TabBtn active={tab==='contacts'} onClick={() => { setTab('contacts'); }}>Контакты</TabBtn>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {tab === 'chats' ? (
          chats.length === 0 ? (
            <EmptyHint text="Нет чатов. Найдите близких и начните общаться." />
          ) : (
            chats.map(c => (
              <ChatRow
                key={c.id}
                chat={c}
                active={c.id === activeChatId}
                onClick={() => { onPick(c); onCloseMobile && onCloseMobile(); }}
              />
            ))
          )
        ) : (
          <ContactsList
            contacts={contacts}
            onOpenChat={async (u) => {
              const r = await api.openPrivate(token, u.id);
              onPick(r.chat);
              onCloseMobile && onCloseMobile();
            }}
            onManage={onOpenContacts}
          />
        )}
      </div>
    </div>
  );
}

function TabBtn({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 py-3 transition ${active ? 'text-white border-b-2 border-brand-400' : 'text-slate-400 hover:text-slate-200'}`}
    >{children}</button>
  );
}

function EmptyHint({ text }) {
  return <div className="p-6 text-sm text-slate-400 text-center">{text}</div>;
}

function ChatRow({ chat, active, onClick }) {
  const isGroup = chat.type === 'group';
  const preview = lastMessagePreview(chat.last_message);
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-3 text-left transition ${active ? 'bg-slate-800' : 'hover:bg-slate-800/60'}`}
    >
      <div className="relative">
        <Avatar name={chat.name} id={chat.id} url={chat.avatar_url} size={44} />
        {isGroup && (
          <div className="absolute -bottom-1 -right-1 bg-brand-500 rounded-full p-1 border-2 border-slate-900">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="text-white">
              <path d="M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>
            </svg>
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <div className="font-medium truncate">{chat.name}</div>
          {chat.last_message && (
            <div className="text-[11px] text-slate-500 ml-auto shrink-0">{formatTime(chat.last_message.created_at)}</div>
          )}
        </div>
        <div className="text-sm text-slate-400 truncate">{preview || 'Нет сообщений'}</div>
      </div>
    </button>
  );
}

function ContactsList({ contacts, onOpenChat, onManage }) {
  return (
    <div>
      <button onClick={onManage} className="w-full flex items-center gap-3 p-3 text-left text-brand-300 hover:bg-slate-800/60 transition">
        <div className="w-11 h-11 rounded-full bg-brand-500/20 flex items-center justify-center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/>
          </svg>
        </div>
        <div className="font-medium">Добавить контакт</div>
      </button>
      {contacts.length === 0 ? (
        <EmptyHint text="Пока нет контактов. Добавьте родственников — они появятся здесь." />
      ) : (
        contacts.map(u => (
          <button key={u.id} onClick={() => onOpenChat(u)}
            className="w-full flex items-center gap-3 p-3 text-left hover:bg-slate-800/60 transition">
            <Avatar name={u.name} id={u.id} url={u.avatar_url} size={44} />
            <div className="min-w-0">
              <div className="font-medium truncate">{u.name}</div>
              <div className="text-xs text-slate-400 truncate">{u.email || u.phone}</div>
            </div>
          </button>
        ))
      )}
    </div>
  );
}
