import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { PlayerModel } from '../database/models/player.model';

@Injectable()
export class PlayersService {
	constructor(@InjectModel(PlayerModel) private readonly players: typeof PlayerModel) {}

	async touchPlayer(playerId: string, displayName?: string): Promise<void> {
		await this.players.upsert({
			id: playerId,
			displayName: displayName ?? null,
			lastSeenAt: new Date(),
		});
	}

	async getById(playerId: string): Promise<PlayerModel | null> {
		return this.players.findByPk(playerId);
	}
}
