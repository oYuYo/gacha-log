<script lang="ts">
	import DeleteButton from '#lib/components/DeleteButton.svelte';
	import RollForm from '#lib/components/RollForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>引いた記録の編集 - ガチャ記録</title></svelte:head>

<main class="page">
	<a class="back" href="/gacha-events/{data.event.id}">戻る</a>
	<h1>引いた記録の編集</h1>
	<p class="note">{data.event.gachaName}</p>
	<RollForm
		roll={data.roll}
		defaultDate={data.roll.rolledOn}
		ssrNames={data.ssrNames}
		hasPickup={data.event.pickupRatePpm !== null}
		errors={form?.errors}
		action="?/save"
		submitLabel="保存"
	/>
	<DeleteButton
		label="この記録を削除"
		confirmMessage="この日の引いた記録を削除します。元に戻せません。"
	/>
</main>
