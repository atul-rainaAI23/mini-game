import * as Phaser from 'phaser'
import { MAP_H, MAP_W, SERVER_URL } from '../config.js'
import { createRoom, ensureConnected, joinRoom, on } from '../network/session.js'

export class LobbyScene extends Phaser.Scene {
	constructor() {
		super('LobbyScene')
		this.status = null
		this.roomInput = null
		this._unsubs = []
	}

	create() {
		this.add.rectangle(0, 0, MAP_W, MAP_H, 0x0b1020, 1).setOrigin(0, 0)

		this.add.text(MAP_W / 2, 120, 'MiniMilitia', {
			fontSize: '48px',
			color: '#ffffff',
		}).setOrigin(0.5, 0.5)

		this.add.text(MAP_W / 2, 170, 'Multiplayer Shooter (Server Authoritative)', {
			fontSize: '16px',
			color: '#93c5fd',
		}).setOrigin(0.5, 0.5)

		this.status = this.add.text(MAP_W / 2, 210, `Server: ${SERVER_URL}`, {
			fontSize: '14px',
			color: '#cbd5e1',
		}).setOrigin(0.5, 0.5)

		this.add.text(MAP_W / 2, 260, 'Player 1: Create a room    |    Player 2: Join with room code', {
			fontSize: '16px',
			color: '#cbd5e1',
		}).setOrigin(0.5, 0.5)

		// Enable DOM input
		const html = `
			<div style="display:flex; flex-direction:column; gap:14px; align-items:center;">
				<div style="display:flex; gap:12px; align-items:center;">
					<span style="color:#cbd5e1; width:90px; text-align:right;">Player 2</span>
					<input id="room" placeholder="Enter Room ID" style="width:320px; padding:10px 12px; border-radius:10px; border:1px solid #334155; background:#0f172a; color:#fff; outline:none;" />
					<button id="join" style="padding:10px 14px; border-radius:10px; border:1px solid #334155; background:#1d4ed8; color:#fff; cursor:pointer;">Join</button>
				</div>
				<div style="display:flex; gap:12px; align-items:center;">
					<span style="color:#cbd5e1; width:90px; text-align:right;">Player 1</span>
					<button id="create" style="padding:12px 18px; border-radius:10px; border:1px solid #334155; background:#22c55e; color:#06240f; font-weight:700; cursor:pointer;">Create Room</button>
				</div>
			</div>
    `
		const dom = this.add.dom(MAP_W / 2, 320).createFromHTML(html)
		dom.setDepth(100)

		this.roomInput = dom.getChildByID('room')
		dom.getChildByID('create').addEventListener('click', () => createRoom())
		dom.getChildByID('join').addEventListener('click', () => {
			const roomId = String(this.roomInput.value ?? '').trim().toUpperCase()
			if (roomId) joinRoom(roomId)
		})

		ensureConnected()

		this._unsubs.push(
			on('connect', () => this.status.setText(`Connected to ${SERVER_URL}`)),
			on('disconnect', () => this.status.setText('Disconnected. Refresh to retry.')),
			on('joined', () => {
				this.scene.start('RoomScene')
			}),
		)
	}

	shutdown() {
		for (const u of this._unsubs) u()
		this._unsubs = []
	}
}
