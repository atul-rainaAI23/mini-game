import {
	ConnectedSocket,
	MessageBody,
	SubscribeMessage,
	WebSocketGateway,
	WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { GAME_TICK_MS } from './game.constants';
import { GameService } from './game.service';
import type {
	CreateRoomResponse,
	JoinGameResponse,
	JoinRoomPayload,
	MovePayload,
	ReadyPayload,
	SelectMapPayload,
	ShootPayload,
} from './game.types';
import { PlayersService } from '../players/players.service';
import { MatchesService } from '../matches/matches.service';
import { RedisService } from '../redis/redis.service';

@WebSocketGateway({
	cors: {
		origin: '*',
		credentials: false,
	},
})
export class GameGateway {
	@WebSocketServer()
	server!: Server;

	private tickHandle: NodeJS.Timeout | null = null;
	private tickRunning = false;

	constructor(
		private readonly game: GameService,
		private readonly players: PlayersService,
		private readonly matches: MatchesService,
		private readonly redis: RedisService,
	) {}

	onModuleInit() {
		// Start the authoritative game loop once the gateway is ready.
		this.tickHandle = setInterval(() => {
			void this.runTick();
		}, GAME_TICK_MS);
	}

	private async runTick(): Promise<void> {
		if (this.tickRunning) return;
		this.tickRunning = true;
		try {
			const updates = await this.game.tick(Date.now());
			for (const u of updates) {
				for (const eventName of u.events) {
					if (eventName === 'gameEnd') {
						void this.matches.recordFromSnapshot(u.snapshot).catch(() => undefined);
					}
					this.server.to(u.roomId).emit(eventName, { roomId: u.roomId });
				}
				for (const hit of u.hits) {
					this.server.to(u.roomId).emit('bulletHit', hit);
				}
				void this.redis.setJson(`room:${u.roomId}:state`, u.snapshot, 10).catch(() => undefined);
				this.server.to(u.roomId).emit('gameState', u.snapshot);
			}
		} finally {
			this.tickRunning = false;
		}
	}

	onModuleDestroy() {
		if (this.tickHandle) clearInterval(this.tickHandle);
	}

	handleConnection(client: Socket) {
		client.emit('connected', { playerId: client.id });
	}

	handleDisconnect(client: Socket) {
		this.game.handleDisconnect(client.id);
	}

	@SubscribeMessage('joinGame')
	async handleJoin(@ConnectedSocket() client: Socket): Promise<JoinGameResponse> {
		await this.players.touchPlayer(client.id);
		const res = this.game.createOrJoinRoom(client.id);
		client.join(res.roomId);
		client.emit('joined', res);
		client.to(res.roomId).emit('playerJoined', { playerId: res.playerId });
		// Send an immediate state snapshot for UI
		client.emit('gameState', this.game.getSnapshot(res.roomId));
		return res;
	}

	@SubscribeMessage('createRoom')
	async handleCreateRoom(@ConnectedSocket() client: Socket): Promise<CreateRoomResponse> {
		await this.players.touchPlayer(client.id);
		const res = this.game.createRoom(client.id);
		client.join(res.roomId);
		client.emit('joined', res);
		client.emit('gameState', this.game.getSnapshot(res.roomId));
		return res;
	}

	@SubscribeMessage('joinRoom')
	async handleJoinRoom(
		@ConnectedSocket() client: Socket,
		@MessageBody() payload: JoinRoomPayload,
	): Promise<JoinGameResponse> {
		await this.players.touchPlayer(client.id);
		const res = this.game.joinRoom(client.id, payload);
		client.join(res.roomId);
		client.emit('joined', res);
		client.to(res.roomId).emit('playerJoined', { playerId: res.playerId });
		this.server.to(res.roomId).emit('gameState', this.game.getSnapshot(res.roomId));
		return res;
	}

	@SubscribeMessage('ready')
	handleReady(@ConnectedSocket() client: Socket, @MessageBody() payload: ReadyPayload) {
		try {
			const snapshot = this.game.setReady(client.id, payload);
			this.server.to(snapshot.id).emit('gameState', snapshot);
			this.server.to(snapshot.id).emit('roomUpdated', { roomId: snapshot.id });
			return { ok: true };
		} catch (e) {
			return { ok: false, error: (e as Error).message };
		}
	}

	@SubscribeMessage('selectMap')
	handleSelectMap(@ConnectedSocket() client: Socket, @MessageBody() payload: SelectMapPayload) {
		try {
			const snapshot = this.game.selectMap(client.id, payload);
			this.server.to(snapshot.id).emit('gameState', snapshot);
			this.server.to(snapshot.id).emit('mapSelected', { roomId: snapshot.id, map: snapshot.map });
			return { ok: true };
		} catch (e) {
			return { ok: false, error: (e as Error).message };
		}
	}

	@SubscribeMessage('startGame')
	handleStartGame(@ConnectedSocket() client: Socket) {
		try {
			const snapshot = this.game.startGame(client.id);
			this.server.to(snapshot.id).emit('gameState', snapshot);
			this.server.to(snapshot.id).emit('gameStart', { roomId: snapshot.id, map: snapshot.map });
			return { ok: true };
		} catch (e) {
			return { ok: false, error: (e as Error).message };
		}
	}

	@SubscribeMessage('move')
	handleMove(@ConnectedSocket() client: Socket, @MessageBody() payload: MovePayload) {
		this.game.setMoveInput(client.id, payload);
		return { ok: true };
	}

	@SubscribeMessage('shoot')
	handleShoot(@ConnectedSocket() client: Socket, @MessageBody() payload: ShootPayload) {
		this.game.shoot(client.id, payload);
		return { ok: true };
	}

}
