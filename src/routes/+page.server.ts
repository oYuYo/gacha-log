import { formatExpected, formatRank } from '#lib/format.js';
import { judge } from '#lib/luck.js';
import { getDb } from '#lib/server/context.js';
import { requireUserId } from '#lib/server/load.js';
import { listEvents } from '#lib/server/records.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const events = (await listEvents(getDb(), requireUserId(locals))).map((event) => {
		const luck = judge(event.rollCount, event.ssrRatePpm, event.normalSsr);
		return {
			id: event.id,
			gameTitle: event.gameTitle,
			gachaName: event.gachaName,
			startDate: event.startDate,
			endDate: event.endDate,
			rollCount: event.rollCount,
			costYen: event.costYen,
			hits: event.normalSsr,
			expected: luck.expected,
			verdict: luck.verdict,
			rank: formatRank(luck, event.normalSsr)
		};
	});
	const sum = (pick: (event: (typeof events)[number]) => number) =>
		events.reduce((total, event) => total + pick(event), 0);

	return {
		events,
		totals: {
			rollCount: sum((event) => event.rollCount),
			costYen: sum((event) => event.costYen),
			hits: sum((event) => event.hits),
			expected: formatExpected(sum((event) => event.expected))
		}
	};
};
