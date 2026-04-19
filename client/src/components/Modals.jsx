import React, { useEffect, useState } from 'react';
import Avatar from './Avatar';
import { api } from '../api';

export function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full sm:max-w-md bg-slate-900 text-slate-100 border border-white/10 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/5 text-slate-400">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M6 18L18 6"/></svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin -mx-1 px-1">{children}</div>
        {footer && <div className="mt-4">{footer}</div>}
      </div>
    </div>
  );
}

export function SearchPeopleModal({ open, onClose, token, onOpenChat, mode = 'chat', onPick }) {
  const [q, setQ]     = useState('');
  const [res, setRes] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) { setQ(''); setRes([]); return; }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const q2 = q.trim();
    if (!q2) { setRes([]); return; }
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const r = await api.searchUsers(token, q2);
        setRes(r.users);
      } catch {} finally { setBusy(false); }
    }, 200);
    return () => clearTimeout(t);
  }, [q, token, open]);

  return (
    <Modal open={open} onClose={onClose} title={mode === 'chat' ? 'Найти людей' : 'Добавить контакт'}>
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Имя, email или телефон"
        className="w-full mb-3 px-4 py-3 rounded-2xl bg-slate-800 border border-white/5 focus:border-brand-400 outline-none"
      />
      <div className="space-y-1">
        {busy && <div className="text-sm text-slate-400 p-2">Поиск…</div>}
        {!busy && q && res.length === 0 && <div className="text-sm text-slate-400 p-2">Никого не найдено</div>}
        {res.map(u => (
          <div key={u.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/5">
            <Avatar name={u.name} id={u.id} url={u.avatar_url} size={40} />
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{u.name}</div>
              <div className="text-xs text-slate-400 truncate">{u.email || u.phone}</div>
            </div>
            {mode === 'chat' ? (
              <button
                className="px-3 py-1.5 bg-brand-500 hover:bg-brand-400 rounded-xl text-sm"
                onClick={async () => {
                  const r = await api.openPrivate(token, u.id);
                  onOpenChat && onOpenChat(r.chat);
                  onClose();
                }}
              >Написать</button>
            ) : (
              <button
                className="px-3 py-1.5 bg-brand-500 hover:bg-brand-400 rounded-xl text-sm"
                onClick={async () => {
                  await api.addContact(token, u.id);
                  onPick && onPick(u);
                  onClose();
                }}
              >Добавить</button>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function NewGroupModal({ open, onClose, token, onCreated }) {
  const [name, setName]     = useState('');
  const [q, setQ]           = useState('');
  const [found, setFound]   = useState([]);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy]     = useState(false);

  useEffect(() => {
    if (!open) { setName(''); setQ(''); setFound([]); setPicked([]); return; }
    api.contacts(token).then(r => setFound(r.contacts)).catch(() => {});
  }, [open, token]);

  useEffect(() => {
    if (!open) return;
    const q2 = q.trim();
    if (!q2) {
      api.contacts(token).then(r => setFound(r.contacts)).catch(() => {});
      return;
    }
    const t = setTimeout(async () => {
      try { const r = await api.searchUsers(token, q2); setFound(r.users); } catch {}
    }, 200);
    return () => clearTimeout(t);
  }, [q, token, open]);

  function toggle(u) {
    setPicked(p => p.find(x => x.id === u.id) ? p.filter(x => x.id !== u.id) : [...p, u]);
  }

  async function create() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const r = await api.createGroup(token, name.trim(), picked.map(p => p.id));
      onCreated(r.chat);
      onClose();
    } finally { setBusy(false); }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Новая группа"
      footer={
        <button
          disabled={!name.trim() || busy}
          onClick={create}
          className="w-full py-3 bg-brand-500 hover:bg-brand-400 disabled:opacity-50 rounded-2xl font-medium"
        >
          {busy ? 'Создание…' : `Создать${picked.length ? ` с ${picked.length} участник.` : ''}`}
        </button>
      }
    >
      <input
        value={name}
        onChange={e => setName(e.target.value)}
        placeholder="Название группы (напр. «Семья»)"
        className="w-full mb-3 px-4 py-3 rounded-2xl bg-slate-800 border border-white/5 focus:border-brand-400 outline-none"
      />
      <input
        value={q}
        onChange={e => setQ(e.target.value)}
        placeholder="Поиск участников"
        className="w-full mb-3 px-4 py-3 rounded-2xl bg-slate-800 border border-white/5 focus:border-brand-400 outline-none"
      />
      {picked.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {picked.map(u => (
            <span key={u.id} className="flex items-center gap-1 pl-1 pr-2 py-1 bg-brand-500/20 text-brand-200 rounded-full text-sm">
              <Avatar name={u.name} id={u.id} size={22} />
              {u.name}
              <button onClick={() => toggle(u)} className="text-brand-200/70 hover:text-white ml-1">×</button>
            </span>
          ))}
        </div>
      )}
      <div className="space-y-1">
        {found.map(u => {
          const on = !!picked.find(x => x.id === u.id);
          return (
            <button key={u.id} onClick={() => toggle(u)}
              className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition ${on ? 'bg-brand-500/15' : 'hover:bg-white/5'}`}>
              <Avatar name={u.name} id={u.id} url={u.avatar_url} size={40} />
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{u.name}</div>
                <div className="text-xs text-slate-400 truncate">{u.email || u.phone}</div>
              </div>
              <div className={`w-5 h-5 rounded-full border ${on ? 'bg-brand-500 border-brand-500' : 'border-white/20'} flex items-center justify-center`}>
                {on && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="text-white"><path d="M5 12l5 5L20 7"/></svg>}
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

export function ChatInfoModal({ open, onClose, chat, me, token, onChanged }) {
  const [showAdd, setShowAdd] = useState(false);
  if (!chat) return null;
  const isGroup = chat.type === 'group';
  const isOwner = chat.owner_id === me?.id;

  async function remove(uid) {
    await api.removeMember(token, chat.id, uid);
    onChanged && onChanged();
  }

  return (
    <>
      <Modal open={open && !showAdd} onClose={onClose} title={isGroup ? 'О группе' : 'О собеседнике'}>
        <div className="flex flex-col items-center text-center mb-4">
          <Avatar name={chat.name} id={chat.id} url={chat.avatar_url} size={88} />
          <div className="mt-3 text-lg font-semibold">{chat.name}</div>
          <div className="text-xs text-slate-400">
            {isGroup ? `${chat.members.length} участников` : (chat.members.find(m => m.id !== me?.id)?.email || chat.members.find(m => m.id !== me?.id)?.phone || '')}
          </div>
        </div>

        {isGroup && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium text-slate-300">Участники</div>
              <button onClick={() => setShowAdd(true)} className="text-sm text-brand-300 hover:text-brand-200">+ Добавить</button>
            </div>
            <div className="space-y-1">
              {chat.members.map(u => (
                <div key={u.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/5">
                  <Avatar name={u.name} id={u.id} url={u.avatar_url} size={36} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{u.name}{u.id === chat.owner_id && <span className="text-xs text-brand-300 ml-1">(владелец)</span>}</div>
                    <div className="text-xs text-slate-400 truncate">{u.email || u.phone}</div>
                  </div>
                  {isOwner && u.id !== me?.id && (
                    <button onClick={() => remove(u.id)} className="text-xs text-rose-300 hover:text-rose-200">Удалить</button>
                  )}
                </div>
              ))}
            </div>
            {!isOwner && (
              <button
                onClick={() => { remove(me.id); onClose(); }}
                className="w-full mt-4 py-3 rounded-2xl bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
              >Покинуть группу</button>
            )}
          </div>
        )}
      </Modal>

      <SearchPeopleModal
        open={open && showAdd}
        onClose={() => setShowAdd(false)}
        token={token}
        mode="add"
        onPick={async (u) => {
          try { await api.addMember(token, chat.id, u.id); } catch {}
          onChanged && onChanged();
        }}
      />
    </>
  );
}

export function ContactsManagerModal({ open, onClose, token, onChanged }) {
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState(false);

  useEffect(() => {
    if (!open) return;
    refresh();
  }, [open]);

  async function refresh() {
    try { const r = await api.contacts(token); setContacts(r.contacts); } catch {}
  }

  async function del(id) {
    await api.delContact(token, id);
    refresh();
    onChanged && onChanged();
  }

  return (
    <>
      <Modal open={open && !search} onClose={onClose} title="Мои контакты"
        footer={
          <button onClick={() => setSearch(true)} className="w-full py-3 bg-brand-500 hover:bg-brand-400 rounded-2xl">+ Добавить контакт</button>
        }
      >
        {contacts.length === 0
          ? <div className="text-center text-sm text-slate-400 py-8">Список пуст</div>
          : contacts.map(u => (
              <div key={u.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/5">
                <Avatar name={u.name} id={u.id} url={u.avatar_url} size={40} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{u.name}</div>
                  <div className="text-xs text-slate-400 truncate">{u.email || u.phone}</div>
                </div>
                <button onClick={() => del(u.id)} className="text-xs text-rose-300 hover:text-rose-200">Удалить</button>
              </div>
            ))
        }
      </Modal>
      <SearchPeopleModal
        open={open && search}
        onClose={() => setSearch(false)}
        token={token}
        mode="add"
        onPick={() => { refresh(); onChanged && onChanged(); }}
      />
    </>
  );
}
