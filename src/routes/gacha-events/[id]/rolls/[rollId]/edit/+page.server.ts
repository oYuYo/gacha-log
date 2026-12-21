import { fail, redirect } from '@sveltejs/kit';
import { getDb } from '#lib/server/context.js';
import { notFound, requireEvent, requireUserId } from '#lib/server/load.js';
import { deleteRoll, listRolls, updateRoll } from '#lib/server/records.js';
import { parseRoll } from '#lib/server/validation.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const event = await requireEvent(locals, params.id);
	const rolls = await listRolls(getDb(), requireUserId(locals), event.id);
	return {
		event,
		roll: rolls.find((roll) => roll.id === params.rollId) ?? notFound(),
		ssrNames: [...new Set(rolls.flatMap((roll) => roll.ssr.map((ssr) => ssr.name)))]
	};
};

export const actions: Actions = {
	save: async ({ request, locals, params }) => {
		const userId = requireUserId(locals);
		const input = parseRoll(await request.formData());
		if (!input.ok) return fail(400, { errors: input.errors });
		if (!(await updateRoll(getDb(), userId, params.id, params.rollId, input.value))) notFound();
		redirect(303, `/gacha-events/${params.id}`);
	},
	delete: async ({ locals, params }) => {
		const deleted = await deleteRoll(getDb(), requireUserId(locals), params.id, params.rollId);
		if (!deleted) notFound();
		redirect(303, `/gacha-events/${params.id}`);
	}
};
