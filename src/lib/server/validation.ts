import * as v from 'valibot';
import { percentToPpm } from '../format.js';
import type { GachaEventInput, RollInput } from '../types.js';

/** 項目名ごとのエラー文。項目に結び付かないものは form に入れる */
export type FieldErrors = Record<string, string>;
export type Result<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

const MAX_COUNT = 100_000;
const MAX_YEN = 100_000_000;
const MAX_SSR_ROWS = 100;

const text = (label: string, max: number) =>
	v.pipe(
		v.string(`${label}を入力してください`),
		v.trim(),
		v.nonEmpty(`${label}を入力してください`),
		v.maxLength(max, `${label}は${max}文字以内で入力してください`)
	);

const date = (label: string) =>
	v.pipe(
		v.string(`${label}を入力してください`),
		v.regex(/^\d{4}-\d{2}-\d{2}$/, `${label}を入力してください`),
		// 2026-02-30 のような存在しない日付を拒否する
		v.check((value) => {
			const parsed = new Date(`${value}T00:00:00Z`);
			return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
		}, `${label}に正しい日付を入力してください`)
	);

const integer = (label: string, min: number, max: number) => {
	const range = `${label}は${min.toLocaleString('ja-JP')}から${max.toLocaleString('ja-JP')}までの整数で入力してください`;
	return v.pipe(
		v.string(range),
		v.trim(),
		v.regex(/^\d{1,10}$/, range),
		v.transform(Number),
		v.minValue(min, range),
		v.maxValue(max, range)
	);
};

const rate = (label: string) =>
	v.pipe(
		v.string(),
		v.rawTransform(({ dataset, addIssue, NEVER }) => {
			const ppm = percentToPpm(dataset.value);
			if (!ppm) {
				addIssue({
					message: `${label}は0より大きく100以下の数値で、小数は4桁までで入力してください`
				});
				return NEVER;
			}
			return ppm;
		})
	);

const eventSchema = v.pipe(
	v.object({
		gameTitle: text('ゲームタイトル', 100),
		gachaName: text('ガチャ名', 100),
		startDate: date('開始日'),
		endDate: date('終了日'),
		ssrRatePpm: rate('SSR排出率'),
		pickupRatePpm: v.union([
			v.pipe(
				v.string(),
				v.trim(),
				v.literal(''),
				v.transform(() => null)
			),
			rate('ピックアップ排出率')
		]),
		memo: v.pipe(v.string(), v.trim(), v.maxLength(2000, 'メモは2000文字以内で入力してください'))
	}),
	v.forward(
		v.partialCheck(
			[['startDate'], ['endDate']],
			({ startDate, endDate }) => endDate >= startDate,
			'終了日は開始日以降にしてください'
		),
		['endDate']
	),
	v.forward(
		v.partialCheck(
			[['ssrRatePpm'], ['pickupRatePpm']],
			({ ssrRatePpm, pickupRatePpm }) => pickupRatePpm === null || pickupRatePpm <= ssrRatePpm,
			'ピックアップ排出率はSSR排出率以下にしてください'
		),
		['pickupRatePpm']
	)
);

const ssrSchema = v.object({
	name: text('SSRの名前', 100),
	quantity: integer('枚数', 1, MAX_COUNT),
	isPickup: v.pipe(
		v.picklist(['pickup', 'other'], '種類を選んでください'),
		v.transform((kind) => kind === 'pickup')
	),
	source: v.picklist(['normal', 'guaranteed'], '入手方法を選んでください')
});

const rollSchema = v.pipe(
	v.object({
		rolledOn: date('引いた日'),
		rollCount: integer('引いた回数', 1, MAX_COUNT),
		costYen: integer('課金額', 0, MAX_YEN),
		ssr: v.pipe(
			v.array(ssrSchema),
			v.maxLength(MAX_SSR_ROWS, `SSRは${MAX_SSR_ROWS}行以内で入力してください`)
		)
	}),
	v.forward(
		v.partialCheck(
			[['rollCount'], ['ssr']],
			({ rollCount, ssr }) =>
				ssr.reduce((sum, r) => sum + (r.source === 'normal' ? r.quantity : 0), 0) <= rollCount,
			'通常排出のSSR枚数が、引いた回数を超えています'
		),
		['ssr']
	)
);

function run<S extends v.GenericSchema>(schema: S, input: unknown): Result<v.InferOutput<S>> {
	const result = v.safeParse(schema, input);
	if (result.success) return { ok: true, value: result.output };
	const errors: FieldErrors = {};
	// 入力欄の name と同じ形（例: ssr.0.name）のキーにする
	for (const issue of result.issues) errors[v.getDotPath(issue) ?? 'form'] ??= issue.message;
	return { ok: false, errors };
}

export const parseGachaEvent = (form: FormData): Result<GachaEventInput> =>
	run(eventSchema, {
		gameTitle: form.get('gameTitle'),
		gachaName: form.get('gachaName'),
		startDate: form.get('startDate'),
		endDate: form.get('endDate'),
		ssrRatePpm: form.get('ssrRatePpm'),
		pickupRatePpm: form.get('pickupRatePpm') ?? '',
		memo: form.get('memo') ?? ''
	});

export const parseRoll = (form: FormData): Result<RollInput> => {
	const column = (name: string) => form.getAll(name);
	const quantities = column('ssrQuantity');
	const kinds = column('ssrKind');
	const sources = column('ssrSource');
	return run(rollSchema, {
		rolledOn: form.get('rolledOn'),
		rollCount: form.get('rollCount'),
		costYen: form.get('costYen'),
		ssr: column('ssrName').map((name, i) => ({
			name,
			quantity: quantities[i],
			isPickup: kinds[i],
			source: sources[i]
		}))
	});
};
