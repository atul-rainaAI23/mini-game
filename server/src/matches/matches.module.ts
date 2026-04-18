import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { MatchModel } from '../database/models/match.model';
import { MatchPlayerModel } from '../database/models/matchPlayer.model';
import { MatchesService } from './matches.service';

@Module({
	imports: [SequelizeModule.forFeature([MatchModel, MatchPlayerModel])],
	providers: [MatchesService],
	exports: [MatchesService],
})
export class MatchesModule {}
