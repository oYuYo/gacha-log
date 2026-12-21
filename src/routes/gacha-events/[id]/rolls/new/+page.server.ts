import { fail, redirect } from '@sveltejs/kit';
import { todayInJapan } from '#lib/format.js';
import { getDb } from '#lib/server/context.js';
import { notFound, requireEvent, requireUserId } from '#lib/server/load.js';
import { createRoll, listRolls } from '#lib/server/records.js';
import { parseRoll } from '#lib/server/validation.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const event = await requireEvent(locals, params.id);
	const rolls = await listRolls(getDb(), requireUserId(locals), event.id);
	const today = todayInJapan();
	return {
		event,
		ssrNames: [...new Set(rolls.flatMap((roll) => roll.ssr.map((ssr) => ssr.name)))],
		// 終わった開催を後から記録するときは、終了日を初期値にする
		defaultDate: today > event.endDate ? event.endDate : today
	};
};

export const actions: Actions = {
	default: async ({ request, locals, params }) => {
		const userId = requireUserId(locals);
		const input = parseRoll(await request.formData());
		if (!input.ok) return fail(400, { errors: input.errors });
		if (!(await createRoll(getDb(), userId, params.id, input.value))) notFound();
		redirect(303, `/gacha-events/${params.id}`);
	}
};
