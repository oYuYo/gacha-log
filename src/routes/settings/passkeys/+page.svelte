<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { authClient } from '#lib/auth-client.js';
	import Field from '#lib/components/Field.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let name = $state('');
	let busy = $state(false);
	let message = $state('');

	const dateFormat = new Intl.DateTimeFormat('ja-JP', {
		dateStyle: 'medium',
		timeZone: 'Asia/Tokyo'
	});

	async function run(task: () => Promise<{ error: unknown }>, failure: string) {
		busy = true;
		message = '';
		const { error } = await task();
		if (error) message = failure;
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
		if (!confirm(`「${passkey.name}」を削除します。このPasskeyではログインできなくなります。`)) {
			return;
		}
		await run(
			() => authClient.passkey.deletePasskey({ id: passkey.id }),
			'Passkeyを削除できませんでした。もう一度お試しください。'
		);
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

	<div class="logout">
		<button class="button plain" type="button" onclick={logout}>ログアウト</button>
	</div>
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
</style>
