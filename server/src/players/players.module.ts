import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { PlayerModel } from '../database/models/player.model';
import { PlayersService } from './players.service';

@Module({
	imports: [SequelizeModule.forFeature([PlayerModel])],
	providers: [PlayersService],
	exports: [PlayersService],
})
export class PlayersModule {}
