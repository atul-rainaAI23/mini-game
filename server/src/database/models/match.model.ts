import {
	Column,
	CreatedAt,
	DataType,
	Default,
	HasMany,
	Model,
	PrimaryKey,
	Table,
	UpdatedAt,
} from 'sequelize-typescript';
import type { Optional } from 'sequelize';
import { MatchPlayerModel } from './matchPlayer.model';

export interface MatchAttributes {
	id: string;
	roomId: string;
	endedAt: Date;
	winnerPlayerId: string | null;
	createdAt: Date;
	updatedAt: Date;
}

export type MatchCreationAttributes = Optional<
	MatchAttributes,
	'id' | 'winnerPlayerId' | 'createdAt' | 'updatedAt'
>;

@Table({
	tableName: 'matches',
	timestamps: true,
})
export class MatchModel extends Model<MatchAttributes, MatchCreationAttributes> {
	@PrimaryKey
	@Default(DataType.UUIDV4)
	@Column({ type: DataType.UUID })
	declare id: string;

	@Column({ type: DataType.STRING, allowNull: false })
	declare roomId: string;

	@Column({ type: DataType.DATE, allowNull: false })
	declare endedAt: Date;

	@Column({ type: DataType.STRING, allowNull: true })
	declare winnerPlayerId: string | null;

	@HasMany(() => MatchPlayerModel)
	declare players?: MatchPlayerModel[];

	@CreatedAt
	declare createdAt: Date;

	@UpdatedAt
	declare updatedAt: Date;
}
