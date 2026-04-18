import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
	imports: [
		SequelizeModule.forRootAsync({
			imports: [ConfigModule],
			inject: [ConfigService],
			useFactory: (config: ConfigService) => ({
				dialect: 'postgres',
				host: config.get<string>('DB_HOST', 'localhost'),
				port: Number(config.get<string>('DB_PORT', '5433')),
				database: config.get<string>('DB_NAME', 'minimalitia'),
				username: config.get<string>('DB_USER', 'minimalitia'),
				password: config.get<string>('DB_PASS', 'minimalitia'),
				autoLoadModels: true,
				synchronize: config.get<string>('DB_SYNC', 'false') === 'true',
				logging: false,
			}),
		}),
	],
})
export class DatabaseModule {}
