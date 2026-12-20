import { building } from '$app/env';
import { defineEnvVars } from '@sveltejs/kit/env';
import * as v from 'valibot';

const url = v.pipe(v.string(), v.url());
const secret = v.pipe(v.string(), v.minLength(32));

export const variables = defineEnvVars({
	BETTER_AUTH_URL: {
		description: 'サイトの URL。Passkey もこの URL に結び付く',
		schema: building ? v.optional(v.string(), '') : url
	},
	BETTER_AUTH_SECRET: {
		description: 'Cookie の署名などに使う秘密の値',
		schema: building ? v.optional(v.string(), '') : secret
	},
	SETUP_CODE: {
		description: '登録コード。Passkey を登録するときだけ設定する',
		schema: v.optional(v.string(), '')
	},
	SETUP_EMAIL: {
		description: '登録する利用者のメールアドレス。Passkey を登録するときだけ設定する',
		schema: v.optional(v.string(), '')
	}
});
