export type RoomState = 'waiting' | 'playing' | 'ended';

export type MapId = 'desert' | 'city' | 'forest' | 'warehouse';

export interface PlayerState {
	/** Socket id */
	id: string;
	x: number;
	y: number;
	vx: number;
	vy: number;
	health: number;
	score: number;
}

export interface BulletState {
	id: string;
	x: number;
	y: number;
	vx: number;
	vy: number;
	ownerId: string;
}

export interface RoomStateSnapshot {
	id: string;
	state: RoomState;
	endsAt: number | null;
	hostId: string | null;
	ready: Record<string, boolean>;
	map: MapId | null;
	players: PlayerState[];
	bullets: BulletState[];
}

export interface BulletHitEvent {
	roomId: string;
	bulletId: string;
	shooterId: string;
	playerId: string;
	impact: { x: number; y: number };
}

export interface Room {
	id: string;
	state: RoomState;
	hostId: string | null;
	ready: Map<string, boolean>;
	map: MapId | null;
	players: Map<string, PlayerState>;
	bullets: Map<string, BulletState>;
	endsAt: number | null;
}

export interface JoinGameResponse {
	roomId: string;
	playerId: string;
	hostId?: string | null;
}

export interface CreateRoomResponse {
	roomId: string;
	playerId: string;
	hostId: string;
}

export interface JoinRoomPayload {
	roomId: string;
}

export interface ReadyPayload {
	ready: boolean;
}

export interface SelectMapPayload {
	map: MapId;
}

export interface MovePayload {
	/** -1..1 */
	dx: number;
	/** -1..1 */
	dy: number;
}

export interface ShootPayload {
	/** normalized direction */
	dirX: number;
	/** normalized direction */
	dirY: number;
}
