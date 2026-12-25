/** Worker の環境（D1 と設定値）を、アプリの各部品につなぐ。 */
import { env } from 'cloudflare:workers';
import { dev } from '$app/env';
import { BETTER_AUTH_SECRET, BETTER_AUTH_URL, SETUP_CODE, SETUP_EMAIL } from '$app/env/private';
import { createAuth, shareAuth } from './auth.js';
import type { SetupConfig } from './setup-code.js';

export const getDb = () => env.DB;

export const setupConfig: SetupConfig = { code: SETUP_CODE, email: SETUP_EMAIL };

/** ビルド中は D1 がないため、最初に使うときに作る */
export const { getAuth, prepareAuth } = shareAuth(() =>
	createAuth({
		db: env.DB,
		baseURL: BETTER_AUTH_URL,
		secret: BETTER_AUTH_SECRET,
		setup: setupConfig,
		// 本番では、最初のリクエストの CPU 時間を減らすため省く。D1 への適用漏れはデプロイの手順で防ぐ
		validateSchema: dev
	})
);
