<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>エラー - ガチャ記録</title></svelte:head>

<main class="page">
	<a class="back" href="/">一覧へ戻る</a>
	<h1>{page.status === 404 ? 'ページが見つかりません' : '処理できませんでした'}</h1>
	<p class="note">
		{page.status === 404
			? '削除されたか、URLが間違っている可能性があります。'
			: '時間をおいて、もう一度お試しください。'}
	</p>
</main>
