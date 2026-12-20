/** 画面とサーバーの両方で使う記録の型 */

export type SsrSource = 'normal' | 'guaranteed';

export interface SsrInput {
	name: string;
	quantity: number;
	isPickup: boolean;
	source: SsrSource;
}

export interface RollInput {
	rolledOn: string;
	rollCount: number;
	costYen: number;
	ssr: SsrInput[];
}

export interface Roll extends RollInput {
	id: string;
}

export interface GachaEventInput {
	gameTitle: string;
	gachaName: string;
	startDate: string;
	endDate: string;
	ssrRatePpm: number;
	pickupRatePpm: number | null;
	memo: string;
}

export interface GachaEvent extends GachaEventInput {
	id: string;
}

/** 引いた記録から集計した値。通常排出には天井・交換を含めない */
export interface Totals {
	rollCount: number;
	costYen: number;
	normalSsr: number;
	normalPickup: number;
	guaranteedSsr: number;
}
