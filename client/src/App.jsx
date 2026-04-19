import React, { useEffect, useRef, useState } from 'react';
import Auth from './components/Auth';
import Sidebar from './components/Sidebar';
import ChatView from './components/ChatView';
import { SearchPeopleModal, NewGroupModal, ChatInfoModal, ContactsManagerModal } from './components/Modals';
import { api } from './api';
import { connectSocket } from './socket';

const STORAGE_KEY = 'messenger.auth';

export default function App() {
  const [auth, setAuth] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  });
  const [chats, setChats]           = useState([]);
  const [activeChatId, setActive]   = useState(null);
  const [mobileOpen, setMobileOpen] = useState(true);

  const [showSearch, setShowSearch]     = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showInfo, setShowInfo]         = useState(false);
  const [showContacts, setShowContacts] = useState(false);

  const socketRef = useRef(null);

  useEffect(() => {
    if (!auth) return;
    api.me(auth.token).catch(err => {
      if (err.status === 401) {
        localStorage.removeItem(STORAGE_KEY);
        setAuth(null);
      }
    });
  }, [auth]);

  useEffect(() => {
    if (!auth) return;
    let stopped = false;
    async function load() {
      try {
        const r = await api.chats(auth.token);
        if (!stopped) setChats(r.chats);
      } catch {}
    }
    load();

    const s = connectSocket(auth.token);
    socketRef.current = s;

    s.on('chat:updated', (chat) => {
      setChats(prev => {
        const rest = prev.filter(c => c.id !== chat.id);
        return [chat, ...rest].sort((a, b) =>
          (b.last_message?.created_at || b.created_at) - (a.last_message?.created_at || a.created_at)
        );
      });
    });

    s.on('message:new', (m) => {
      setChats(prev => {
        const idx = prev.findIndex(c => c.id === m.chat_id);
        if (idx === -1) { load(); return prev; }
        const next = [...prev];
        next[idx] = { ...next[idx], last_message: m };
        next.sort((a, b) =>
          (b.last_message?.created_at || b.created_at) - (a.last_message?.created_at || a.created_at)
        );
        return next;
      });
    });

    s.on('connect_error', (e) => {
      if (e?.message === 'unauthorized') {
        localStorage.removeItem(STORAGE_KEY);
        setAuth(null);
      }
    });

    return () => { stopped = true; s.disconnect(); socketRef.current = null; };
  }, [auth]);

  function onAuth(token, user) {
    const a = { token, user };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(a));
    setAuth(a);
  }

  function logout() {
    localStorage.removeItem(STORAGE_KEY);
    socketRef.current?.disconnect();
    setAuth(null);
    setChats([]);
    setActive(null);
  }

  async function refreshChats() {
    if (!auth) return;
    try { const r = await api.chats(auth.token); setChats(r.chats); } catch {}
  }

  const activeChat = chats.find(c => c.id === activeChatId) || null;

  if (!auth) return <Auth onAuth={onAuth} />;

  return (
    <div className="h-full bg-slate-950 text-slate-100 flex">
      <div className={`${activeChat ? 'hidden md:flex' : 'flex'} md:flex w-full md:w-[340px] lg:w-[380px] shrink-0`}>
        <div className="w-full">
          <Sidebar
            me={auth.user}
            token={auth.token}
            chats={chats}
            activeChatId={activeChatId}
            onPick={(c) => setActive(c.id)}
            onLogout={logout}
            onOpenContacts={() => setShowContacts(true)}
            onNewGroup={() => setShowNewGroup(true)}
            onOpenSearch={() => setShowSearch(true)}
            onCloseMobile={() => setMobileOpen(false)}
          />
        </div>
      </div>

      <div className={`${activeChat ? 'flex' : 'hidden md:flex'} flex-1 min-w-0`}>
        <ChatView
          me={auth.user}
          token={auth.token}
          socket={socketRef.current}
          chat={activeChat}
          onBack={() => setActive(null)}
          onOpenInfo={() => setShowInfo(true)}
        />
      </div>

      <SearchPeopleModal
        open={showSearch}
        onClose={() => setShowSearch(false)}
        token={auth.token}
        onOpenChat={(chat) => {
          setChats(prev => prev.find(c => c.id === chat.id) ? prev : [chat, ...prev]);
          setActive(chat.id);
        }}
      />
      <NewGroupModal
        open={showNewGroup}
        onClose={() => setShowNewGroup(false)}
        token={auth.token}
        onCreated={(chat) => {
          setChats(prev => [chat, ...prev.filter(c => c.id !== chat.id)]);
          setActive(chat.id);
        }}
      />
      <ChatInfoModal
        open={showInfo}
        onClose={() => setShowInfo(false)}
        chat={activeChat}
        me={auth.user}
        token={auth.token}
        onChanged={refreshChats}
      />
      <ContactsManagerModal
        open={showContacts}
        onClose={() => setShowContacts(false)}
        token={auth.token}
        onChanged={refreshChats}
      />
    </div>
  );
}
