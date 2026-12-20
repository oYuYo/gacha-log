import { readdir, readFile } from 'node:fs/promises';
import { Miniflare } from 'miniflare';

/** テスト用に、本番と同じ定義の空の D1 を作る */
export async function createTestDb() {
	const miniflare = new Miniflare({
		workers: [
			{
				config: {
					name: 'test',
					compatibilityDate: '2026-12-01',
					env: { DB: { type: 'd1', id: 'test' } },
					manifest: {
						mainModule: 'index.mjs',
						modulesRoot: '/',
						modules: { 'index.mjs': { type: 'esm', contents: 'export default {}' } }
					}
				}
			}
		]
	});
	const db = (await miniflare.getD1Database('DB')) as unknown as D1Database;

	const dir = new URL('../../../../migrations/', import.meta.url);
	for (const file of (await readdir(dir)).sort()) {
		const sql = (await readFile(new URL(file, dir), 'utf8')).replace(/^\s*--.*$/gm, '');
		const statements = sql.split(';').filter((statement) => statement.trim());
		await db.batch(statements.map((statement) => db.prepare(statement)));
	}
	return { db, dispose: () => miniflare.dispose() };
}

export async function addUser(db: D1Database, id: string) {
	await db
		.prepare(
			`INSERT INTO users (id, name, email, emailVerified, createdAt, updatedAt)
			VALUES (?, ?, ?, 0, '2026-01-01', '2026-01-01')`
		)
		.bind(id, id, `${id}@example.com`)
		.run();
}
