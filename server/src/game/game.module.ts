import { Module } from '@nestjs/common';
import { GameGateway } from './game.gateway';
import { GameService } from './game.service';
import { PlayersModule } from '../players/players.module';
import { MatchesModule } from '../matches/matches.module';
import { RedisModule } from '../redis/redis.module';
import { CollisionClientService } from './collision-client.service';

@Module({
	imports: [PlayersModule, MatchesModule, RedisModule],
	providers: [GameService, GameGateway, CollisionClientService],
})
export class GameModule {}
