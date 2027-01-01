import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { building } from '$app/env';
import { getAuth, prepareAuth } from '#lib/server/context.js';

/** ログインしていない人が見られる画面。ここにないものは、すべてログインを求める */
const PUBLIC_PATHS = new Set(['/login', '/setup']);

/** Worker の起動時に 1 回だけ動く */
export const init: ServerInit = async () => {
	if (!building) await prepareAuth();
};

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	if (building) return resolve(event);

	const auth = getAuth();
	const { pathname } = event.url;

	// /api/auth/* の許可は Better Auth が判断する
	if (!pathname.startsWith('/api/auth/')) {
		const session = await auth.api.getSession({ headers: event.request.headers });
		if (session) event.locals.user = { id: session.user.id, email: session.user.email };
		if (!session && !PUBLIC_PATHS.has(pathname)) redirect(303, '/login');
		if (session && pathname === '/login') redirect(303, '/');
		// ログアウトのあとに「戻る」を押しても、前の画面が出ないようにする
		event.setHeaders({ 'cache-control': 'private, no-store' });
	}

	return svelteKitHandler({ event, resolve, auth, building });
};
