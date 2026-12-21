import { fail, redirect } from '@sveltejs/kit';
import { setupConfig } from '#lib/server/context.js';
import { isSetupOpen, isValidSetupCode, SETUP_COOKIE } from '#lib/server/setup-code.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	// ログイン中の Passkey の追加は、管理画面で行う
	if (locals.user) redirect(303, '/settings/passkeys');
	return {
		open: isSetupOpen(setupConfig),
		verified: await isValidSetupCode(setupConfig, cookies.get(SETUP_COOKIE))
	};
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const code = String((await request.formData()).get('code') ?? '').trim();
		if (!(await isValidSetupCode(setupConfig, code))) {
			return fail(400, { message: '登録コードが違います' });
		}
		// URL やログに残らないよう、登録が終わるまで Cookie で持つ
		cookies.set(SETUP_COOKIE, code, {
			path: '/',
			httpOnly: true,
			sameSite: 'strict',
			maxAge: 10 * 60
		});
	}
};
