import React from 'react';
import { initials, colorFromId } from '../utils';

export default function Avatar({ name, id, url, size = 40, className = '' }) {
  const style = { width: size, height: size, fontSize: Math.max(12, size * 0.4) };
  if (url) {
    return <img src={url} alt={name} style={style} className={`rounded-full object-cover ${className}`} />;
  }
  return (
    <div
      style={style}
      className={`rounded-full ${colorFromId(id || name)} text-white font-semibold flex items-center justify-center shadow-sm ${className}`}
    >
      {initials(name)}
    </div>
  );
}
