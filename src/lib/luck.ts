/** 引いた回数と公表排出率から、結果がどのくらい珍しいかを求める。 */

export const PPM = 1_000_000;

/** この確率以上で起こる結果は「期待どおり」とみなす */
const ORDINARY = 0.4;

export type Verdict = 'up' | 'down' | 'even' | 'none';

export interface Luck {
	/** 期待枚数 */
	expected: number;
	verdict: Verdict;
	/** 同じかそれ以上に偏った結果が出る確率。up と down のときだけ意味を持つ */
	probability: number;
}

/** 二項分布で、n 回中ちょうど k 回当たる確率を k = 0..n の順に返す */
export function binomial(n: number, ratePpm: number): Float64Array {
	const result = new Float64Array(n + 1);
	const p = ratePpm / PPM;
	if (p >= 1) {
		result[n] = 1;
		return result;
	}
	// 回数が多いと (1-p)^n が 0 に丸められるため、対数で計算する
	const ratio = Math.log(p) - Math.log1p(-p);
	let log = n * Math.log1p(-p);
	result[0] = Math.exp(log);
	for (let k = 1; k <= n; k++) {
		log += Math.log((n - k + 1) / k) + ratio;
		result[k] = Math.exp(log);
	}
	return result;
}

/**
 * @param rolls 引いた回数
 * @param ratePpm 公表排出率（100 万分率）
 * @param hits 通常排出の枚数。天井・交換で入手した分は含めない
 */
export function judge(rolls: number, ratePpm: number, hits: number): Luck {
	const expected = (rolls * ratePpm) / PPM;
	if (rolls === 0) return { expected, verdict: 'none', probability: 1 };

	// 小数の誤差を避けるため、整数のまま比べる
	const diff = hits * PPM - rolls * ratePpm;
	if (diff === 0) return { expected, verdict: 'even', probability: 1 };

	const distribution = binomial(rolls, ratePpm);
	const tail = diff > 0 ? distribution.subarray(hits) : distribution.subarray(0, hits + 1);
	const probability = Math.min(
		1,
		tail.reduce((sum, p) => sum + p, 0)
	);

	if (probability >= ORDINARY) return { expected, verdict: 'even', probability };
	return { expected, verdict: diff > 0 ? 'up' : 'down', probability };
}

export interface Bar {
	count: number;
	probability: number;
}

/** 分布グラフに描く範囲。期待枚数の前後と、実際の枚数を必ず含める */
export function distributionBars(rolls: number, ratePpm: number, hits: number): Bar[] {
	if (rolls === 0) return [];
	const p = ratePpm / PPM;
	const mean = rolls * p;
	const spread = 3.5 * Math.sqrt(mean * (1 - p)) + 1;
	const from = Math.max(0, Math.min(hits, Math.floor(mean - spread)));
	const to = Math.min(rolls, Math.max(hits, Math.ceil(mean + spread)));
	const distribution = binomial(rolls, ratePpm);
	return Array.from({ length: to - from + 1 }, (_, i) => ({
		count: from + i,
		probability: distribution[from + i]
	}));
}
