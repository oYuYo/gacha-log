/** load と form actions で共通に使う、ログイン中の利用者と記録の取り出し */
import { error, redirect } from '@sveltejs/kit';
import { getDb } from './context.js';
import { getEvent } from './records.js';

/** hooks.server.ts で確認済みだが、確認漏れがあっても記録を返さないようにする */
export function requireUserId(locals: App.Locals): string {
	if (!locals.user) redirect(303, '/login');
	return locals.user.id;
}

/** 本人の記録でない場合も、存在しない場合と同じ 404 にする */
export const notFound = (): never => error(404, '記録が見つかりません');

export const requireEvent = async (locals: App.Locals, eventId: string) =>
	(await getEvent(getDb(), requireUserId(locals), eventId)) ?? notFound();
