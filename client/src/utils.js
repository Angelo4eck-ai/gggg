export function initials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/).slice(0, 2);
  return parts.map(p => p[0]?.toUpperCase() || '').join('') || '?';
}

const COLORS = [
  'bg-rose-500', 'bg-pink-500', 'bg-fuchsia-500', 'bg-purple-500',
  'bg-indigo-500', 'bg-blue-500', 'bg-sky-500', 'bg-cyan-500',
  'bg-teal-500', 'bg-emerald-500', 'bg-green-500', 'bg-lime-500',
  'bg-yellow-500', 'bg-amber-500', 'bg-orange-500', 'bg-red-500',
];

export function colorFromId(id) {
  let h = 0;
  const s = String(id || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDay(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const today = new Date();
  const yest  = new Date(); yest.setDate(today.getDate() - 1);
  const sameDay = (a, b) => a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
  if (sameDay(d, today)) return 'Сегодня';
  if (sameDay(d, yest))  return 'Вчера';
  return d.toLocaleDateString();
}

export function lastMessagePreview(m) {
  if (!m) return '';
  if (m.kind === 'text')  return m.body || '';
  if (m.kind === 'image') return '📷 Фото';
  if (m.kind === 'audio') return '🎤 Голосовое';
  if (m.kind === 'video') return '🎬 Видео';
  if (m.kind === 'file')  return '📎 ' + (m.media_name || 'Файл');
  return '';
}
