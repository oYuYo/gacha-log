<script lang="ts">
	import { authClient } from '#lib/auth-client.js';

	let busy = $state(false);
	let message = $state('');

	async function login() {
		busy = true;
		message = '';
		const { error } = await authClient.signIn.passkey();
		if (error) {
			message =
				error.status === 429
					? 'ログインの回数が制限を超えました。1分ほど待ってから、もう一度お試しください。'
					: 'ログインできませんでした。登録済みのPasskeyを選んで、もう一度お試しください。';
			busy = false;
			return;
		}
		// 利用者が変わるため、画面のデータをすべて読み直す
		location.href = '/';
	}
</script>

<svelte:head><title>ログイン - ガチャ記録</title></svelte:head>

<main class="page">
	<h1>ガチャ記録</h1>
	<p class="note">指紋、顔、PINのいずれかで本人確認をします。</p>
	<button class="button large" type="button" onclick={login} disabled={busy}>
		Passkeyでログイン
	</button>
	{#if message}<p class="error" role="alert">{message}</p>{/if}
</main>

<style>
	main {
		display: flex;
		flex-direction: column;
		gap: 16px;
		max-width: 400px;
		padding-top: 20vh;
	}
</style>
