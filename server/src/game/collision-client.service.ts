import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type CollisionCheckRequest = {
	bullet: {
		x: number;
		y: number;
		dirX: number;
		dirY: number;
		speed: number;
		dt: number;
		radius?: number;
	};
	players: Array<{ id: string; x: number; y: number; radius: number }>;
	excludePlayerId?: string;
};

export type CollisionCheckResponse = {
	hit: boolean;
	playerId: string | null;
	impact: { x: number; y: number } | null;
	t: number | null;
};

@Injectable()
export class CollisionClientService {
	private readonly baseUrl: string;
	private readonly timeoutMs: number;

	constructor(config: ConfigService) {
		this.baseUrl = config.get<string>('COLLISION_SERVICE_URL') ?? 'http://localhost:8081';
		this.timeoutMs = Number(config.get<string>('COLLISION_SERVICE_TIMEOUT_MS') ?? '25');
	}

	async check(req: CollisionCheckRequest): Promise<CollisionCheckResponse> {
		const url = `${this.baseUrl}/collision/check`;
		const controller = new AbortController();
		const t = setTimeout(() => controller.abort(), this.timeoutMs);

		try {
			const res = await fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(req),
				signal: controller.signal,
			});

			if (!res.ok) {
				return { hit: false, playerId: null, impact: null, t: null };
			}

			const data = (await res.json()) as Partial<CollisionCheckResponse>;
			return {
				hit: Boolean(data.hit),
				playerId: typeof data.playerId === 'string' ? data.playerId : null,
				impact:
					data.impact && typeof data.impact.x === 'number' && typeof data.impact.y === 'number'
						? { x: data.impact.x, y: data.impact.y }
						: null,
				t: typeof data.t === 'number' ? data.t : null,
			};
		} catch {
			return { hit: false, playerId: null, impact: null, t: null };
		} finally {
			clearTimeout(t);
		}
	}
}
