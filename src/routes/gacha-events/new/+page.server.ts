import { fail, redirect } from '@sveltejs/kit';
import { getDb } from '#lib/server/context.js';
import { requireUserId } from '#lib/server/load.js';
import { createEvent, listEvents } from '#lib/server/records.js';
import { parseGachaEvent } from '#lib/server/validation.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const events = await listEvents(getDb(), requireUserId(locals));
	return { gameTitles: [...new Set(events.map((event) => event.gameTitle))] };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const userId = requireUserId(locals);
		const input = parseGachaEvent(await request.formData());
		if (!input.ok) return fail(400, { errors: input.errors });
		const id = await createEvent(getDb(), userId, input.value);
		redirect(303, `/gacha-events/${id}`);
	}
};
