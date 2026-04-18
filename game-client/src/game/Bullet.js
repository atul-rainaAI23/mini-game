export class Bullet {
	/**
	 * @param {import('phaser').Scene} scene
	 * @param {{ id: string, x: number, y: number, ownerId: string }} initial
	 */
	constructor(scene, initial) {
		this.scene = scene
		this.id = initial.id
		this.ownerId = initial.ownerId

		this.targetX = initial.x
		this.targetY = initial.y
		this.x = initial.x
		this.y = initial.y

		this.circle = scene.add.circle(initial.x, initial.y, 4, 0xfbbf24, 1)
		this.circle.setDepth(5)
	}

	/** @param {{ x: number, y: number }} state */
	setTarget(state) {
		this.targetX = state.x
		this.targetY = state.y
	}

	/** @param {number} dtSec */
	update(dtSec) {
		const smoothing = Math.min(1, 18 * dtSec)
		this.x = this.x + (this.targetX - this.x) * smoothing
		this.y = this.y + (this.targetY - this.y) * smoothing
		this.circle.setPosition(this.x, this.y)
	}

	destroy() {
		this.circle.destroy()
	}
}
