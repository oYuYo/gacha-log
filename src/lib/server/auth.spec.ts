import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAuth, shareAuth, type AuthConfig } from './auth.js';
import { isValidSetupCode, SETUP_COOKIE } from './setup-code.js';
import { TestPasskey } from './testing/authenticator.js';
import { createTestDb } from './testing/d1.js';

const ORIGIN = 'https://gacha-log.example.workers.dev';
const CODE = 'a-long-enough-setup-code';
const OPEN = { code: CODE, email: 'Owner@example.com' };
const CLOSED = { code: '', email: '' };

let db: D1Database;
let dispose: () => Promise<void>;

beforeEach(async () => ({ db, dispose } = await createTestDb()));
afterEach(() => dispose());

const createTestAuth = (config: Partial<AuthConfig> = {}) =>
	createAuth({ db, baseURL: ORIGIN, secret: 'test-secret-'.repeat(4), setup: CLOSED, ...config });

let browserCount = 0;

/** Cookie を覚えておくブラウザの代わり。回数の制限が混ざらないよう、IP アドレスを 1 つずつ変える */
class Browser {
	cookies = new Map<string, string>();
	ip = `192.0.2.${++browserCount}`;

	constructor(private setup = OPEN) {}

	async request(path: string, body?: unknown) {
		const auth = createTestAuth({ setup: this.setup });
		const response = await auth.handler(
			new Request(`${ORIGIN}/api/auth${path}`, {
				method: body ? 'POST' : 'GET',
				headers: {
					origin: ORIGIN,
					'content-type': 'application/json',
					'cf-connecting-ip': this.ip,
					cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ')
				},
				body: body ? JSON.stringify(body) : undefined
			})
		);
		for (const cookie of response.headers.getSetCookie()) {
			const [name, ...value] = cookie.split(';')[0].split('=');
			this.cookies.set(name, value.join('='));
		}
		const text = await response.text();
		const isJson = response.headers.get('content-type')?.includes('application/json');
		return { status: response.status, body: text && isJson ? JSON.parse(text) : null };
	}

	enterCode(code = CODE) {
		this.cookies.set(SETUP_COOKIE, code);
		return this;
	}

	async register(passkey: TestPasskey) {
		const options = await this.request('/passkey/generate-register-options');
		if (options.status !== 200) return options;
		return this.request('/passkey/verify-registration', {
			name: 'テスト',
			createSession: true,
			response: passkey.register(options.body.challenge)
		});
	}

	async login(passkey: TestPasskey, options?: { userVerified: boolean }) {
		const { body } = await this.request('/passkey/generate-authenticate-options');
		return this.request('/passkey/verify-authentication', {
			response: passkey.authenticate(body.challenge, options)
		});
	}

	async isLoggedIn() {
		return (await this.request('/get-session')).body !== null;
	}
}

const countUsers = () => db.prepare('SELECT COUNT(*) AS n FROM users').first<number>('n');
const countPasskeys = () => db.prepare('SELECT COUNT(*) AS n FROM passkey').first<number>('n');
const countVerifications = () =>
	db.prepare('SELECT COUNT(*) AS n FROM verification').first<number>('n');

describe('登録', () => {
	it('正しい登録コードがあれば、Passkey を登録してログインできる', async () => {
		const passkey = new TestPasskey(ORIGIN);
		expect((await new Browser().enterCode().register(passkey)).status).toBe(200);
		expect(await db.prepare('SELECT email FROM users').first('email')).toBe('owner@example.com');

		// 登録が終わって設定を消したあとも、ログインできる
		const later = new Browser(CLOSED);
		expect((await later.login(passkey)).status).toBe(200);
		expect((await later.request('/get-session')).body.user.email).toBe('owner@example.com');
	});

	it.each([
		['登録コードがない', new Browser()],
		['登録コードが違う', new Browser().enterCode('wrong-setup-code-000')],
		['設定がない', new Browser(CLOSED).enterCode('')],
		['設定が短すぎる', new Browser({ code: 'short', email: OPEN.email }).enterCode('short')]
	])('%sときは登録できない', async (_, browser) => {
		expect((await browser.register(new TestPasskey(ORIGIN))).status).toBe(403);
		expect(await countUsers()).toBe(0);
	});

	it('すべての Passkey を失っても、登録し直せば同じ利用者になる', async () => {
		await new Browser().enterCode().register(new TestPasskey(ORIGIN));
		expect((await new Browser().enterCode().register(new TestPasskey(ORIGIN))).status).toBe(200);
		expect(await countUsers()).toBe(1);
		expect(await db.prepare('SELECT COUNT(DISTINCT userId) AS n FROM passkey').first('n')).toBe(1);
	});

	it('パスワードでは登録できない', async () => {
		const { status } = await new Browser().request('/sign-up/email', {
			email: 'someone@example.com',
			password: 'password-1234',
			name: 'someone'
		});
		expect(status).toBe(400);
		expect(await countUsers()).toBe(0);
	});
});

describe('ログイン', () => {
	it('本人確認をしていない Passkey を拒否する', async () => {
		const passkey = new TestPasskey(ORIGIN);
		await new Browser().enterCode().register(passkey);
		expect((await new Browser().login(passkey, { userVerified: false })).status).toBe(400);
	});

	it('登録していない Passkey を拒否する', async () => {
		expect((await new Browser().login(new TestPasskey(ORIGIN))).status).toBe(401);
	});
});

describe('ログインを始める回数', () => {
	const START = '/passkey/generate-authenticate-options';

	afterEach(() => vi.useRealTimers());

	it('同じ IP アドレスからは 1 分に 10 回まで。1 分たつと、また始められる', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		const browser = new Browser();
		for (let i = 0; i < 10; i++) expect((await browser.request(START)).status).toBe(200);
		expect((await browser.request(START)).status).toBe(429);
		expect(await countVerifications()).toBe(10);
		expect((await new Browser().request(START)).status).toBe(200);

		vi.setSystemTime(Date.now() + 60_000);
		expect((await browser.request(START)).status).toBe(200);
	});

	it('制限に当たっても、ログイン中の操作は続けられる', async () => {
		const browser = new Browser().enterCode();
		await browser.register(new TestPasskey(ORIGIN));
		for (let i = 0; i < 11; i++) await browser.request(START);
		expect((await browser.request(START)).status).toBe(429);
		expect(await browser.isLoggedIn()).toBe(true);
		expect((await browser.register(new TestPasskey(ORIGIN))).status).toBe(200);
		expect((await browser.request('/sign-out', {})).status).toBe(200);
	});
});

describe('期限切れの一時データ', () => {
	async function setUp(expired: number) {
		const passkey = new TestPasskey(ORIGIN);
		await new Browser().enterCode().register(passkey);
		const add = (id: string, minutes: number) => {
			const date = new Date(Date.now() + minutes * 60_000).toISOString();
			return db
				.prepare('INSERT INTO verification VALUES (?, ?, ?, ?, ?, ?)')
				.bind(id, id, '{}', date, date, date);
		};
		await db.batch([
			add('valid', 1),
			...Array.from({ length: expired }, (_, i) => add(`expired-${i}`, -1))
		]);
		return passkey;
	}

	it('ログインに成功したとき、50 行まで消す。期限内のものは残す', async () => {
		const passkey = await setUp(60);
		expect((await new Browser().login(new TestPasskey(ORIGIN))).status).toBe(401);
		expect(await countVerifications()).toBe(61);

		expect((await new Browser().login(passkey)).status).toBe(200);
		expect(await countVerifications()).toBe(11);
		expect((await new Browser().login(passkey)).status).toBe(200);
		expect(await db.prepare('SELECT id FROM verification').raw()).toEqual([['valid']]);
	});

	it('消すのに失敗しても、ログインできる。理由は記録に残す', async () => {
		const passkey = await setUp(1);
		await db.exec(
			"CREATE TRIGGER refuse BEFORE DELETE ON verification WHEN OLD.id LIKE 'expired-%' BEGIN SELECT RAISE(ABORT, '消せない'); END"
		);
		const warn = vi.spyOn(console, 'warn').mockReturnValue(undefined);
		const browser = new Browser();
		expect((await browser.login(passkey)).status).toBe(200);
		expect(await browser.isLoggedIn()).toBe(true);
		expect(await countVerifications()).toBe(2);
		expect(warn).toHaveBeenCalledOnce();
		warn.mockRestore();
	});
});

describe('Passkey の削除', () => {
	it('最後の 1 つは削除できない', async () => {
		const browser = new Browser().enterCode();
		const first = await browser.register(new TestPasskey(ORIGIN));
		const blocked = await browser.request('/passkey/delete-passkey', { id: first.body.id });
		expect(blocked).toMatchObject({ status: 400, body: { code: 'LAST_PASSKEY' } });

		await browser.register(new TestPasskey(ORIGIN));
		const allowed = await browser.request('/passkey/delete-passkey', { id: first.body.id });
		expect(allowed.status).toBe(200);
	});

	it('ほかの利用者の Passkey は削除できず、その人もログアウトされない', async () => {
		const owner = new Browser().enterCode();
		const passkey = await owner.register(new TestPasskey(ORIGIN));
		const other = new Browser({ code: CODE, email: 'other@example.com' }).enterCode();
		await other.register(new TestPasskey(ORIGIN));
		await other.register(new TestPasskey(ORIGIN));

		const denied = await other.request('/passkey/delete-passkey', { id: passkey.body.id });
		expect(denied.status).toBe(401);
		expect(await countPasskeys()).toBe(3);
		expect(await owner.isLoggedIn()).toBe(true);
	});
});

describe('端末をなくしたとき', () => {
	/** なくした端末と手元の端末で、同じ利用者としてログインした状態を作る */
	async function setUp() {
		const lost = new Browser().enterCode();
		const lostPasskey = await lost.register(new TestPasskey(ORIGIN));
		const mine = new Browser().enterCode();
		await mine.register(new TestPasskey(ORIGIN));
		const other = new Browser({ code: CODE, email: 'other@example.com' }).enterCode();
		await other.register(new TestPasskey(ORIGIN));
		expect(await lost.isLoggedIn()).toBe(true);
		return { lost, lostPasskeyId: lostPasskey.body.id as string, mine, other };
	}

	it('Passkey を削除すると、ほかの端末だけがログアウトされる', async () => {
		const { lost, lostPasskeyId, mine, other } = await setUp();
		const deleted = await mine.request('/passkey/delete-passkey', { id: lostPasskeyId });
		expect(deleted.status).toBe(200);
		expect(await lost.isLoggedIn()).toBe(false);
		expect(await mine.isLoggedIn()).toBe(true);
		expect(await other.isLoggedIn()).toBe(true);
	});

	it('Passkey を残したまま、ほかの端末だけをログアウトできる', async () => {
		const { lost, mine, other } = await setUp();
		expect((await mine.request('/revoke-other-sessions', {})).status).toBe(200);
		expect(await lost.isLoggedIn()).toBe(false);
		expect(await mine.isLoggedIn()).toBe(true);
		expect(await other.isLoggedIn()).toBe(true);
		expect(await countPasskeys()).toBe(3);
	});

	it('ログインから 1 日以上たつと、ログインし直すまで Passkey を追加、削除できない', async () => {
		const passkey = new TestPasskey(ORIGIN);
		await new Browser().enterCode().register(passkey);
		const browser = new Browser(CLOSED);
		await browser.login(passkey);
		const second = await browser.register(new TestPasskey(ORIGIN));
		expect(second.status).toBe(200);

		const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
		await db.prepare('UPDATE session SET createdAt = ?').bind(yesterday).run();
		const stale = { status: 403, body: { code: 'SESSION_NOT_FRESH' } };
		expect(await browser.register(new TestPasskey(ORIGIN))).toMatchObject(stale);
		expect(await browser.request('/passkey/delete-passkey', { id: second.body.id })).toMatchObject(
			stale
		);
		expect(await browser.isLoggedIn()).toBe(true);
		expect(await countPasskeys()).toBe(2);

		await browser.login(passkey);
		expect((await browser.register(new TestPasskey(ORIGIN))).status).toBe(200);
	});
});

describe('画面で使わない API', () => {
	it('ログインしていても使えない', async () => {
		const browser = new Browser().enterCode();
		const passkey = await browser.register(new TestPasskey(ORIGIN));
		expect(await browser.isLoggedIn()).toBe(true);

		const rename = { id: passkey.body.id, name: '別の名前' };
		expect((await browser.request('/passkey/update-passkey', rename)).status).toBe(404);
		expect((await browser.request('/update-user', { name: '別の名前' })).status).toBe(404);
		expect((await browser.request('/list-sessions')).status).toBe(404);
	});
});

describe('Better Auth の準備', () => {
	const headers = new Headers();

	it('起動時の Worker で許されない処理（D1 の読み書き、通信、乱数の生成）をしない', async () => {
		const refuse = () => {
			throw new Error('起動時には使えない');
		};
		const blocked = { prepare: refuse, batch: refuse, exec: refuse, dump: refuse };
		vi.stubGlobal('fetch', refuse);
		vi.stubGlobal('crypto', {
			subtle: crypto.subtle,
			getRandomValues: refuse,
			randomUUID: refuse
		});
		try {
			const auth = createTestAuth({ db: blocked as unknown as D1Database });
			await expect(auth.$context).resolves.toBeDefined();
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('起動時に準備したものを、リクエストでも使う', async () => {
		const create = vi.fn(() => createTestAuth());
		const { getAuth, prepareAuth } = shareAuth(create);
		await prepareAuth();
		expect(await getAuth().api.getSession({ headers })).toBeNull();
		expect(create).toHaveBeenCalledOnce();
	});

	it('起動時の準備に失敗しても、リクエストで作り直して動く。理由は記録に残す', async () => {
		const warn = vi.spyOn(console, 'warn').mockReturnValue(undefined);
		const create = vi
			.fn(() => createTestAuth())
			.mockImplementationOnce(() => createTestAuth({ db: {} as D1Database }));
		const { getAuth, prepareAuth } = shareAuth(create);
		await prepareAuth();
		expect(await getAuth().api.getSession({ headers })).toBeNull();
		expect(await getAuth().api.getSession({ headers })).toBeNull();
		expect(create).toHaveBeenCalledTimes(2);
		expect(warn).toHaveBeenCalledOnce();
		warn.mockRestore();
	});

	it('D1 に必要な列がなければ、最初に使うときに知らせる。確認を省く設定では知らせない', async () => {
		await db.exec('ALTER TABLE passkey DROP COLUMN aaguid');
		await expect(createTestAuth().api.getSession({ headers })).rejects.toThrow('passkey.aaguid');
		const unchecked = createTestAuth({ validateSchema: false });
		expect(await unchecked.api.getSession({ headers })).toBeNull();
	});
});

describe('isValidSetupCode', () => {
	it('完全に一致するときだけ認める', async () => {
		expect(await isValidSetupCode(OPEN, CODE)).toBe(true);
		expect(await isValidSetupCode(OPEN, CODE.slice(0, -1))).toBe(false);
		expect(await isValidSetupCode(OPEN, null)).toBe(false);
	});
});
