/** ログイン方法を知っているのは、このファイルとログイン関連の画面だけにする。 */
import { passkey } from '@better-auth/passkey';
import { betterAuth, type AuthContext } from 'better-auth';
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from 'better-auth/api';
import { isValidSetupCode, SETUP_COOKIE, type SetupConfig } from './setup-code.js';

export interface AuthConfig {
	db: D1Database;
	baseURL: string;
	secret: string;
	setup: SetupConfig;
	/** 最初に使うとき、必要なテーブルと列が D1 にそろっているかを確認する */
	validateSchema?: boolean;
}

/**
 * ログインした直後だけ許可する操作。なくした端末に残ったログイン状態で、Passkey を変更されないようにする。
 * 登録は、requireSession: false にすると Better Auth 標準の確認が働かないため、ここで確認する。
 */
const FRESH_LOGIN_PATHS = ['/passkey/generate-register-options', '/passkey/delete-passkey'];

/** D1 は削除も書き込みに数えるため、1 回に消す行数を限る */
const EXPIRED_VERIFICATION_LIMIT = 50;

async function deleteExpiredVerifications(adapter: AuthContext['adapter']) {
	try {
		const expired = await adapter.findMany<{ id: string }>({
			model: 'verification',
			where: [{ field: 'expiresAt', operator: 'lt', value: new Date() }],
			limit: EXPIRED_VERIFICATION_LIMIT,
			select: ['id']
		});
		if (expired.length === 0) return;
		await adapter.deleteMany({
			model: 'verification',
			where: [{ field: 'id', operator: 'in', value: expired.map(({ id }) => id) }]
		});
	} catch (error) {
		// 掃除に失敗しても、ログインは成功させる
		console.warn('期限切れの一時データを消せませんでした', error);
	}
}

export function createAuth({ db, baseURL, secret, setup, validateSchema = true }: AuthConfig) {
	const { hostname, origin } = new URL(baseURL);
	const email = setup.email.trim().toLowerCase();

	return betterAuth({
		database: db,
		baseURL,
		secret,
		telemetry: { enabled: false },
		// このサイトの画面では使わない API
		disabledPaths: ['/passkey/update-passkey', '/update-user', '/list-sessions'],
		rateLimit: {
			enabled: true,
			customRules: { '/passkey/generate-authenticate-options': { window: 60, max: 10 } }
		},
		user: { modelName: 'users' },
		advanced: {
			database: { generateId: 'uuid', validateSchema },
			ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] }
		},
		hooks: {
			before: createAuthMiddleware(async (ctx) => {
				if (!FRESH_LOGIN_PATHS.includes(ctx.path)) return;
				const session = await getSessionFromCtx(ctx);
				if (!session) return;
				const age = Date.now() - new Date(session.session.createdAt).getTime();
				if (age >= ctx.context.sessionConfig.freshAge * 1000) {
					throw new APIError('FORBIDDEN', {
						code: 'SESSION_NOT_FRESH',
						message: 'ログインし直してください'
					});
				}
				if (ctx.path !== '/passkey/delete-passkey') return;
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
			}),
			after: createAuthMiddleware(async (ctx) => {
				if (isAPIError(ctx.context.returned)) return;
				if (ctx.path === '/passkey/verify-authentication') {
					await deleteExpiredVerifications(ctx.context.adapter);
					return;
				}
				if (ctx.path !== '/passkey/delete-passkey') return;
				// Passkey を削除しても、その端末のログイン状態は残る。ほかの端末をすべてログアウトさせる
				const session = await getSessionFromCtx(ctx);
				if (!session) return;
				await ctx.context.adapter.deleteMany({
					model: 'session',
					where: [
						{ field: 'userId', value: session.user.id },
						{ field: 'token', operator: 'ne', value: session.session.token }
					]
				});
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

/**
 * 作った Better Auth を使い回す。
 * prepareAuth は Worker の起動時に呼び、最初のリクエストの CPU 時間を減らす。
 * 起動時は D1 の読み書きや乱数の生成が許されない。失敗したら捨てて、次に使うときに作り直す。
 */
export function shareAuth(create: () => Auth) {
	let auth: Auth | undefined;
	let startupError: unknown;

	function getAuth() {
		if (startupError) {
			// 起動時のログは本番の記録に残らないため、リクエストの中で書き出す
			console.warn('Better Auth を起動時に準備できなかったため、作り直します', startupError);
			startupError = undefined;
		}
		return (auth ??= create());
	}

	async function prepareAuth() {
		try {
			await getAuth().$context;
		} catch (error) {
			auth = undefined;
			startupError = error;
		}
	}

	return { getAuth, prepareAuth };
}
