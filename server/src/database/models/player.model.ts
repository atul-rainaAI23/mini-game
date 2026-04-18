import {
	Column,
	CreatedAt,
	DataType,
	Model,
	PrimaryKey,
	Table,
	UpdatedAt,
} from 'sequelize-typescript';
import type { Optional } from 'sequelize';

export interface PlayerAttributes {
	id: string;
	displayName: string | null;
	lastSeenAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
}

export type PlayerCreationAttributes = Optional<
	PlayerAttributes,
	'displayName' | 'lastSeenAt' | 'createdAt' | 'updatedAt'
>;

@Table({
	tableName: 'players',
	timestamps: true,
})
export class PlayerModel extends Model<PlayerAttributes, PlayerCreationAttributes> {
	@PrimaryKey
	@Column({ type: DataType.STRING })
	declare id: string;

	@Column({ type: DataType.STRING, allowNull: true })
	declare displayName: string | null;

	@Column({ type: DataType.DATE, allowNull: true })
	declare lastSeenAt: Date | null;

	@CreatedAt
	declare createdAt: Date;

	@UpdatedAt
	declare updatedAt: Date;
}
