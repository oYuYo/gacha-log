import type { RequestEvent } from '@sveltejs/kit';
import { expect, it, vi } from 'vitest';
import { handle } from './hooks.server.js';

const ORIGIN = 'https://gacha-log.example.workers.dev';

vi.mock('#lib/server/context.js', () => ({
	getAuth: () => ({
		options: { baseURL: ORIGIN },
		api: { getSession: async () => ({ user: { id: 'owner', email: 'owner@example.com' } }) }
	}),
	prepareAuth: async () => undefined
}));

it.each(['/', '/gacha-events/1', '/settings/passkeys'])(
	'ログイン中の画面 %s を、ブラウザに保存させない',
	async (path) => {
		const headers = new Headers();
		const event = {
			url: new URL(path, ORIGIN),
			request: new Request(new URL(path, ORIGIN)),
			locals: { user: null },
			setHeaders: (values: Record<string, string>) => {
				for (const [name, value] of Object.entries(values)) headers.set(name, value);
			}
		} as unknown as RequestEvent;
		const response = await handle({ event, resolve: async () => new Response('画面') });
		expect(await response.text()).toBe('画面');
		expect(headers.get('cache-control')).toBe('private, no-store');
	}
);
