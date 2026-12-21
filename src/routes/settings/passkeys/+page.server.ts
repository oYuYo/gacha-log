import { getAuth } from '#lib/server/context.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ request }) => {
	const passkeys = await getAuth().api.listPasskeys({ headers: request.headers });
	return {
		passkeys: passkeys.map(({ id, name, createdAt }) => ({
			id,
			name: name || '名前なし',
			createdAt
		}))
	};
};
