<script lang="ts">
	import RollForm from '#lib/components/RollForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>引いた記録を追加 - ガチャ記録</title></svelte:head>

<main class="page">
	<a class="back" href="/gacha-events/{data.event.id}">戻る</a>
	<h1>引いた記録を追加</h1>
	<p class="note">{data.event.gachaName}</p>
	<RollForm
		defaultDate={data.defaultDate}
		ssrNames={data.ssrNames}
		hasPickup={data.event.pickupRatePpm !== null}
		errors={form?.errors}
		submitLabel="保存"
	/>
</main>
