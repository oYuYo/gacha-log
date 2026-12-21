import { fail, redirect } from '@sveltejs/kit';
import { getDb } from '#lib/server/context.js';
import { notFound, requireEvent, requireUserId } from '#lib/server/load.js';
import { deleteEvent, listEvents, updateEvent } from '#lib/server/records.js';
import { parseGachaEvent } from '#lib/server/validation.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const event = await requireEvent(locals, params.id);
	const events = await listEvents(getDb(), requireUserId(locals));
	return { event, gameTitles: [...new Set(events.map((e) => e.gameTitle))] };
};

export const actions: Actions = {
	save: async ({ request, locals, params }) => {
		const userId = requireUserId(locals);
		const input = parseGachaEvent(await request.formData());
		if (!input.ok) return fail(400, { errors: input.errors });
		if (!(await updateEvent(getDb(), userId, params.id, input.value))) notFound();
		redirect(303, `/gacha-events/${params.id}`);
	},
	delete: async ({ locals, params }) => {
		if (!(await deleteEvent(getDb(), requireUserId(locals), params.id))) notFound();
		redirect(303, '/');
	}
};
