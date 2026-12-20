import { describe, expect, it } from 'vitest';
import { binomial, distributionBars, judge } from './luck.js';

describe('judge', () => {
	it.each([
		{ rolls: 200, rate: 30_000, hits: 8, verdict: 'up', probability: 0.254 },
		{ rolls: 150, rate: 20_000, hits: 1, verdict: 'down', probability: 0.196 },
		{ rolls: 90, rate: 30_000, hits: 5, verdict: 'up', probability: 0.134 }
	])('$rolls 連 $hits 枚は $verdict', ({ rolls, rate, hits, verdict, probability }) => {
		const luck = judge(rolls, rate, hits);
		expect(luck.verdict).toBe(verdict);
		expect(luck.probability).toBeCloseTo(probability, 3);
	});

	it('期待枚数と同じなら期待どおり', () => {
		expect(judge(60, 50_000, 3)).toEqual({ expected: 3, verdict: 'even', probability: 1 });
	});

	it('よくある程度のずれは期待どおり', () => {
		expect(judge(100, 30_000, 4).verdict).toBe('up');
		expect(judge(10, 30_000, 0).verdict).toBe('even');
	});

	it('まだ引いていなければ判定しない', () => {
		expect(judge(0, 30_000, 0).verdict).toBe('none');
	});

	it('排出率 100% でも計算できる', () => {
		expect(judge(10, 1_000_000, 10).verdict).toBe('even');
		expect(judge(10, 1_000_000, 9)).toMatchObject({ verdict: 'down', probability: 0 });
	});
});

describe('binomial', () => {
	it.each([
		[200, 30_000],
		[100_000, 30_000]
	])('%i 回でも確率の合計が 1 になる', (n, rate) => {
		expect(binomial(n, rate).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
	});
});

describe('distributionBars', () => {
	it('実際の枚数が離れていても範囲に含める', () => {
		const counts = distributionBars(100, 10_000, 12).map((bar) => bar.count);
		expect(counts[0]).toBe(0);
		expect(counts.at(-1)).toBe(12);
	});
});
