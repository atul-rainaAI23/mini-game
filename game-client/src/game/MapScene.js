import * as Phaser from 'phaser'
import { MAP_H, MAP_W } from '../config.js'
import { getState, on, selectMap, startGame } from '../network/session.js'

const MAPS = [
	{ id: 'desert', label: 'Desert', color: 0xfbbf24 },
	{ id: 'city', label: 'City', color: 0x94a3b8 },
	{ id: 'forest', label: 'Forest', color: 0x22c55e },
	{ id: 'warehouse', label: 'Warehouse', color: 0x64748b },
]

export class MapScene extends Phaser.Scene {
	constructor() {
		super('MapScene')
		this.title = null
		this.sub = null
		this.startBtn = null
		this._unsubs = []
		this.cards = []
		this.selectedText = null
	}

	create() {
		this.add.rectangle(0, 0, MAP_W, MAP_H, 0x0b1020, 1).setOrigin(0, 0)
		this.title = this.add.text(MAP_W / 2, 90, 'Choose Battlefield', { fontSize: '40px', color: '#ffffff' }).setOrigin(0.5)
		this.sub = this.add.text(MAP_W / 2, 140, '', { fontSize: '16px', color: '#93c5fd' }).setOrigin(0.5)

		this.selectedText = this.add.text(MAP_W / 2, 440, '', { fontSize: '16px', color: '#cbd5e1' }).setOrigin(0.5)

		this.startBtn = this.makeButton(MAP_W / 2, 505, 'Start Game (Host)', () => startGame())
		this.startBtn.bg.setVisible(false)
		this.startBtn.label.setVisible(false)

		this.renderCards()

		this._unsubs.push(
			on('snapshot', (snap) => this.renderSnapshot(snap)),
			on('gameStart', () => this.scene.start('GameScene')),
		)

		const snap = getState().lastSnapshot
		if (snap) this.renderSnapshot(snap)
	}

	renderCards() {
		const startX = MAP_W / 2 - 360
		const y = 280
		const gap = 240
		for (let i = 0; i < MAPS.length; i++) {
			const m = MAPS[i]
			const x = startX + i * gap
			const card = this.add.rectangle(x, y, 200, 120, m.color, 1)
			card.setStrokeStyle(3, 0x1f2937)
			card.setInteractive({ useHandCursor: true })
			const label = this.add.text(x, y + 72, m.label, { fontSize: '18px', color: '#ffffff' }).setOrigin(0.5)
			card.on('pointerdown', () => {
				const snap = getState().lastSnapshot
				if (!snap) return
				if (snap.hostId !== getState().playerId) return
				selectMap(m.id)
			})
			this.cards.push({ card, label, map: m })
		}
	}

	renderSnapshot(snapshot) {
		if (!snapshot) return
		const me = getState().playerId
		const isHost = snapshot.hostId && me && snapshot.hostId === me
		this.sub.setText(`Room: ${snapshot.id}    Host: ${snapshot.hostId ? snapshot.hostId.slice(0, 4) : '-'}`)

		const players = snapshot.players ?? []
		const allReady = players.length >= 2 && players.every((p) => Boolean(snapshot.ready?.[p.id]))
		if (!allReady) {
			this.scene.start('RoomScene')
			return
		}

		if (!isHost) {
			this.selectedText.setText(snapshot.map ? `Selected: ${snapshot.map} (waiting for host to start...)` : 'Waiting for host to select a map...')
		} else {
			this.selectedText.setText(snapshot.map ? `Selected: ${snapshot.map}` : 'Click a map to select')
		}

		const showStart = isHost && Boolean(snapshot.map)
		this.startBtn.bg.setVisible(showStart)
		this.startBtn.label.setVisible(showStart)

		for (const c of this.cards) {
			const selected = snapshot.map === c.map.id
			c.card.setStrokeStyle(3, selected ? 0xffffff : 0x1f2937)
		}

		if (snapshot.state === 'playing') this.scene.start('GameScene')
	}

	makeButton(x, y, text, onClick) {
		const bg = this.add.rectangle(x, y, 260, 54, 0x22c55e, 1)
		bg.setStrokeStyle(2, 0x334155)
		bg.setInteractive({ useHandCursor: true })
		const label = this.add.text(x, y, text, { fontSize: '18px', color: '#06240f' }).setOrigin(0.5)
		bg.on('pointerdown', onClick)
		bg.on('pointerover', () => bg.setFillStyle(0x34d399, 1))
		bg.on('pointerout', () => bg.setFillStyle(0x22c55e, 1))
		return { bg, label }
	}

	shutdown() {
		for (const u of this._unsubs) u()
		this._unsubs = []
	}
}
