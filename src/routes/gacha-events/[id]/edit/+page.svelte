<script lang="ts">
	import DeleteButton from '#lib/components/DeleteButton.svelte';
	import EventForm from '#lib/components/EventForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>開催の編集 - ガチャ記録</title></svelte:head>

<main class="page">
	<a class="back" href="/gacha-events/{data.event.id}">戻る</a>
	<h1>開催の編集</h1>
	<EventForm
		event={data.event}
		gameTitles={data.gameTitles}
		errors={form?.errors}
		action="?/save"
		submitLabel="保存"
	/>
	<DeleteButton
		label="この開催を削除"
		confirmMessage="「{data.event.gachaName}」と、引いた記録をすべて削除します。元に戻せません。"
	/>
</main>
