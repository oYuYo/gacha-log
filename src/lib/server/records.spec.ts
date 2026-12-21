import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GachaEventInput, RollInput } from '../types.js';
import * as records from './records.js';
import { addUser, createTestDb } from './testing/d1.js';

const event: GachaEventInput = {
	gameTitle: '星降る航路',
	gachaName: '蒼海の歌姫',
	startDate: '2026-12-01',
	endDate: '2026-12-21',
	ssrRatePpm: 30_000,
	pickupRatePpm: 7_000,
	memo: ''
};

const roll: RollInput = {
	rolledOn: '2026-12-01',
	rollCount: 100,
	costYen: 10_000,
	ssr: [
		{ name: 'セイラ', quantity: 1, isPickup: true, source: 'normal' },
		{ name: 'ガルド', quantity: 2, isPickup: false, source: 'normal' },
		{ name: 'セイラ', quantity: 1, isPickup: true, source: 'guaranteed' }
	]
};

let db: D1Database;
let dispose: () => Promise<void>;

beforeEach(async () => {
	({ db, dispose } = await createTestDb());
	await addUser(db, 'me');
	await addUser(db, 'other');
});
afterEach(() => dispose());

describe('集計', () => {
	it('開催ごとに合計し、天井・交換を通常排出に含めない', async () => {
		const id = await records.createEvent(db, 'me', event);
		await records.createRoll(db, 'me', id, roll);
		await records.createRoll(db, 'me', id, { ...roll, rolledOn: '2026-12-08', ssr: [] });

		const totals = {
			rollCount: 200,
			costYen: 20_000,
			normalSsr: 3,
			normalPickup: 1,
			guaranteedSsr: 1
		};
		expect(await records.listEvents(db, 'me')).toEqual([{ id, ...event, ...totals }]);
		expect(records.sumRolls(await records.listRolls(db, 'me', id))).toEqual(totals);
	});

	it('まだ引いていない開催は 0 として返す', async () => {
		await records.createEvent(db, 'me', event);
		expect(await records.listEvents(db, 'me')).toMatchObject([{ rollCount: 0, normalSsr: 0 }]);
	});
});

describe('引いた記録', () => {
	it('入力した順に SSR を返し、修正すると置き換える', async () => {
		const eventId = await records.createEvent(db, 'me', event);
		const rollId = (await records.createRoll(db, 'me', eventId, roll))!;
		expect(await records.listRolls(db, 'me', eventId)).toEqual([{ id: rollId, ...roll }]);

		const changed = { ...roll, rollCount: 50, ssr: [roll.ssr[1]] };
		expect(await records.updateRoll(db, 'me', eventId, rollId, changed)).toBe(true);
		expect(await records.listRolls(db, 'me', eventId)).toEqual([{ id: rollId, ...changed }]);
	});

	it('SSR の保存に失敗したら、引いた記録も残さない', async () => {
		const eventId = await records.createEvent(db, 'me', event);
		const broken = { ...roll, ssr: [{ ...roll.ssr[0], quantity: 0 }] };
		await expect(records.createRoll(db, 'me', eventId, broken)).rejects.toThrow();
		expect(await records.listRolls(db, 'me', eventId)).toEqual([]);
	});

	it('開催を削除すると一緒に消える', async () => {
		const eventId = await records.createEvent(db, 'me', event);
		await records.createRoll(db, 'me', eventId, roll);
		expect(await records.deleteEvent(db, 'me', eventId)).toBe(true);
		expect(await db.prepare('SELECT COUNT(*) AS n FROM ssr_results').first('n')).toBe(0);
	});
});

describe('他の人の記録', () => {
	it('取得、追加、更新、削除ができない', async () => {
		const eventId = await records.createEvent(db, 'me', event);
		const rollId = (await records.createRoll(db, 'me', eventId, roll))!;

		expect(await records.listEvents(db, 'other')).toEqual([]);
		expect(await records.getEvent(db, 'other', eventId)).toBeNull();
		expect(await records.listRolls(db, 'other', eventId)).toEqual([]);

		expect(await records.updateEvent(db, 'other', eventId, { ...event, memo: 'x' })).toBe(false);
		expect(await records.createRoll(db, 'other', eventId, roll)).toBeNull();
		expect(await records.updateRoll(db, 'other', eventId, rollId, { ...roll, ssr: [] })).toBe(
			false
		);
		expect(await records.deleteRoll(db, 'other', eventId, rollId)).toBe(false);
		expect(await records.deleteEvent(db, 'other', eventId)).toBe(false);

		expect(await records.getEvent(db, 'me', eventId)).toEqual({ id: eventId, ...event });
		expect(await records.listRolls(db, 'me', eventId)).toEqual([{ id: rollId, ...roll }]);
	});

	it('自分の開催の ID を使っても、他の人の引いた記録は変更できない', async () => {
		const eventId = await records.createEvent(db, 'me', event);
		const rollId = (await records.createRoll(db, 'me', eventId, roll))!;
		const otherEventId = await records.createEvent(db, 'other', event);

		expect(await records.deleteRoll(db, 'other', otherEventId, rollId)).toBe(false);
		expect(await records.updateRoll(db, 'other', otherEventId, rollId, roll)).toBe(false);
		expect(await records.listRolls(db, 'me', eventId)).toHaveLength(1);
	});
});
