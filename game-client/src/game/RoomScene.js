import * as Phaser from 'phaser'
import { MAP_H, MAP_W } from '../config.js'
import { getState, on, setReady } from '../network/session.js'

export class RoomScene extends Phaser.Scene {
	constructor() {
		super('RoomScene')
		this.title = null
		this.sub = null
		this.readyButton = null
		this.copyButton = null
		this.startHint = null
		this._unsubs = []
		this.isReady = false
		this.playerLines = []
	}

	create() {
		this.add.rectangle(0, 0, MAP_W, MAP_H, 0x0b1020, 1).setOrigin(0, 0)
		this.title = this.add.text(MAP_W / 2, 90, 'Room', { fontSize: '40px', color: '#ffffff' }).setOrigin(0.5)
		this.sub = this.add.text(MAP_W / 2, 140, '', { fontSize: '16px', color: '#93c5fd' }).setOrigin(0.5)
		this.add.text(
			MAP_W / 2,
			175,
			'Player 2: open the game in another tab/device and Join with this code',
			{ fontSize: '14px', color: '#cbd5e1' },
		).setOrigin(0.5)

		this.copyButton = this.makeButton(MAP_W / 2, 215, 'Copy Room Code', async () => {
			const snap = getState().lastSnapshot
			const roomCode = snap?.id
			if (!roomCode) return
			try {
				await navigator.clipboard.writeText(roomCode)
				this.startHint.setText('Room code copied. Player 2 can join now.')
			} catch {
				this.startHint.setText(`Copy failed. Room code: ${roomCode}`)
			}
		})
		this.copyButton.bg.setFillStyle(0x0f172a, 1)
		this.copyButton.label.setColor('#ffffff')

		this.readyButton = this.makeButton(MAP_W / 2, 440, 'Ready: OFF', () => {
			this.isReady = !this.isReady
			setReady(this.isReady)
			this.readyButton.label.setText(this.isReady ? 'Ready: ON' : 'Ready: OFF')
		})

		this.startHint = this.add.text(MAP_W / 2, 500, 'Waiting for opponent...', {
			fontSize: '16px',
			color: '#cbd5e1',
		}).setOrigin(0.5)

		this._unsubs.push(
			on('snapshot', (snap) => this.renderSnapshot(snap)),
			// when both ready and 2 players, go to map selection
			on('snapshot', (snap) => {
				if (!snap) return
				const players = snap.players ?? []
				if (snap.state !== 'waiting') return
				if (players.length < 2) return
				const allReady = players.every((p) => Boolean(snap.ready?.[p.id]))
				if (allReady) this.scene.start('MapScene')
			}),
		)

		// render immediately if we already have snapshot
		const s = getState().lastSnapshot
		if (s) this.renderSnapshot(s)
	}

	makeButton(x, y, text, onClick) {
		const bg = this.add.rectangle(x, y, 240, 54, 0x1d4ed8, 1)
		bg.setStrokeStyle(2, 0x334155)
		bg.setInteractive({ useHandCursor: true })
		const label = this.add.text(x, y, text, { fontSize: '18px', color: '#ffffff' }).setOrigin(0.5)
		bg.on('pointerdown', onClick)
		bg.on('pointerover', () => bg.setFillStyle(0x2563eb, 1))
		bg.on('pointerout', () => bg.setFillStyle(0x1d4ed8, 1))
		return { bg, label }
	}

	renderSnapshot(snapshot) {
		if (!snapshot) return
		this.sub.setText(`Code: ${snapshot.id}    Host: ${snapshot.hostId ? snapshot.hostId.slice(0, 4) : '-'}`)

		for (const t of this.playerLines) t.destroy()
		this.playerLines = []

		const players = snapshot.players ?? []
		const slotY = 220
		const slotGap = 36
		for (let i = 0; i < 2; i++) {
			const p = players[i]
			const label = p
				? `${p.id.slice(0, 4)}   ${snapshot.ready?.[p.id] ? 'READY' : 'NOT READY'}`
				: '--- empty slot ---'
			const color = p ? (snapshot.ready?.[p.id] ? '#22c55e' : '#fbbf24') : '#64748b'
			this.playerLines.push(
				this.add.text(MAP_W / 2, slotY + i * slotGap, `Player ${i + 1}: ${label}`, {
					fontSize: '18px',
					color,
				}).setOrigin(0.5),
			)
		}

		if (players.length < 2) {
			this.startHint.setText('Waiting for opponent...')
			return
		}

		const allReady = players.every((p) => Boolean(snapshot.ready?.[p.id]))
		this.startHint.setText(allReady ? 'Both ready. Choosing battlefield...' : 'Waiting for both players to Ready...')
	}

	shutdown() {
		for (const u of this._unsubs) u()
		this._unsubs = []
	}
}
