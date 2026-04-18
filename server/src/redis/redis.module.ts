import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';
import { RedisService } from './redis.service';

@Module({
	imports: [ConfigModule],
	providers: [
		{
			provide: REDIS_CLIENT,
			inject: [ConfigService],
			useFactory: (config: ConfigService) => {
				const host = config.get<string>('REDIS_HOST', 'localhost');
				const port = Number(config.get<string>('REDIS_PORT', '6379'));
				return new Redis({
					host,
					port,
					lazyConnect: true,
					maxRetriesPerRequest: 1,
				});
			},
		},
		RedisService,
	],
	exports: [REDIS_CLIENT, RedisService],
})
export class RedisModule {}
