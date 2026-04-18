import { Injectable } from '@nestjs/common';
import { randomBytes, randomUUID } from 'crypto';
import type {
	BulletState,
	BulletHitEvent,
	CreateRoomResponse,
	JoinGameResponse,
	JoinRoomPayload,
	MapId,
	MovePayload,
	PlayerState,
	Room,
	RoomStateSnapshot,
	ReadyPayload,
	SelectMapPayload,
	ShootPayload,
} from './game.types';
import {
	BULLET_LIFETIME_MS,
	BULLET_RADIUS,
	BULLET_SPEED,
	GAME_TICK_MS,
	MAP_H,
	MAP_W,
	MATCH_DURATION_MS,
	MAX_PLAYERS_PER_ROOM,
	MIN_PLAYERS_TO_START,
	PLAYER_RADIUS,
	PLAYER_SPEED,
	RESPAWN_HEALTH,
} from './game.constants';
import { CollisionClientService } from './collision-client.service';
type InputState = { dx: number; dy: number };
type BulletMeta = { bornAt: number };

@Injectable()
export class GameService {
	private readonly rooms = new Map<string, Room>();
	private readonly playerRoom = new Map<string, string>();
	private readonly inputs = new Map<string, InputState>();
	private readonly bulletMeta = new Map<string, BulletMeta>();

	constructor(private readonly collisions: CollisionClientService) {}

	getSnapshot(roomId: string): RoomStateSnapshot | null {
		const room = this.rooms.get(roomId);
		return room ? this.snapshotRoom(room) : null;
	}

	createRoom(playerId: string): CreateRoomResponse {
		this.handleDisconnect(playerId);
		const room = this.createRoomInternal(playerId);
		return { roomId: room.id, playerId, hostId: room.hostId ?? playerId };
	}

	joinRoom(playerId: string, payload: JoinRoomPayload): JoinGameResponse {
		this.handleDisconnect(playerId);
		const roomId = String(payload?.roomId ?? '').trim().toUpperCase();
		if (!roomId) throw new Error('roomId_required');
		const room = this.rooms.get(roomId);
		if (!room) throw new Error('room_not_found');
		if (room.state !== 'waiting') throw new Error('room_not_joinable');
		if (room.players.size >= MAX_PLAYERS_PER_ROOM) throw new Error('room_full');
		this.addPlayerToRoom(room, playerId);
		return { roomId: room.id, playerId, hostId: room.hostId };
	}

	setReady(playerId: string, payload: ReadyPayload): RoomStateSnapshot {
		const room = this.getRoomForPlayer(playerId);
		if (!room) throw new Error('not_in_room');
		if (room.state !== 'waiting') throw new Error('not_in_waiting');
		room.ready.set(playerId, Boolean(payload?.ready));
		return this.snapshotRoom(room);
	}

	selectMap(playerId: string, payload: SelectMapPayload): RoomStateSnapshot {
		const room = this.getRoomForPlayer(playerId);
		if (!room) throw new Error('not_in_room');
		if (room.state !== 'waiting') throw new Error('not_in_waiting');
		if (!room.hostId || room.hostId !== playerId) throw new Error('not_host');
		room.map = (payload?.map ?? null) as MapId | null;
		return this.snapshotRoom(room);
	}

	startGame(playerId: string): RoomStateSnapshot {
		const room = this.getRoomForPlayer(playerId);
		if (!room) throw new Error('not_in_room');
		if (room.state !== 'waiting') throw new Error('not_in_waiting');
		if (!room.hostId || room.hostId !== playerId) throw new Error('not_host');
		if (room.players.size < MIN_PLAYERS_TO_START) throw new Error('not_enough_players');
		if (!room.map) throw new Error('map_not_selected');
		for (const pid of room.players.keys()) {
			if (!room.ready.get(pid)) throw new Error('not_all_ready');
		}

		room.state = 'playing';
		room.endsAt = Date.now() + MATCH_DURATION_MS;
		room.bullets.clear();
		return this.snapshotRoom(room);
	}

	createOrJoinRoom(playerId: string): JoinGameResponse {
		this.handleDisconnect(playerId);
		const openRoom = [...this.rooms.values()].find(
			(r) => r.state === 'waiting' && r.players.size < MAX_PLAYERS_PER_ROOM,
		);

		const room = openRoom ?? this.createRoomInternal(playerId);
		if (!room.players.has(playerId)) this.addPlayerToRoom(room, playerId);
		return { roomId: room.id, playerId, hostId: room.hostId };
	}

	handleDisconnect(playerId: string): { roomId?: string } {
		const roomId = this.playerRoom.get(playerId);
		if (!roomId) return {};
		const room = this.rooms.get(roomId);
		if (!room) return {};

		room.players.delete(playerId);
		room.ready.delete(playerId);
		this.playerRoom.delete(playerId);
		this.inputs.delete(playerId);

		if (room.players.size === 0) {
			this.rooms.delete(roomId);
			return { roomId };
		}

		if (room.hostId === playerId) {
			room.hostId = room.players.size > 0 ? [...room.players.keys()][0] : null;
		}
		if (room.players.size < MIN_PLAYERS_TO_START) {
			room.state = 'waiting';
			room.endsAt = null;
			room.map = null;
			for (const pid of room.players.keys()) room.ready.set(pid, false);
		}

		return { roomId };
	}

	setMoveInput(playerId: string, payload: MovePayload): void {
		const dx = this.clamp(payload.dx, -1, 1);
		const dy = this.clamp(payload.dy, -1, 1);
		this.inputs.set(playerId, { dx, dy });
	}

	shoot(playerId: string, payload: ShootPayload): void {
		const room = this.getRoomForPlayer(playerId);
		if (!room) return;
		if (room.state !== 'playing') return;

		const player = room.players.get(playerId);
		if (!player) return;

		const dirX = payload.dirX;
		const dirY = payload.dirY;
		const len = Math.hypot(dirX, dirY);
		if (!Number.isFinite(len) || len < 1e-6) return;
		const nx = dirX / len;
		const ny = dirY / len;

		const bulletId = randomUUID();
		const bullet: BulletState = {
			id: bulletId,
			x: player.x,
			y: player.y,
			vx: nx * BULLET_SPEED,
			vy: ny * BULLET_SPEED,
			ownerId: playerId,
		};
		room.bullets.set(bulletId, bullet);
		this.bulletMeta.set(bulletId, { bornAt: Date.now() });
	}

	async tick(
		now = Date.now(),
	): Promise<Array<{ roomId: string; snapshot: RoomStateSnapshot; events: string[]; hits: BulletHitEvent[] }>> {
		const results: Array<{
			roomId: string;
			snapshot: RoomStateSnapshot;
			events: string[];
			hits: BulletHitEvent[];
		}> = [];

		for (const room of this.rooms.values()) {
			const events: string[] = [];
			const hits: BulletHitEvent[] = [];
			if (room.state === 'playing') {
				this.stepPlayers(room, GAME_TICK_MS / 1000);
				await this.stepBullets(room, GAME_TICK_MS / 1000, now, hits);

				if (room.endsAt !== null && now >= room.endsAt) {
					room.state = 'ended';
					events.push('gameEnd');
				}
			}

			if (room.state === 'ended') {
				// Reset to lobby after a match ends; host must start again.
				room.state = 'waiting';
				room.endsAt = null;
				room.bullets.clear();
				room.map = null;
				for (const pid of room.players.keys()) room.ready.set(pid, false);
			}

			results.push({ roomId: room.id, snapshot: this.snapshotRoom(room), events, hits });
		}

		return results;
	}

	private createRoomInternal(hostPlayerId: string): Room {
		const id = this.generateRoomId();
		const room: Room = {
			id,
			state: 'waiting',
			hostId: hostPlayerId,
			ready: new Map<string, boolean>(),
			map: null,
			players: new Map(),
			bullets: new Map(),
			endsAt: null,
		};
		this.rooms.set(id, room);
		this.addPlayerToRoom(room, hostPlayerId);
		return room;
	}

	private generateRoomId(): string {
		// Short codes are easier for a 2nd player to type/paste.
		// Use hex to avoid ambiguous chars and keep it URL-safe.
		for (let i = 0; i < 20; i++) {
			const id = randomBytes(3).toString('hex').toUpperCase(); // 6 chars
			if (!this.rooms.has(id)) return id;
		}
		return randomUUID();
	}

	private addPlayerToRoom(room: Room, playerId: string): void {
		const spawn = this.randomSpawn();
		const player: PlayerState = {
			id: playerId,
			x: spawn.x,
			y: spawn.y,
			vx: 0,
			vy: 0,
			health: RESPAWN_HEALTH,
			score: 0,
		};
		room.players.set(playerId, player);
		if (!room.hostId) room.hostId = playerId;
		room.ready.set(playerId, false);
		this.playerRoom.set(playerId, room.id);
		this.inputs.set(playerId, { dx: 0, dy: 0 });
	}

	private getRoomForPlayer(playerId: string): Room | undefined {
		const roomId = this.playerRoom.get(playerId);
		if (!roomId) return undefined;
		return this.rooms.get(roomId);
	}

	private stepPlayers(room: Room, dtSec: number): void {
		for (const player of room.players.values()) {
			const input = this.inputs.get(player.id) ?? { dx: 0, dy: 0 };
			const len = Math.hypot(input.dx, input.dy);
			const nx = len > 1e-6 ? input.dx / len : 0;
			const ny = len > 1e-6 ? input.dy / len : 0;
			player.vx = nx * PLAYER_SPEED;
			player.vy = ny * PLAYER_SPEED;
			player.x = this.clamp(player.x + player.vx * dtSec, PLAYER_RADIUS, MAP_W - PLAYER_RADIUS);
			player.y = this.clamp(player.y + player.vy * dtSec, PLAYER_RADIUS, MAP_H - PLAYER_RADIUS);
		}
	}

	private async stepBullets(room: Room, dtSec: number, now: number, hits: BulletHitEvent[]): Promise<void> {
		// For each bullet, ask the collision microservice if its movement segment hits a player.
		// If not hit, we advance its position locally.
		const bullets = [...room.bullets.entries()];
		const alivePlayers = [...room.players.values()].filter((p) => p.health > 0);

		const checks = bullets.map(async ([bulletId, bullet]) => {
			const speed = Math.hypot(bullet.vx, bullet.vy);
			if (!Number.isFinite(speed) || speed < 1e-6) {
				return { bulletId, bullet, res: null as null };
			}

			const res = await this.collisions.check({
				bullet: {
					x: bullet.x,
					y: bullet.y,
					dirX: bullet.vx / speed,
					dirY: bullet.vy / speed,
					speed,
					dt: dtSec,
					radius: BULLET_RADIUS,
				},
				players: alivePlayers.map((p) => ({ id: p.id, x: p.x, y: p.y, radius: PLAYER_RADIUS })),
				excludePlayerId: bullet.ownerId,
			});

			return { bulletId, bullet, res };
		});

		const results = await Promise.all(checks);

		for (const r of results) {
			// Bullet may have been removed due to an earlier hit.
			if (!room.bullets.has(r.bulletId)) continue;

			if (r.res && r.res.hit && r.res.playerId && r.res.impact) {
				room.bullets.delete(r.bulletId);
				this.bulletMeta.delete(r.bulletId);

				const victim = room.players.get(r.res.playerId);
				if (victim && victim.health > 0) {
					victim.health = 0;
					const killer = room.players.get(r.bullet.ownerId);
					if (killer) killer.score += 1;
					this.respawn(victim);
					hits.push({
						roomId: room.id,
						bulletId: r.bulletId,
						shooterId: r.bullet.ownerId,
						playerId: r.res.playerId,
						impact: r.res.impact,
					});
				}
				continue;
			}

			// No hit: advance bullet.
			r.bullet.x += r.bullet.vx * dtSec;
			r.bullet.y += r.bullet.vy * dtSec;
		}

		// Cull bullets out of bounds or too old
		for (const [id, bullet] of room.bullets) {
			const meta = this.bulletMeta.get(id);
			const tooOld = meta ? now - meta.bornAt > BULLET_LIFETIME_MS : false;
			const out =
				bullet.x < -50 || bullet.x > MAP_W + 50 || bullet.y < -50 || bullet.y > MAP_H + 50;
			if (tooOld || out) {
				room.bullets.delete(id);
				this.bulletMeta.delete(id);
			}
		}
	}

	private respawn(player: PlayerState): void {
		const spawn = this.randomSpawn();
		player.x = spawn.x;
		player.y = spawn.y;
		player.vx = 0;
		player.vy = 0;
		player.health = RESPAWN_HEALTH;
	}

	private snapshotRoom(room: Room): RoomStateSnapshot {
		const ready: Record<string, boolean> = {};
		for (const [id, v] of room.ready.entries()) ready[id] = Boolean(v);
		return {
			id: room.id,
			state: room.state,
			endsAt: room.endsAt,
			hostId: room.hostId,
			ready,
			map: room.map,
			players: [...room.players.values()],
			bullets: [...room.bullets.values()],
		};
	}

	private randomSpawn(): { x: number; y: number } {
		return {
			x: PLAYER_RADIUS + Math.random() * (MAP_W - 2 * PLAYER_RADIUS),
			y: PLAYER_RADIUS + Math.random() * (MAP_H - 2 * PLAYER_RADIUS),
		};
	}

	private clamp(v: number, min: number, max: number): number {
		return Math.max(min, Math.min(max, v));
	}
}
