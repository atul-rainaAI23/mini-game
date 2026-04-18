export class Player {
	/**
	 * @param {import('phaser').Scene} scene
	 * @param {{ id: string, x: number, y: number, score: number, health: number }} initial
	 * @param {{ isLocal: boolean }} opts
	 */
	constructor(scene, initial, opts) {
		this.scene = scene
		this.id = initial.id
		this.isLocal = Boolean(opts?.isLocal)

		this.targetX = initial.x
		this.targetY = initial.y
		this.x = initial.x
		this.y = initial.y

		this.score = initial.score ?? 0
		this.health = initial.health ?? 0

		this.container = scene.add.container(initial.x, initial.y)
		this.container.setDepth(10)

		// Body palette (procedural shapes; no external copyrighted assets)
		this.colors = {
			outline: 0x0b1220,
			shadow: 0x000000,
			head: 0xf1c27d,
			vest: this.isLocal ? 0x16a34a : 0xdc2626,
			pants: 0x334155,
			gun: 0x111827,
			metal: 0x9ca3af,
		}

		this.shadow = scene.add.ellipse(0, 16, 44, 14, this.colors.shadow, 0.18)
		this.shadow.setDepth(0)

		this.bodyG = scene.add.graphics()
		this.bodyG.setDepth(1)

		this.gun = scene.add.container(0, -4)
		this.gunG = scene.add.graphics()
		this.gun.add(this.gunG)
		this.gun.setDepth(2)

		this.hpBg = scene.add.rectangle(0, -36, 40, 6, 0x1f2937, 0.9)
		this.hp = scene.add.rectangle(-20, -36, 40, 6, 0x22c55e, 1)
		this.hp.setOrigin(0, 0.5)
		this.hpBg.setDepth(3)
		this.hp.setDepth(4)

		this.container.add([this.shadow, this.bodyG, this.gun, this.hpBg, this.hp])
		this.aimAngle = 0
		this.redraw()

		this.nameText = scene.add.text(initial.x, initial.y - 28, this.id.slice(0, 4), {
			fontSize: '12px',
			color: '#ffffff',
		})
		this.nameText.setOrigin(0.5, 0.5)
		this.nameText.setDepth(11)

		this.scoreText = scene.add.text(initial.x, initial.y + 22, String(this.score), {
			fontSize: '12px',
			color: '#ffffff',
		})
		this.scoreText.setOrigin(0.5, 0.5)
		this.scoreText.setDepth(11)
	}

	redraw() {
		this.bodyG.clear()
		this.gunG.clear()

		// Subtle outline around the body
		this.bodyG.lineStyle(2, this.colors.outline, 1)

		// Legs
		this.bodyG.fillStyle(this.colors.pants, 1)
		this.bodyG.fillRoundedRect(-10, 6, 8, 18, 3)
		this.bodyG.fillRoundedRect(2, 6, 8, 18, 3)
		this.bodyG.strokeRoundedRect(-10, 6, 8, 18, 3)
		this.bodyG.strokeRoundedRect(2, 6, 8, 18, 3)

		// Torso
		this.bodyG.fillStyle(this.colors.vest, 1)
		this.bodyG.fillRoundedRect(-14, -12, 28, 24, 8)
		this.bodyG.strokeRoundedRect(-14, -12, 28, 24, 8)

		// Arms
		this.bodyG.fillStyle(this.colors.head, 1)
		this.bodyG.fillRoundedRect(-22, -10, 10, 18, 6)
		this.bodyG.fillRoundedRect(12, -10, 10, 18, 6)
		this.bodyG.strokeRoundedRect(-22, -10, 10, 18, 6)
		this.bodyG.strokeRoundedRect(12, -10, 10, 18, 6)

		// Head + neck
		this.bodyG.fillStyle(this.colors.head, 1)
		this.bodyG.fillCircle(0, -22, 9)
		this.bodyG.strokeCircle(0, -22, 9)
		this.bodyG.fillRoundedRect(-5, -16, 10, 8, 4)

		// Gun (drawn at origin and rotated via container)
		this.gunG.fillStyle(this.colors.gun, 1)
		this.gunG.fillRoundedRect(8, -3, 22, 6, 3) // barrel
		this.gunG.fillRoundedRect(14, 2, 7, 10, 2) // handle
		this.gunG.fillStyle(this.colors.metal, 1)
		this.gunG.fillRoundedRect(26, -2, 6, 4, 2) // muzzle
	}

	setAimAngle(angleRad) {
		if (!Number.isFinite(angleRad)) return
		this.aimAngle = angleRad
		this.gun.rotation = angleRad
	}

	/** @param {{ x: number, y: number, score: number, health: number }} state */
	setTarget(state) {
		this.targetX = state.x
		this.targetY = state.y
		this.score = state.score ?? this.score
		this.health = state.health ?? this.health
		this.scoreText.setText(String(this.score))

		const hp = Math.max(0, Math.min(100, this.health))
		this.hp.width = 40 * (hp / 100)
		this.hp.setFillStyle(hp > 40 ? 0x22c55e : hp > 15 ? 0xfbbf24 : 0xef4444, 1)
	}

	/** @param {number} dtSec */
	update(dtSec) {
		// Simple smoothing to hide 20Hz network updates
		const smoothing = Math.min(1, 12 * dtSec)
		this.x = this.x + (this.targetX - this.x) * smoothing
		this.y = this.y + (this.targetY - this.y) * smoothing

		this.container.setPosition(this.x, this.y)
		this.nameText.setPosition(this.x, this.y - 28)
		this.scoreText.setPosition(this.x, this.y + 22)
	}

	destroy() {
		this.container.destroy(true)
		this.nameText.destroy()
		this.scoreText.destroy()
	}
}
