import React, { useState } from 'react';
import { api } from '../api';

const ERRORS = {
  user_limit_reached: 'Достигнут лимит пользователей (20). Обратитесь к администратору.',
  user_already_exists: 'Пользователь с таким email или телефоном уже существует.',
  invalid_credentials: 'Неверный логин или пароль.',
  email_or_phone_required: 'Укажите email или телефон.',
  name_and_password_required: 'Укажите имя и пароль.',
  password_too_short: 'Пароль должен быть не короче 6 символов.',
  login_and_password_required: 'Введите логин и пароль.',
};

export default function Auth({ onAuth }) {
  const [mode, setMode]   = useState('login');
  const [name, setName]   = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr]     = useState('');
  const [busy, setBusy]   = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      let res;
      if (mode === 'login') {
        res = await api.login({ login: login.trim(), password });
      } else {
        res = await api.register({
          name: name.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          password,
        });
      }
      onAuth(res.token, res.user);
    } catch (e) {
      setErr(ERRORS[e.message] || 'Не удалось выполнить запрос. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-full flex items-center justify-center p-4 bg-gradient-to-br from-slate-950 via-slate-900 to-brand-900">
      <div className="w-full max-w-md bg-slate-900/80 backdrop-blur border border-white/10 rounded-3xl shadow-2xl p-6 sm:p-8 text-slate-100">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-brand-500 flex items-center justify-center shadow-lg">
            <svg viewBox="0 0 24 24" className="w-6 h-6 text-white" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 12c0 4.418-4.03 8-9 8a9.77 9.77 0 01-4-.8L3 20l1.1-3.3A7.67 7.67 0 013 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
            </svg>
          </div>
          <div>
            <div className="text-lg font-semibold">Семейный Мессенджер</div>
            <div className="text-xs text-slate-400">Для близких и родных</div>
          </div>
        </div>

        <div className="flex gap-1 p-1 bg-slate-800/60 rounded-full mb-6 text-sm">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-full transition ${mode==='login' ? 'bg-brand-500 text-white shadow' : 'text-slate-300'}`}
          >Войти</button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2 rounded-full transition ${mode==='register' ? 'bg-brand-500 text-white shadow' : 'text-slate-300'}`}
          >Регистрация</button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          {mode === 'register' && (
            <Field label="Ваше имя" value={name} onChange={setName} placeholder="Иван Петров" required />
          )}
          {mode === 'register' ? (
            <>
              <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.com" />
              <Field label="Телефон" type="tel" value={phone} onChange={setPhone} placeholder="+7 999 000 00 00" />
              <p className="text-xs text-slate-400">Укажите email или телефон (можно оба).</p>
            </>
          ) : (
            <Field label="Email или телефон" value={login} onChange={setLogin} placeholder="you@example.com" required />
          )}
          <Field label="Пароль" type="password" value={password} onChange={setPassword} placeholder="••••••••" required />

          {err && <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">{err}</div>}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-2xl bg-brand-500 hover:bg-brand-400 active:bg-brand-600 transition disabled:opacity-60 font-medium shadow-lg"
          >
            {busy ? 'Подождите…' : (mode === 'login' ? 'Войти' : 'Создать аккаунт')}
          </button>
        </form>

        <p className="text-xs text-slate-500 mt-6 text-center">
          Войти можно на любом устройстве — ваш аккаунт привязан к email или телефону.
        </p>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder, required }) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-wide text-slate-400 mb-1">{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-4 py-3 rounded-2xl bg-slate-800/80 border border-white/5 focus:border-brand-400 focus:ring-2 focus:ring-brand-400/30 outline-none transition"
      />
    </label>
  );
}
