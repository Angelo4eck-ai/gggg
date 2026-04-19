import { io } from 'socket.io-client';

export function connectSocket(token) {
  const socket = io('/', {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
  });
  return socket;
}
