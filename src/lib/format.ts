import { PPM, type Luck, type Verdict } from './luck.js';

const integer = new Intl.NumberFormat('ja-JP');

export const formatNumber = (value: number) => integer.format(value);
export const formatYen = (value: number) => `¥${integer.format(value)}`;

/** YYYY-MM-DD を YYYY/MM/DD にする */
export const formatDate = (date: string) => date.replaceAll('-', '/');
export const formatPeriod = (start: string, end: string) =>
	`${formatDate(start)} - ${formatDate(end)}`;

/** 100 万分率を % の数値にする。30000 → "3"、7000 → "0.7" */
export const ppmToPercent = (ppm: number) => String(ppm / 10_000);

/** 公表値の表示。3% は "3.0%"、0.75% は "0.75%" */
export function formatRate(ppm: number): string {
	const text = ppmToPercent(ppm);
	return `${text.includes('.') ? text : `${text}.0`}%`;
}

/** 実績の表示。まだ引いていなければ "-" */
export const formatActualRate = (hits: number, rolls: number) =>
	rolls === 0 ? '-' : `${((hits / rolls) * 100).toFixed(1)}%`;

export const formatExpected = (expected: number) => expected.toFixed(1);

export const verdictLabel: Record<Verdict, string> = {
	up: '上振れ',
	down: '下振れ',
	even: '期待どおり',
	none: '記録なし'
};

function formatProbability(probability: number): string {
	const percent = probability * 100;
	if (percent < 0.1) return '0.1%未満';
	return percent < 1 ? `約${percent.toFixed(1)}%` : `約${Math.round(percent)}%`;
}

/** 「上位 約25%」など、珍しさの説明 */
export function formatRank(luck: Luck, hits: number): string {
	if (luck.verdict === 'none') return '';
	if (luck.verdict === 'up') return `上位 ${formatProbability(luck.probability)}`;
	if (luck.verdict === 'down') return `下位 ${formatProbability(luck.probability)}`;
	const diff = (hits - luck.expected).toFixed(1);
	return Number(diff) === 0 ? '差 0枚' : `差 ${Number(diff) > 0 ? '+' : ''}${diff}枚`;
}

/** 日本時間の今日を YYYY-MM-DD で返す */
export function todayInJapan(now = new Date()): string {
	return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** "0.7" のような % の入力を 100 万分率の整数にする。小数の誤差を避けるため文字列のまま処理する */
export function percentToPpm(input: string): number | undefined {
	const match = /^(\d{1,3})(?:\.(\d{1,4}))?$/.exec(input.trim());
	if (!match) return undefined;
	const ppm = Number(match[1]) * 10_000 + Number((match[2] ?? '').padEnd(4, '0'));
	return ppm <= PPM ? ppm : undefined;
}
