import {
	BelongsTo,
	Column,
	DataType,
	ForeignKey,
	Model,
	PrimaryKey,
	Table,
} from 'sequelize-typescript';
import type { Optional } from 'sequelize';
import { MatchModel } from './match.model';
import { PlayerModel } from './player.model';

export interface MatchPlayerAttributes {
	matchId: string;
	playerId: string;
	score: number;
}

export type MatchPlayerCreationAttributes = Optional<MatchPlayerAttributes, 'score'>;

@Table({
	tableName: 'match_players',
	timestamps: false,
})
export class MatchPlayerModel extends Model<MatchPlayerAttributes, MatchPlayerCreationAttributes> {
	@PrimaryKey
	@ForeignKey(() => MatchModel)
	@Column({ type: DataType.UUID })
	declare matchId: string;

	@PrimaryKey
	@ForeignKey(() => PlayerModel)
	@Column({ type: DataType.STRING })
	declare playerId: string;

	@Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
	declare score: number;

	@BelongsTo(() => MatchModel)
	declare match?: MatchModel;

	@BelongsTo(() => PlayerModel)
	declare player?: PlayerModel;
}
