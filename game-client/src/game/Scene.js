import * as Phaser from 'phaser'
import { MAP_H, MAP_W, MOVE_SEND_INTERVAL_MS } from '../config.js'
import {
	S_BULLET_HIT,
	S_GAME_END,
	S_GAME_START,
	S_GAME_STATE,
	S_PLAYER_JOINED,
} from '../network/events.js'
import { getState, on, sendMove, sendShoot } from '../network/session.js'
import { Bullet } from './Bullet.js'
import { Player } from './Player.js'

export class GameScene extends Phaser.Scene {
	constructor() {
		super('GameScene')
		this.socket = null
		this.roomId = null
		this.playerId = null

		this.players = new Map()
		this.bullets = new Map()

		this.hud = null
		this.status = null
		this.healthBar = null
		this.healthBarBg = null
		this.ammoText = null
		this.killFeedText = null
		this.keys = null
		this.mouseWorld = { x: MAP_W / 2, y: MAP_H / 2 }
		this.lastMoveSentAt = 0
		this.lastMove = { dx: 0, dy: 0 }

		this.hitFx = []
		this.killFeed = []
		this.flash = null
		this.fireBtn = null
		this.fireLabel = null
		this._unsubs = []
		this.mapBg = null
		this.localState = null
		this.lastAim = { x: MAP_W / 2, y: MAP_H / 2 }
	}

	create() {
		this.mapBg = this.add.rectangle(0, 0, MAP_W, MAP_H, 0x111827, 1).setOrigin(0, 0)

		this.hud = this.add.text(12, 10, '', { color: '#ffffff', fontSize: '14px' })
		this.status = this.add.text(12, 54, '', { color: '#93c5fd', fontSize: '14px' })

		this.healthBarBg = this.add.rectangle(12, 86, 220, 14, 0x334155, 1).setOrigin(0, 0.5)
		this.healthBar = this.add.rectangle(12, 86, 220, 14, 0x22c55e, 1).setOrigin(0, 0.5)
		this.ammoText = this.add.text(12, 108, 'Ammo: ∞', { color: '#cbd5e1', fontSize: '14px' })
		this.killFeedText = this.add.text(MAP_W - 12, 10, '', { color: '#ffffff', fontSize: '14px', align: 'right' })
		this.killFeedText.setOrigin(1, 0)

		this.keys = this.input.keyboard.addKeys({ W: 'W', A: 'A', S: 'S', D: 'D' })
		this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)

		this.input.on('pointermove', (p) => {
			this.mouseWorld = { x: p.worldX, y: p.worldY }
			this.lastAim = { x: p.worldX, y: p.worldY }
		})
		this.input.on('pointerdown', (p) => {
			// If tapping the FIRE button, don't overwrite aim.
			if (this.fireBtn) {
				const b = this.fireBtn.getBounds()
				if (b.contains(p.worldX, p.worldY)) {
					this.sendShoot({ useLastAim: true })
					return
				}
			}
			this.mouseWorld = { x: p.worldX, y: p.worldY }
			this.lastAim = { x: p.worldX, y: p.worldY }
			this.sendShoot({ useLastAim: false })
		})

		this.flash = this.add.circle(0, 0, 28, 0xffffff, 0)
		this.flash.setDepth(50)

		this.fireBtn = this.add.rectangle(MAP_W - 90, MAP_H - 90, 120, 120, 0xef4444, 0.22)
		this.fireBtn.setStrokeStyle(2, 0xef4444, 0.7)
		this.fireBtn.setInteractive({ useHandCursor: true })
		this.fireBtn.setDepth(120)
		this.fireLabel = this.add
			.text(MAP_W - 90, MAP_H - 90, 'FIRE', { fontSize: '18px', color: '#ffffff' })
			.setOrigin(0.5)
			.setDepth(121)
		this.fireBtn.on('pointerdown', () => this.sendShoot({ useLastAim: true }))

		this.roomId = getState().roomId
		this.playerId = getState().playerId
		this.status.setText('In match')

		this._unsubs.push(
			on('snapshot', (snap) => this.applySnapshot(snap)),
			on(S_PLAYER_JOINED, () => undefined),
			on('bulletHit', (hit) => this.onBulletHit(hit)),
			on('gameEnd', () => this.scene.start('RoomScene')),
		)

		const snap = getState().lastSnapshot
		if (snap) this.applySnapshot(snap)
	}

	onBulletHit(hit) {
		if (!hit?.impact) return
		this.hitFx.push({ x: hit.impact.x, y: hit.impact.y, until: performance.now() + 160 })
		this.flash.setPosition(hit.impact.x, hit.impact.y)
		this.tweens.add({ targets: this.flash, alpha: { from: 0.35, to: 0 }, duration: 140 })

		const shooter = String(hit.shooterId ?? '').slice(0, 4)
		const victim = String(hit.playerId ?? '').slice(0, 4)
		this.killFeed.unshift(`${shooter} → ${victim}`)
		this.killFeed = this.killFeed.slice(0, 5)
		this.killFeedText.setText(this.killFeed.join('\n'))
	}

	applySnapshot(snapshot) {
		if (!snapshot) return
		if (snapshot.state !== 'playing') {
			// Bounce back to lobby flow if match isn't running.
			this.scene.start('RoomScene')
			return
		}
		this.applyMapBackground(snapshot.map)
		this.localState = this.playerId ? (snapshot.players ?? []).find((p) => p.id === this.playerId) ?? null : null

		// Players
		const nextPlayers = new Set()
		for (const p of snapshot.players ?? []) {
			nextPlayers.add(p.id)
			const existing = this.players.get(p.id)
			if (!existing) {
				this.players.set(p.id, new Player(this, p, { isLocal: p.id === this.playerId }))
			} else {
				existing.setTarget(p)
			}
		}

		// Update local player's gun aim (purely cosmetic)
		if (this.playerId) {
			const me = this.players.get(this.playerId)
			const pos = me ?? this.localState
			if (me && pos) {
				const dx = this.lastAim.x - pos.x
				const dy = this.lastAim.y - pos.y
				me.setAimAngle(Math.atan2(dy, dx))
			}
		}
		for (const [id, obj] of this.players) {
			if (!nextPlayers.has(id)) {
				obj.destroy()
				this.players.delete(id)
			}
		}

		// Bullets
		const nextBullets = new Set()
		for (const b of snapshot.bullets ?? []) {
			nextBullets.add(b.id)
			const existing = this.bullets.get(b.id)
			if (!existing) {
				this.bullets.set(b.id, new Bullet(this, b))
			} else {
				existing.setTarget(b)
			}
		}
		for (const [id, obj] of this.bullets) {
			if (!nextBullets.has(id)) {
				obj.destroy()
				this.bullets.delete(id)
			}
		}

		this.renderHud(snapshot)
	}

	applyMapBackground(map) {
		if (!this.mapBg) return
		if (map === 'desert') this.mapBg.setFillStyle(0x7c5f2a, 1)
		else if (map === 'city') this.mapBg.setFillStyle(0x111827, 1)
		else if (map === 'forest') this.mapBg.setFillStyle(0x0b3d2e, 1)
		else if (map === 'warehouse') this.mapBg.setFillStyle(0x2b2f36, 1)
		else this.mapBg.setFillStyle(0x111827, 1)
	}

	renderHud(snapshot) {
		const scores = (snapshot.players ?? [])
			.map((p) => `${String(p.id).slice(0, 4)}:${p.score}`)
			.join('  ')

		const endsAt = snapshot.endsAt
		const remSec = endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null

		this.hud.setText(
			`Room: ${snapshot.id}  You: ${this.playerId ? this.playerId.slice(0, 4) : '-'}  State: ${snapshot.state}` +
				`\nScores: ${scores}` +
				`\nTime: ${remSec === null ? '-' : remSec + 's'}`,
		)

		const me = this.playerId ? (snapshot.players ?? []).find((p) => p.id === this.playerId) : null
		const hp = me ? Math.max(0, Math.min(100, me.health)) : 0
		this.healthBar.width = 220 * (hp / 100)
		this.healthBar.setFillStyle(hp > 40 ? 0x22c55e : hp > 15 ? 0xfbbf24 : 0xef4444, 1)
	}

	sendShoot(opts = { useLastAim: false }) {
		if (!this.playerId) return
		const meObj = this.players.get(this.playerId)
		const mePos = meObj ? { x: meObj.x, y: meObj.y } : this.localState
		if (!mePos) return

		const aim = opts?.useLastAim ? this.lastAim : this.mouseWorld
		const dx = aim.x - mePos.x
		const dy = aim.y - mePos.y
		const len = Math.hypot(dx, dy)
		if (!Number.isFinite(len) || len < 1e-6) return

		sendShoot(dx / len, dy / len)
	}

	update(time, delta) {
		const dtSec = Math.min(0.05, delta / 1000)

		for (const p of this.players.values()) p.update(dtSec)
		for (const b of this.bullets.values()) b.update(dtSec)

		this.updateInput(time)
		this.renderHitFx()

		if (this.spaceKey?.isDown) this.sendShoot()
	}

	updateInput(timeMs) {
		if (timeMs - this.lastMoveSentAt < MOVE_SEND_INTERVAL_MS) return

		let dx = 0
		let dy = 0
		if (this.keys.W.isDown) dy -= 1
		if (this.keys.S.isDown) dy += 1
		if (this.keys.A.isDown) dx -= 1
		if (this.keys.D.isDown) dx += 1

		const len = Math.hypot(dx, dy)
		if (len > 1e-6) {
			dx /= len
			dy /= len
		}

		// Only send if changed (keeps latency low + reduces spam)
		if (dx !== this.lastMove.dx || dy !== this.lastMove.dy) {
			sendMove(dx, dy)
			this.lastMove = { dx, dy }
		}

		this.lastMoveSentAt = timeMs
	}

	renderHitFx() {
		const now = performance.now()
		this.hitFx = this.hitFx.filter((f) => f.until > now)

		// Draw rings using a transient graphics each frame (small count)
		if (!this._fxG) {
			this._fxG = this.add.graphics().setDepth(40)
		}
		this._fxG.clear()
		this._fxG.lineStyle(2, 0xffffff, 0.9)
		for (const f of this.hitFx) {
			this._fxG.strokeCircle(f.x, f.y, 22)
		}
	}
}
