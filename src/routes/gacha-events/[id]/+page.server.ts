import { distributionBars, judge } from '#lib/luck.js';
import { getDb } from '#lib/server/context.js';
import { requireEvent, requireUserId } from '#lib/server/load.js';
import { listRolls, sumRolls } from '#lib/server/records.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const event = await requireEvent(locals, params.id);
	const rolls = await listRolls(getDb(), requireUserId(locals), event.id);
	const totals = sumRolls(rolls);
	return {
		event,
		rolls,
		totals,
		ssrLuck: judge(totals.rollCount, event.ssrRatePpm, totals.normalSsr),
		bars: distributionBars(totals.rollCount, event.ssrRatePpm, totals.normalSsr),
		pickupLuck:
			event.pickupRatePpm === null
				? null
				: judge(totals.rollCount, event.pickupRatePpm, totals.normalPickup)
	};
};
