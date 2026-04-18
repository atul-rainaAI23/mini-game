import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';

@Injectable()
export class RedisService {
	constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

	async setJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
		await this.redis.connect().catch(() => undefined);
		const payload = JSON.stringify(value);
		if (ttlSeconds && ttlSeconds > 0) {
			await this.redis.set(key, payload, 'EX', ttlSeconds);
			return;
		}
		await this.redis.set(key, payload);
	}
}
