const fs = require('fs');
const path = require('path');

function slugify(input) {
	return String(input)
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '');
}

function timestamp() {
	const d = new Date();
	const pad = (n) => String(n).padStart(2, '0');
	return (
		String(d.getFullYear()) +
		pad(d.getMonth() + 1) +
		pad(d.getDate()) +
		'_' +
		pad(d.getHours()) +
		pad(d.getMinutes()) +
		pad(d.getSeconds())
	);
}

const name = process.argv.slice(2).join(' ');
if (!name) {
	console.error('Usage: npm run db:migration:create -- <name>');
	process.exit(1);
}

const fileName = `${timestamp()}_${slugify(name)}.sql`;
const migrationsDir = path.resolve(__dirname, '..', 'migrations');
fs.mkdirSync(migrationsDir, { recursive: true });

const fullPath = path.join(migrationsDir, fileName);
if (fs.existsSync(fullPath)) {
	console.error(`Migration already exists: ${fullPath}`);
	process.exit(1);
}

const template = `-- +umzug up\n\n-- Write your UP migration SQL here\n\n-- +umzug down\n\n-- Write your DOWN migration SQL here\n`;
fs.writeFileSync(fullPath, template, 'utf8');

console.log(`Created migration: migrations/${fileName}`);
