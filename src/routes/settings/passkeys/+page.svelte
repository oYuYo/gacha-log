<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { authClient } from '#lib/auth-client.js';
	import Field from '#lib/components/Field.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let name = $state('');
	let busy = $state(false);
	let message = $state('');
	let sessionMessage = $state('');

	const dateFormat = new Intl.DateTimeFormat('ja-JP', {
		dateStyle: 'medium',
		timeZone: 'Asia/Tokyo'
	});

	// Passkey クライアントの型には code がないが、実際には返る
	type Result = { error: { message?: string; code?: string } | null };

	async function run(task: () => Promise<Result>, failure: string) {
		busy = true;
		message = '';
		sessionMessage = '';
		const { error } = await task();
		if (error?.code === 'SESSION_NOT_FRESH') {
			message =
				'ログインから1日以上たっているため、変更できません。ログアウトして、ログインし直してください。';
		} else if (error) message = failure;
		else await refreshAll();
		busy = false;
		return !error;
	}

	async function add(event: SubmitEvent) {
		event.preventDefault();
		const added = await run(
			() => authClient.passkey.addPasskey({ name }),
			'Passkeyを追加できませんでした。同じ端末で登録済みの場合は、別の端末をお使いください。'
		);
		if (added) name = '';
	}

	async function remove(passkey: { id: string; name: string }) {
		const warning = `「${passkey.name}」を削除します。このPasskeyではログインできなくなり、この端末以外はすべてログアウトされます。`;
		if (!confirm(warning)) return;
		await run(
			() => authClient.passkey.deletePasskey({ id: passkey.id }),
			'Passkeyを削除できませんでした。もう一度お試しください。'
		);
	}

	async function logoutOthers() {
		if (!confirm('この端末以外を、すべてログアウトします。')) return;
		busy = true;
		message = '';
		sessionMessage = '';
		const { error } = await authClient.revokeOtherSessions();
		sessionMessage = error
			? 'ほかの端末をログアウトできませんでした。もう一度お試しください。'
			: 'ほかの端末をログアウトしました。';
		busy = false;
	}

	async function logout() {
		await authClient.signOut();
		location.href = '/login';
	}
</script>

<svelte:head><title>Passkeyの管理 - ガチャ記録</title></svelte:head>

<main class="page">
	<a class="back" href="/">一覧へ戻る</a>
	<h1>Passkeyの管理</h1>

	{#if data.passkeys.length === 1}
		<p class="notice">
			Passkeyが1つだけです。端末をなくすとログインできなくなるため、別の端末でも登録してください。
		</p>
	{/if}

	<ul>
		{#each data.passkeys as passkey (passkey.id)}
			<li>
				<div>
					<p class="name">{passkey.name}</p>
					<p class="note">{dateFormat.format(passkey.createdAt)}に登録</p>
				</div>
				{#if data.passkeys.length > 1}
					<button
						class="button danger"
						type="button"
						disabled={busy}
						onclick={() => remove(passkey)}
						aria-label="{passkey.name}を削除"
					>
						削除
					</button>
				{/if}
			</li>
		{/each}
	</ul>

	<form class="form" onsubmit={add}>
		<Field
			label="追加するPasskeyの名前"
			name="name"
			bind:value={name}
			hint="どの端末のものか分かる名前。例: PC"
			maxlength={50}
			autocomplete="off"
			required
		/>
		<button class="button" disabled={busy}>Passkeyを追加</button>
		{#if message}<p class="error" role="alert">{message}</p>{/if}
	</form>

	<section class="logout" aria-labelledby="logout">
		<h2 id="logout">ログアウト</h2>
		<p class="note">Passkeyを残したまま、ほかの端末だけをログアウトすることもできます。</p>
		<div class="actions">
			<button class="button plain" type="button" onclick={logout}>ログアウト</button>
			<button class="button plain" type="button" disabled={busy} onclick={logoutOthers}>
				ほかの端末をログアウト
			</button>
		</div>
		<p class="note" role="status">{sessionMessage}</p>
	</section>
</main>

<style>
	.notice {
		margin-top: 12px;
		padding: 12px;
		border-radius: 6px;
		background: var(--band);
		font-size: 14px;
	}

	ul {
		margin: 16px 0 24px;
		padding: 0;
		border-top: 1px solid var(--ink);
		list-style: none;
	}

	li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		min-height: 68px;
		padding: 10px 0;
		border-bottom: 1px solid var(--line);
	}

	.name {
		font-weight: 700;
		overflow-wrap: anywhere;
	}

	.logout {
		margin-top: 32px;
		padding-top: 20px;
		border-top: 1px solid var(--line);
	}

	h2 {
		font-size: 16px;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin: 12px 0;
	}
</style>
