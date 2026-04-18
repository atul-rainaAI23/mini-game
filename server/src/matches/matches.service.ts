import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { MatchModel } from '../database/models/match.model';
import { MatchPlayerModel } from '../database/models/matchPlayer.model';
import type { PlayerState, RoomStateSnapshot } from '../game/game.types';

@Injectable()
export class MatchesService {
	constructor(
		@InjectModel(MatchModel) private readonly matches: typeof MatchModel,
		@InjectModel(MatchPlayerModel) private readonly matchPlayers: typeof MatchPlayerModel,
	) {}

	async recordMatch(roomId: string, players: PlayerState[]): Promise<string> {
		const winner = this.findWinner(players);
		const match = await this.matches.create({
			roomId,
			endedAt: new Date(),
			winnerPlayerId: winner?.id ?? null,
		});

		await this.matchPlayers.bulkCreate(
			players.map((p) => ({
				matchId: match.id,
				playerId: p.id,
				score: p.score,
			})),
		);

		return match.id;
		console.log("match id ________",match.id)
	}


	async recordFromSnapshot(snapshot: RoomStateSnapshot): Promise<string> {
		return this.recordMatch(snapshot.id, snapshot.players);
	}

	private findWinner(players: PlayerState[]): PlayerState | undefined {
		return [...players].sort((a, b) => b.score - a.score)[0];
	}
}
