<script lang="ts">
	import EventForm from '#lib/components/EventForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>開催を追加 - ガチャ記録</title></svelte:head>

<main class="page">
	<a class="back" href="/">一覧へ戻る</a>
	<h1>開催を追加</h1>
	<EventForm gameTitles={data.gameTitles} errors={form?.errors} submitLabel="保存" />
</main>
