<script lang="ts">
	import { enhanceForm } from '#lib/enhance.js';

	interface Props {
		label: string;
		confirmMessage: string;
	}

	let { label, confirmMessage }: Props = $props();
</script>

<form
	method="POST"
	action="?/delete"
	{@attach enhanceForm(({ cancel }) => {
		if (!confirm(confirmMessage)) cancel();
	})}
>
	<button class="button danger">{label}</button>
</form>

<style>
	form {
		margin-top: 32px;
		padding-top: 20px;
		border-top: 1px solid var(--line);
	}
</style>
