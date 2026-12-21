<script lang="ts">
	import { authClient } from '#lib/auth-client.js';
	import Field from '#lib/components/Field.svelte';
	import { enhanceForm } from '#lib/enhance.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let name = $state('');
	let busy = $state(false);
	let message = $state('');

	async function register(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		message = '';
		const { error } = await authClient.passkey.addPasskey({ name, createSession: true });
		if (error) {
			message = 'Passkeyを登録できませんでした。もう一度お試しください。';
			busy = false;
			return;
		}
		location.href = '/settings/passkeys';
	}
</script>

<svelte:head><title>初回登録 - ガチャ記録</title></svelte:head>

<main class="page">
	<h1>Passkeyの登録</h1>
	{#if !data.open}
		<p class="note">現在、登録を受け付けていません。</p>
		<a class="button plain" href="/login">ログイン画面へ</a>
	{:else if !data.verified}
		<form class="form" method="POST" {@attach enhanceForm()}>
			<Field
				label="登録コード"
				name="code"
				type="password"
				autocomplete="off"
				error={form?.message}
				required
			/>
			<button class="button large">次へ</button>
		</form>
	{:else}
		<form class="form" onsubmit={register}>
			<Field
				label="Passkeyの名前"
				name="name"
				bind:value={name}
				hint="どの端末のものか分かる名前。例: スマホ"
				maxlength={50}
				autocomplete="off"
				required
			/>
			<button class="button large" disabled={busy}>Passkeyを登録</button>
			{#if message}<p class="error" role="alert">{message}</p>{/if}
		</form>
	{/if}
</main>

<style>
	main {
		display: flex;
		flex-direction: column;
		gap: 12px;
		max-width: 400px;
		padding-top: 15vh;
	}
</style>
