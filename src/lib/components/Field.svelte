<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLInputAttributes, 'value'> {
		label: string;
		name: string;
		value?: string | number;
		unit?: string;
		hint?: string;
		error?: string;
	}

	let { label, unit, hint, error, value = $bindable(), ...input }: Props = $props();
	const id = $props.id();
</script>

<div class="field">
	<label for={id}>{label}</label>
	<div class={['control', { invalid: error }]}>
		<input
			{id}
			bind:value
			aria-invalid={error ? true : undefined}
			aria-describedby={error || hint ? `${id}-note` : undefined}
			{...input}
		/>
		{#if unit}<span class="unit">{unit}</span>{/if}
	</div>
	{#if error}
		<p id="{id}-note" class="error">{error}</p>
	{:else if hint}
		<p id="{id}-note" class="note">{hint}</p>
	{/if}
</div>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}

	label {
		font-size: 13px;
		font-weight: 500;
	}

	.control {
		display: flex;
		align-items: center;
		min-height: 46px;
		border: 1px solid #8b929e;
		border-radius: 6px;
		background: #fff;
	}

	.control:focus-within {
		border-color: var(--up);
		outline: 1px solid var(--up);
	}

	.invalid {
		border-color: var(--danger);
	}

	input {
		flex: 1;
		width: 100%;
		min-width: 0;
		height: 44px;
		padding: 0 12px;
		border: 0;
		background: transparent;
		/* 16px 未満だと iPhone で入力時に画面が拡大される */
		font-size: 16px;
		outline: none;
	}

	.unit {
		flex: none;
		padding-right: 12px;
		color: var(--muted);
		font-size: 14px;
	}
</style>
