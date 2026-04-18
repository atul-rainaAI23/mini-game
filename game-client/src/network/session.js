import { createSocket } from './socket.js'
import {
	C_CREATE_ROOM,
	C_JOIN_ROOM,
	C_MOVE,
	C_READY,
	C_SELECT_MAP,
	C_SHOOT,
	C_START_GAME,
	S_BULLET_HIT,
	S_GAME_END,
	S_GAME_START,
	S_GAME_STATE,
	S_JOINED,
	S_MAP_SELECTED,
	S_PLAYER_JOINED,
	S_ROOM_UPDATED,
} from './events.js'

/** @typedef {{ id: string, state: string, endsAt: number|null, hostId: string|null, ready: Record<string, boolean>, map: string|null, players: any[], bullets: any[] }} RoomStateSnapshot */

const state = {
	socket: null,
	connected: false,
	roomId: null,
	playerId: null,
	lastSnapshot: /** @type {RoomStateSnapshot|null} */ (null),
}

/** @type {Record<string, Set<Function>>} */
const listeners = Object.create(null)

function emitLocal(name, payload) {
	if (!listeners[name]) return
	for (const cb of listeners[name]) cb(payload)
}

export function on(name, cb) {
	listeners[name] ??= new Set()
	listeners[name].add(cb)
	return () => listeners[name].delete(cb)
}

export function getState() {
	return state
}

export function ensureConnected() {
	if (state.socket) return state.socket

	const socket = createSocket()
	state.socket = socket

	socket.on('connect', () => {
		state.connected = true
		emitLocal('connect', undefined)
	})

	socket.on('disconnect', () => {
		state.connected = false
		emitLocal('disconnect', undefined)
	})

	socket.on(S_JOINED, (data) => {
		state.roomId = data?.roomId ?? null
		state.playerId = data?.playerId ?? null
		emitLocal('joined', data)
	})

	socket.on(S_GAME_STATE, (snapshot) => {
		state.lastSnapshot = snapshot
		emitLocal('snapshot', snapshot)
	})

	socket.on(S_PLAYER_JOINED, (data) => emitLocal('playerJoined', data))
	socket.on(S_ROOM_UPDATED, (data) => emitLocal('roomUpdated', data))
	socket.on(S_MAP_SELECTED, (data) => emitLocal('mapSelected', data))
	socket.on(S_GAME_START, (data) => emitLocal('gameStart', data))
	socket.on(S_GAME_END, (data) => emitLocal('gameEnd', data))
	socket.on(S_BULLET_HIT, (data) => emitLocal('bulletHit', data))

	return socket
}

export function createRoom() {
	const socket = ensureConnected()
	socket.emit(C_CREATE_ROOM)
}

export function joinRoom(roomId) {
	const socket = ensureConnected()
	socket.emit(C_JOIN_ROOM, { roomId })
}

export function setReady(ready) {
	const socket = ensureConnected()
	socket.emit(C_READY, { ready })
}

export function selectMap(map) {
	const socket = ensureConnected()
	socket.emit(C_SELECT_MAP, { map })
}

export function startGame() {
	const socket = ensureConnected()
	socket.emit(C_START_GAME)
}

export function sendMove(dx, dy) {
	const socket = ensureConnected()
	socket.emit(C_MOVE, { dx, dy })
}

export function sendShoot(dirX, dirY) {
	const socket = ensureConnected()
	socket.emit(C_SHOOT, { dirX, dirY })
}
