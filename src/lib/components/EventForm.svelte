<script lang="ts">
	import { enhanceForm } from '#lib/enhance.js';
	import Field from './Field.svelte';
	import { ppmToPercent } from '#lib/format.js';
	import type { GachaEvent } from '#lib/types.js';

	interface Props {
		event?: GachaEvent;
		errors?: Record<string, string>;
		/** 入力の候補にする、これまでのゲームタイトル */
		gameTitles: string[];
		action?: string;
		submitLabel: string;
	}

	let { event, errors = {}, gameTitles, action, submitLabel }: Props = $props();
	const id = $props.id();
	let saving = $state(false);
</script>

<form
	class="form"
	method="POST"
	{action}
	{@attach enhanceForm(() => {
		saving = true;
		return async ({ update }) => {
			await update();
			saving = false;
		};
	})}
>
	<Field
		label="ゲームタイトル"
		name="gameTitle"
		value={event?.gameTitle}
		error={errors.gameTitle}
		list="{id}-games"
		autocomplete="off"
		maxlength={100}
		required
	/>
	<datalist id="{id}-games">
		{#each gameTitles as title (title)}<option value={title}></option>{/each}
	</datalist>
	<Field
		label="ガチャ名"
		name="gachaName"
		value={event?.gachaName}
		error={errors.gachaName}
		autocomplete="off"
		maxlength={100}
		required
	/>
	<div class="pair">
		<Field
			label="開始日"
			name="startDate"
			type="date"
			value={event?.startDate}
			error={errors.startDate}
			required
		/>
		<Field
			label="終了日"
			name="endDate"
			type="date"
			value={event?.endDate}
			error={errors.endDate}
			required
		/>
	</div>
	<div class="pair">
		<Field
			label="SSR排出率"
			name="ssrRatePpm"
			inputmode="decimal"
			unit="%"
			value={event && ppmToPercent(event.ssrRatePpm)}
			error={errors.ssrRatePpm}
			hint="ゲーム内の公表値。例: 3"
			autocomplete="off"
			required
		/>
		<Field
			label="ピックアップ排出率"
			name="pickupRatePpm"
			inputmode="decimal"
			unit="%"
			value={event?.pickupRatePpm ? ppmToPercent(event.pickupRatePpm) : ''}
			error={errors.pickupRatePpm}
			hint="なければ空欄。例: 0.7"
			autocomplete="off"
		/>
	</div>
	<div class="memo">
		<label for="{id}-memo">メモ</label>
		<textarea id="{id}-memo" name="memo" rows="3" maxlength="2000" value={event?.memo ?? ''}
		></textarea>
		{#if errors.memo}<p class="error">{errors.memo}</p>{/if}
	</div>
	{#if errors.form}<p class="error" role="alert">{errors.form}</p>{/if}
	<button class="button large" disabled={saving}>{submitLabel}</button>
</form>

<style>
	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}

	.memo {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.memo label {
		font-size: 13px;
		font-weight: 500;
	}

	textarea {
		padding: 10px 12px;
		border: 1px solid #8b929e;
		border-radius: 6px;
		font-size: 16px;
		resize: vertical;
	}

	textarea:focus {
		border-color: var(--up);
		outline: 1px solid var(--up);
	}
</style>
