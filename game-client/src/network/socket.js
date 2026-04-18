import { io } from 'socket.io-client'
import { SERVER_URL } from '../config.js'

export function createSocket() {
	const socket = io(SERVER_URL, {
		transports: ['websocket'],
	})
	return socket
}
