import { describe, expect, it } from 'vitest';
import { parseGachaEvent, parseRoll } from './validation.js';

function form(fields: Record<string, string | string[]>): FormData {
	const data = new FormData();
	for (const [name, values] of Object.entries(fields)) {
		for (const value of [values].flat()) data.append(name, value);
	}
	return data;
}

const event = {
	gameTitle: ' 星降る航路 ',
	gachaName: '蒼海の歌姫',
	startDate: '2026-12-01',
	endDate: '2026-12-21',
	ssrRatePpm: '3',
	pickupRatePpm: '0.7',
	memo: ''
};

const roll = {
	rolledOn: '2026-12-01',
	rollCount: '10',
	costYen: '0',
	ssrName: ['セイラ', 'ノエル'],
	ssrQuantity: ['1', '2'],
	ssrKind: ['pickup', 'other'],
	ssrSource: ['guaranteed', 'normal']
};

describe('parseGachaEvent', () => {
	it('排出率を 100 万分率の整数にする', () => {
		expect(parseGachaEvent(form(event))).toMatchObject({
			ok: true,
			value: { gameTitle: '星降る航路', ssrRatePpm: 30_000, pickupRatePpm: 7_000 }
		});
	});

	it('ピックアップ排出率は空欄でもよい', () => {
		expect(parseGachaEvent(form({ ...event, pickupRatePpm: '' }))).toMatchObject({
			ok: true,
			value: { pickupRatePpm: null }
		});
	});

	it.each([
		['gameTitle', '  '],
		['startDate', '2026-02-30'],
		['endDate', '2026-11-30'],
		['ssrRatePpm', '0'],
		['ssrRatePpm', '100.1'],
		['ssrRatePpm', 'abc'],
		['pickupRatePpm', '3.1'],
		['pickupRatePpm', '-1']
	])('%s が「%s」なら、その項目のエラーになる', (field, value) => {
		const result = parseGachaEvent(form({ ...event, [field]: value }));
		expect(result.ok ? [] : Object.keys(result.errors)).toEqual([field]);
	});
});

describe('parseRoll', () => {
	it('0 回は記録できない', () => {
		const result = parseRoll(form({ rolledOn: '2026-12-01', rollCount: '0', costYen: '0' }));
		expect(result.ok ? [] : Object.keys(result.errors)).toEqual(['rollCount']);
	});

	it('SSR の行をまとめる', () => {
		expect(parseRoll(form(roll))).toEqual({
			ok: true,
			value: {
				rolledOn: '2026-12-01',
				rollCount: 10,
				costYen: 0,
				ssr: [
					{ name: 'セイラ', quantity: 1, isPickup: true, source: 'guaranteed' },
					{ name: 'ノエル', quantity: 2, isPickup: false, source: 'normal' }
				]
			}
		});
	});

	it.each([
		['rollCount', '100001', 'rollCount'],
		['rollCount', '1.5', 'rollCount'],
		['costYen', '-1', 'costYen'],
		['costYen', '', 'costYen'],
		['rollCount', '1', 'ssr'],
		['ssrName', ['セイラ', ''], 'ssr.1.name'],
		['ssrQuantity', ['0', '1'], 'ssr.0.quantity'],
		['ssrSource', ['unknown', 'normal'], 'ssr.0.source']
	])('%s が「%s」なら %s のエラーになる', (field, value, key) => {
		const result = parseRoll(form({ ...roll, [field]: value }));
		expect(result.ok ? [] : Object.keys(result.errors)).toEqual([key]);
	});
});
