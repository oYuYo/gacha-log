/** ログイン方法を知っているのは、このファイルとログイン関連の画面だけにする。 */
import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import { isValidSetupCode, SETUP_COOKIE, type SetupConfig } from './setup-code.js';

export interface AuthConfig {
	db: D1Database;
	baseURL: string;
	secret: string;
	setup: SetupConfig;
}

export function createAuth({ db, baseURL, secret, setup }: AuthConfig) {
	const { hostname, origin } = new URL(baseURL);
	const email = setup.email.trim().toLowerCase();

	return betterAuth({
		database: db,
		baseURL,
		secret,
		telemetry: { enabled: false },
		user: { modelName: 'users' },
		advanced: {
			database: { generateId: 'uuid' },
			ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] }
		},
		hooks: {
			before: createAuthMiddleware(async (ctx) => {
				if (ctx.path !== '/passkey/delete-passkey') return;
				const session = await getSessionFromCtx(ctx);
				if (!session) return;
				const count = await ctx.context.adapter.count({
					model: 'passkey',
					where: [{ field: 'userId', value: session.user.id }]
				});
				if (count <= 1) {
					throw new APIError('BAD_REQUEST', {
						code: 'LAST_PASSKEY',
						message: '最後のPasskeyは削除できません'
					});
				}
			})
		},
		plugins: [
			passkey({
				rpID: hostname,
				rpName: 'ガチャ記録',
				origin,
				// 本人確認（指紋、顔、PIN）を必須にして、Passkey だけで 2 要素にする
				authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
				registration: {
					requireSession: false,
					// ログインしていない人の登録。登録コードを確認できたときだけ許可する
					async resolveUser({ ctx }) {
						if (!(await isValidSetupCode(setup, ctx.getCookie(SETUP_COOKIE)))) {
							throw new APIError('FORBIDDEN', { message: '登録コードを確認できませんでした' });
						}
						const existing = await ctx.context.internalAdapter.findUserByEmail(email);
						return { id: existing?.user.id ?? crypto.randomUUID(), name: email };
					},
					// 利用者は、Passkey の検証に成功してから作る
					async afterVerification({ ctx, user }) {
						if (await ctx.context.internalAdapter.findUserById(user.id)) return;
						if (!(await isValidSetupCode(setup, ctx.getCookie(SETUP_COOKIE)))) {
							throw new APIError('FORBIDDEN', { message: '登録コードを確認できませんでした' });
						}
						const existing = await ctx.context.internalAdapter.findUserByEmail(email);
						const owner =
							existing?.user ??
							(await ctx.context.internalAdapter.createUser(
								{ email, name: email, emailVerified: false },
								{ method: 'passkey' }
							));
						return { userId: owner.id };
					}
				}
			})
		]
	});
}

export type Auth = ReturnType<typeof createAuth>;
