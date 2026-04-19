import React, { useRef, useState, useEffect } from 'react';
import { api } from '../api';

export default function Composer({ token, chatId, socket, onTyping }) {
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const recRef  = useRef(null);
  const chunks  = useRef([]);
  const timerRef = useRef(null);
  const ta = useRef(null);

  useEffect(() => () => stopTimer(), []);

  function stopTimer() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }

  async function send() {
    const body = text.trim();
    if (!body || !chatId || !socket) return;
    setText('');
    socket.emit('message:send', { chatId, kind: 'text', body }, (res) => {
      if (res?.error) setText(body);
    });
    onTyping && onTyping(false);
  }

  function keyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send();
    }
  }

  function handleInput(e) {
    setText(e.target.value);
    const el = ta.current;
    if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 160) + 'px'; }
    onTyping && onTyping(!!e.target.value);
  }

  async function pickFile(kindHint) {
    const input = fileRef.current;
    if (!input) return;
    input.accept = kindHint === 'image' ? 'image/*,video/*' : '*/*';
    input.dataset.kindHint = kindHint;
    input.click();
  }

  async function onFileChosen(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !chatId) return;
    setBusy(true);
    try {
      const up = await api.upload(token, file);
      let kind = 'file';
      if (up.mime?.startsWith('image/'))      kind = 'image';
      else if (up.mime?.startsWith('audio/')) kind = 'audio';
      else if (up.mime?.startsWith('video/')) kind = 'video';
      socket.emit('message:send', {
        chatId, kind, body: null,
        media: { url: up.url, name: up.name, mime: up.mime },
      }, () => {});
    } catch (err) {
      alert('Не удалось загрузить файл');
    } finally {
      setBusy(false);
    }
  }

  async function startRecord() {
    if (!navigator.mediaDevices?.getUserMedia) {
      alert('Запись аудио не поддерживается в этом браузере');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus'
                 : MediaRecorder.isTypeSupported('audio/webm')              ? 'audio/webm'
                 : MediaRecorder.isTypeSupported('audio/mp4')               ? 'audio/mp4'
                 : '';
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks.current, { type: mr.mimeType || 'audio/webm' });
        if (blob.size < 400) return;
        const ext = (mr.mimeType || 'audio/webm').includes('mp4') ? 'm4a' : 'webm';
        const file = new File([blob], `voice_${Date.now()}.${ext}`, { type: blob.type });
        setBusy(true);
        try {
          const up = await api.upload(token, file);
          socket.emit('message:send', {
            chatId, kind: 'audio',
            media: { url: up.url, name: up.name, mime: up.mime },
          }, () => {});
        } catch { alert('Не удалось отправить голосовое'); }
        finally { setBusy(false); }
      };
      mr.start();
      recRef.current = mr;
      setRecording(true);
      setRecSeconds(0);
      timerRef.current = setInterval(() => setRecSeconds(s => s + 1), 1000);
    } catch {
      alert('Не удалось получить доступ к микрофону');
    }
  }

  function stopRecord(cancel = false) {
    const mr = recRef.current;
    recRef.current = null;
    setRecording(false);
    stopTimer();
    if (!mr) return;
    if (cancel) {
      mr.ondataavailable = null;
      mr.onstop = () => mr.stream?.getTracks().forEach(t => t.stop());
    }
    try { mr.stop(); } catch {}
  }

  const secStr = `${String(Math.floor(recSeconds/60)).padStart(2,'0')}:${String(recSeconds%60).padStart(2,'0')}`;

  return (
    <div className="p-3 bg-slate-900 border-t border-white/5 pb-[env(safe-area-inset-bottom)]">
      <input ref={fileRef} type="file" className="hidden" onChange={onFileChosen} />
      {recording ? (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-800 border border-rose-500/30">
          <span className="w-2.5 h-2.5 bg-rose-500 rounded-full animate-pulse"/>
          <span className="text-sm text-slate-200">Запись… <span className="tabular-nums text-slate-400">{secStr}</span></span>
          <div className="flex-1" />
          <button onClick={() => stopRecord(true)} className="px-3 py-1.5 rounded-xl text-sm bg-slate-700 hover:bg-slate-600">Отмена</button>
          <button onClick={() => stopRecord(false)} className="px-3 py-1.5 rounded-xl text-sm bg-brand-500 hover:bg-brand-400">Отправить</button>
        </div>
      ) : (
        <div className="flex items-end gap-2">
          <div className="flex gap-1">
            <IconBtn title="Фото или видео" onClick={() => pickFile('image')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="5" width="18" height="14" rx="2"/>
                <circle cx="8.5" cy="10.5" r="1.5"/>
                <path d="M21 15l-5-5L5 21"/>
              </svg>
            </IconBtn>
            <IconBtn title="Файл" onClick={() => pickFile('file')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.79V17a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h8l8 8z"/>
                <path d="M13 5v4a2 2 0 002 2h4"/>
              </svg>
            </IconBtn>
          </div>
          <textarea
            ref={ta}
            rows={1}
            value={text}
            onChange={handleInput}
            onKeyDown={keyDown}
            placeholder="Написать сообщение…"
            className="flex-1 resize-none px-4 py-3 max-h-40 rounded-2xl bg-slate-800 border border-white/5 focus:border-brand-400 outline-none text-slate-100 placeholder:text-slate-500"
          />
          {text.trim() ? (
            <button
              onClick={send}
              disabled={busy}
              className="p-3 rounded-2xl bg-brand-500 hover:bg-brand-400 text-white transition disabled:opacity-50"
              title="Отправить"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>
            </button>
          ) : (
            <button
              onClick={startRecord}
              disabled={busy}
              className="p-3 rounded-2xl bg-brand-500 hover:bg-brand-400 text-white transition disabled:opacity-50"
              title="Голосовое"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="3" width="6" height="12" rx="3"/>
                <path d="M5 11a7 7 0 0014 0M12 18v3"/>
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function IconBtn({ children, onClick, title }) {
  return (
    <button onClick={onClick} title={title} className="p-3 rounded-2xl text-slate-400 hover:bg-white/5 hover:text-slate-200 transition">
      {children}
    </button>
  );
}
