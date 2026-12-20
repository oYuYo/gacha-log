import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'gacha-log',
		compatibilityDate: '2026-12-17',
		compatibilityFlags: ['nodejs_compat'],
		observability: { enabled: true },
		env: {
			// 本番の D1 を作成したら、その ID に書き換える（今の値はローカル専用）
			DB: bindings.d1({ name: 'gacha-log', id: '11111111-1111-4111-8111-111111111111' }),
			BETTER_AUTH_URL: bindings.secret(),
			BETTER_AUTH_SECRET: bindings.secret()
			// SETUP_CODE と SETUP_EMAIL は登録するときだけ設定するため、ここには書かない
		}
	}
});
