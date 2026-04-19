const BASE = '';

function headers(token, extra = {}) {
  const h = { 'Content-Type': 'application/json', ...extra };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function req(path, { method = 'GET', body, token, form } = {}) {
  const init = { method, headers: {} };
  if (token) init.headers.Authorization = `Bearer ${token}`;
  if (form) {
    init.body = form;
  } else if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(BASE + path, init);
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  if (!res.ok) throw Object.assign(new Error(data.error || `http_${res.status}`), { status: res.status, data });
  return data;
}

export const api = {
  register: (payload)              => req('/api/auth/register', { method: 'POST', body: payload }),
  login:    (payload)              => req('/api/auth/login',    { method: 'POST', body: payload }),
  me:       (token)                => req('/api/auth/me',       { token }),

  searchUsers: (token, q)          => req(`/api/users/search?q=${encodeURIComponent(q)}`, { token }),
  contacts:    (token)             => req('/api/users/contacts', { token }),
  addContact:  (token, contactId)  => req('/api/users/contacts', { method: 'POST', body: { contactId }, token }),
  delContact:  (token, id)         => req(`/api/users/contacts/${id}`, { method: 'DELETE', token }),

  chats:        (token)                    => req('/api/chats', { token }),
  openPrivate:  (token, userId)            => req('/api/chats/private', { method: 'POST', body: { userId }, token }),
  createGroup:  (token, name, memberIds)   => req('/api/chats/group',   { method: 'POST', body: { name, memberIds }, token }),
  addMember:    (token, chatId, userId)    => req(`/api/chats/${chatId}/members`, { method: 'POST', body: { userId }, token }),
  removeMember: (token, chatId, userId)    => req(`/api/chats/${chatId}/members/${userId}`, { method: 'DELETE', token }),
  messages:     (token, chatId, before)    => req(`/api/chats/${chatId}/messages${before ? `?before=${before}` : ''}`, { token }),

  upload: async (token, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return req('/api/uploads', { method: 'POST', form: fd, token });
  },
};
