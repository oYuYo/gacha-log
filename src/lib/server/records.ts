/**
 * 記録の読み書き。記録に関する SQL はこのファイルだけに書く。
 * すべての関数が userId を受け取り、本人の記録だけを対象にする。
 */
import type { GachaEvent, GachaEventInput, Roll, RollInput, SsrSource, Totals } from '../types.js';

interface EventRow {
	id: string;
	game_title: string;
	gacha_name: string;
	start_date: string;
	end_date: string;
	ssr_rate_ppm: number;
	pickup_rate_ppm: number | null;
	memo: string;
}

interface RollRow {
	id: string;
	rolled_on: string;
	roll_count: number;
	cost_yen: number;
}

interface SsrRow {
	roll_id: string;
	name: string;
	quantity: number;
	is_pickup: number;
	source: SsrSource;
}

const EVENT_COLUMNS =
	'e.id, e.game_title, e.gacha_name, e.start_date, e.end_date, e.ssr_rate_ppm, e.pickup_rate_ppm, e.memo';

const toEvent = (row: EventRow): GachaEvent => ({
	id: row.id,
	gameTitle: row.game_title,
	gachaName: row.gacha_name,
	startDate: row.start_date,
	endDate: row.end_date,
	ssrRatePpm: row.ssr_rate_ppm,
	pickupRatePpm: row.pickup_rate_ppm,
	memo: row.memo
});

function toRolls(rolls: RollRow[], ssr: SsrRow[]): Roll[] {
	const byRoll = Map.groupBy(ssr, (row) => row.roll_id);
	return rolls.map((row) => ({
		id: row.id,
		rolledOn: row.rolled_on,
		rollCount: row.roll_count,
		costYen: row.cost_yen,
		ssr: (byRoll.get(row.id) ?? []).map((s) => ({
			name: s.name,
			quantity: s.quantity,
			isPickup: s.is_pickup === 1,
			source: s.source
		}))
	}));
}

export async function listEvents(db: D1Database, userId: string): Promise<(GachaEvent & Totals)[]> {
	// rolls と ssr_results を同時に結合すると回数が重複して数えられるため、別々に集計する
	const { results } = await db
		.prepare(
			`SELECT ${EVENT_COLUMNS},
				COALESCE(r.roll_count, 0) AS roll_count,
				COALESCE(r.cost_yen, 0) AS cost_yen,
				COALESCE(s.normal_ssr, 0) AS normal_ssr,
				COALESCE(s.normal_pickup, 0) AS normal_pickup,
				COALESCE(s.guaranteed_ssr, 0) AS guaranteed_ssr
			FROM gacha_events e
			LEFT JOIN (
				SELECT r.gacha_event_id, SUM(r.roll_count) AS roll_count, SUM(r.cost_yen) AS cost_yen
				FROM rolls r JOIN gacha_events e ON e.id = r.gacha_event_id
				WHERE e.user_id = ?1
				GROUP BY r.gacha_event_id
			) r ON r.gacha_event_id = e.id
			LEFT JOIN (
				SELECT r.gacha_event_id,
					SUM(CASE WHEN s.source = 'normal' THEN s.quantity ELSE 0 END) AS normal_ssr,
					SUM(CASE WHEN s.source = 'normal' AND s.is_pickup = 1 THEN s.quantity ELSE 0 END) AS normal_pickup,
					SUM(CASE WHEN s.source = 'guaranteed' THEN s.quantity ELSE 0 END) AS guaranteed_ssr
				FROM ssr_results s
				JOIN rolls r ON r.id = s.roll_id
				JOIN gacha_events e ON e.id = r.gacha_event_id
				WHERE e.user_id = ?1
				GROUP BY r.gacha_event_id
			) s ON s.gacha_event_id = e.id
			WHERE e.user_id = ?1
			ORDER BY e.start_date DESC, e.created_at DESC`
		)
		.bind(userId)
		.all<
			EventRow & {
				roll_count: number;
				cost_yen: number;
				normal_ssr: number;
				normal_pickup: number;
				guaranteed_ssr: number;
			}
		>();
	return results.map((row) => ({
		...toEvent(row),
		rollCount: row.roll_count,
		costYen: row.cost_yen,
		normalSsr: row.normal_ssr,
		normalPickup: row.normal_pickup,
		guaranteedSsr: row.guaranteed_ssr
	}));
}

export async function getEvent(
	db: D1Database,
	userId: string,
	eventId: string
): Promise<GachaEvent | null> {
	const row = await db
		.prepare(`SELECT ${EVENT_COLUMNS} FROM gacha_events e WHERE e.id = ? AND e.user_id = ?`)
		.bind(eventId, userId)
		.first<EventRow>();
	return row && toEvent(row);
}

/** 引いた記録を日付順に返す */
export async function listRolls(db: D1Database, userId: string, eventId: string): Promise<Roll[]> {
	const owned = `FROM rolls r JOIN gacha_events e ON e.id = r.gacha_event_id`;
	const [rolls, ssr] = await db.batch([
		db
			.prepare(
				`SELECT r.id, r.rolled_on, r.roll_count, r.cost_yen ${owned}
				WHERE e.id = ? AND e.user_id = ? ORDER BY r.rolled_on, r.created_at`
			)
			.bind(eventId, userId),
		db
			.prepare(
				`SELECT s.roll_id, s.name, s.quantity, s.is_pickup, s.source ${owned}
				JOIN ssr_results s ON s.roll_id = r.id
				WHERE e.id = ? AND e.user_id = ? ORDER BY s.rowid`
			)
			.bind(eventId, userId)
	]);
	return toRolls(rolls.results as RollRow[], ssr.results as SsrRow[]);
}

export function sumRolls(rolls: Roll[]): Totals {
	const totals = { rollCount: 0, costYen: 0, normalSsr: 0, normalPickup: 0, guaranteedSsr: 0 };
	for (const roll of rolls) {
		totals.rollCount += roll.rollCount;
		totals.costYen += roll.costYen;
		for (const ssr of roll.ssr) {
			if (ssr.source === 'guaranteed') totals.guaranteedSsr += ssr.quantity;
			else {
				totals.normalSsr += ssr.quantity;
				if (ssr.isPickup) totals.normalPickup += ssr.quantity;
			}
		}
	}
	return totals;
}

export async function createEvent(
	db: D1Database,
	userId: string,
	input: GachaEventInput
): Promise<string> {
	const id = crypto.randomUUID();
	const now = new Date().toISOString();
	await db
		.prepare(
			`INSERT INTO gacha_events (id, user_id, game_title, gacha_name, start_date, end_date,
				ssr_rate_ppm, pickup_rate_ppm, memo, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
		)
		.bind(
			id,
			userId,
			input.gameTitle,
			input.gachaName,
			input.startDate,
			input.endDate,
			input.ssrRatePpm,
			input.pickupRatePpm,
			input.memo,
			now,
			now
		)
		.run();
	return id;
}

/** 更新や削除の関数は、対象が本人の記録でなければ何もせず false を返す */
export async function updateEvent(
	db: D1Database,
	userId: string,
	eventId: string,
	input: GachaEventInput
): Promise<boolean> {
	const { meta } = await db
		.prepare(
			`UPDATE gacha_events SET game_title = ?, gacha_name = ?, start_date = ?, end_date = ?,
				ssr_rate_ppm = ?, pickup_rate_ppm = ?, memo = ?, updated_at = ?
			WHERE id = ? AND user_id = ?`
		)
		.bind(
			input.gameTitle,
			input.gachaName,
			input.startDate,
			input.endDate,
			input.ssrRatePpm,
			input.pickupRatePpm,
			input.memo,
			new Date().toISOString(),
			eventId,
			userId
		)
		.run();
	return meta.changes > 0;
}

export async function deleteEvent(
	db: D1Database,
	userId: string,
	eventId: string
): Promise<boolean> {
	const { results } = await db
		.prepare('DELETE FROM gacha_events WHERE id = ? AND user_id = ? RETURNING id')
		.bind(eventId, userId)
		.all();
	return results.length > 0;
}

const OWNED_ROLL = `SELECT r.id FROM rolls r JOIN gacha_events e ON e.id = r.gacha_event_id
	WHERE r.id = ? AND e.id = ? AND e.user_id = ?`;

/** SSR を 1 文でまとめて追加する。行数が多くても 1 リクエストのクエリ数の上限に触れない */
function insertSsr(
	db: D1Database,
	userId: string,
	eventId: string,
	rollId: string,
	ssr: RollInput['ssr']
): D1PreparedStatement {
	const rows = ssr.map((s) => ({ id: crypto.randomUUID(), ...s, isPickup: s.isPickup ? 1 : 0 }));
	return db
		.prepare(
			`INSERT INTO ssr_results (id, roll_id, name, quantity, is_pickup, source)
			SELECT j.value ->> 'id', owned.id, j.value ->> 'name', j.value ->> 'quantity',
				j.value ->> 'isPickup', j.value ->> 'source'
			FROM (${OWNED_ROLL}) owned, json_each(?) j
			ORDER BY j.key`
		)
		.bind(rollId, eventId, userId, JSON.stringify(rows));
}

export async function createRoll(
	db: D1Database,
	userId: string,
	eventId: string,
	input: RollInput
): Promise<string | null> {
	const id = crypto.randomUUID();
	const [inserted] = await db.batch([
		db
			.prepare(
				`INSERT INTO rolls (id, gacha_event_id, rolled_on, roll_count, cost_yen, created_at)
				SELECT ?, e.id, ?, ?, ?, ? FROM gacha_events e WHERE e.id = ? AND e.user_id = ?
				RETURNING id`
			)
			.bind(
				id,
				input.rolledOn,
				input.rollCount,
				input.costYen,
				new Date().toISOString(),
				eventId,
				userId
			),
		insertSsr(db, userId, eventId, id, input.ssr)
	]);
	return inserted.results.length > 0 ? id : null;
}

export async function updateRoll(
	db: D1Database,
	userId: string,
	eventId: string,
	rollId: string,
	input: RollInput
): Promise<boolean> {
	const [updated] = await db.batch([
		db
			.prepare(
				`UPDATE rolls SET rolled_on = ?, roll_count = ?, cost_yen = ?
				WHERE id IN (${OWNED_ROLL}) RETURNING id`
			)
			.bind(input.rolledOn, input.rollCount, input.costYen, rollId, eventId, userId),
		db
			.prepare(`DELETE FROM ssr_results WHERE roll_id IN (${OWNED_ROLL})`)
			.bind(rollId, eventId, userId),
		insertSsr(db, userId, eventId, rollId, input.ssr)
	]);
	return updated.results.length > 0;
}

export async function deleteRoll(
	db: D1Database,
	userId: string,
	eventId: string,
	rollId: string
): Promise<boolean> {
	const { results } = await db
		.prepare(`DELETE FROM rolls WHERE id IN (${OWNED_ROLL}) RETURNING id`)
		.bind(rollId, eventId, userId)
		.all();
	return results.length > 0;
}
