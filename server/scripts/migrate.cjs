const path = require('path');

require('dotenv').config({
	path: path.resolve(__dirname, '..', '.env'),
});

const { Sequelize } = require('sequelize');
const { Umzug, SequelizeStorage } = require('umzug');

function env(name, fallback) {
	return process.env[name] ?? fallback;
}

function createSequelize() {
	return new Sequelize({
		dialect: 'postgres',
		host: env('DB_HOST', 'localhost'),
		port: Number(env('DB_PORT', '5432')),
		database: env('DB_NAME', 'minimalitia'),
		username: env('DB_USER', 'minimalitia'),
		password: env('DB_PASS', 'minimalitia'),
		logging: false,
	});
}

function createUmzug(sequelize) {
	return new Umzug({
		migrations: {
			glob: path.resolve(__dirname, '..', 'migrations', '*.{cjs,sql}'),
			resolve: ({ name, path: migrationPath, context }) => {
				if (migrationPath.endsWith('.cjs')) {
					// Default CommonJS migration
					// eslint-disable-next-line global-require, import/no-dynamic-require
					const mod = require(migrationPath);
					return { name, up: mod.up, down: mod.down };
				}
				if (migrationPath.endsWith('.sql')) {
					const fs = require('fs');
					const sql = fs.readFileSync(migrationPath, 'utf8');
					const upMarker = /^--\s*\+umzug\s+up\s*$/im;
					const downMarker = /^--\s*\+umzug\s+down\s*$/im;
					const upIndex = sql.search(upMarker);
					const downIndex = sql.search(downMarker);
					if (upIndex === -1 || downIndex === -1 || downIndex <= upIndex) {
						throw new Error(
							`Invalid SQL migration format in ${name}. Expected "-- +umzug up" then "-- +umzug down" markers.`,
						);
					}
					const upSql = sql.slice(upIndex).split(downMarker)[0].replace(upMarker, '').trim();
					const downSql = sql.slice(downIndex).replace(downMarker, '').trim();

					const exec = async (statement) => {
						if (!statement) return;
						// context is QueryInterface; use its sequelize instance
						await context.sequelize.query(statement);
					};

					return {
						name,
						up: async () => exec(upSql),
						down: async () => exec(downSql),
					};
				}
				throw new Error(`Unsupported migration extension: ${migrationPath}`);
			},
		},
		context: sequelize.getQueryInterface(),
		storage: new SequelizeStorage({ sequelize }),
		logger: console,
	});
}

async function main() {
	const command = process.argv[2] || 'status';
	const sequelize = createSequelize();
	const umzug = createUmzug(sequelize);

	try {
		await sequelize.authenticate();

		if (command === 'up') {
			await umzug.up();
			console.log('Migrations applied');
			return;
		}

		if (command === 'down') {
			await umzug.down({ step: 1 });
			console.log('Rolled back 1 migration');
			return;
		}

		if (command === 'status') {
			const executed = await umzug.executed();
			const pending = await umzug.pending();
			console.log(`Executed: ${executed.length}`);
			console.log(`Pending: ${pending.length}`);
			if (pending.length) {
				console.log('Pending migrations:');
				for (const m of pending) console.log(`- ${m.name}`);
			}
			return;
		}

		console.error(`Unknown command: ${command}`);
		process.exitCode = 2;
	} finally {
		await sequelize.close().catch(() => undefined);
	}
}

main().catch((err) => {
	console.error(err);
	process.exitCode = 1;
});
