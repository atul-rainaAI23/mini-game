export const MAP_W = 1000
export const MAP_H = 600

// NestJS HTTP base (Socket.IO uses same origin)
export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3001'

// Reduce network spam; server tick is 20Hz.
export const MOVE_SEND_INTERVAL_MS = 50
