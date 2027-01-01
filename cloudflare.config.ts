import { bindings, defineConfig } from 'cf/config';

const PRODUCTION_DB = { name: 'gacha-log-d1', id: '5c3349f0-31bd-4018-aab0-05218336b368' };
/** PC の中だけで使う仮の ID。ローカルのデータは ID ごとに保存されるため、変えると空に戻る */
const LOCAL_DB = { name: 'gacha-log-local', id: '11111111-1111-4111-8111-111111111111' };

export default defineConfig(({ mode }) => ({
	worker: {
		name: 'gacha-log',
		compatibilityDate: '2026-12-17',
		compatibilityFlags: ['nodejs_compat'],
		observability: { enabled: true },
		// 版ごとの URL は使わない。Passkey が結び付かず、ログインできない
		previewUrls: false,
		env: {
			DB: bindings.d1(mode === 'production' ? PRODUCTION_DB : LOCAL_DB),
			BETTER_AUTH_URL: bindings.secret(),
			BETTER_AUTH_SECRET: bindings.secret()
			// SETUP_CODE と SETUP_EMAIL は登録するときだけ設定するため、ここには書かない
		}
	}
}));
