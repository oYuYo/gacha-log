<script lang="ts">
	import { untrack } from 'svelte';
	import { enhanceForm } from '#lib/enhance.js';
	import Field from './Field.svelte';
	import type { Roll } from '#lib/types.js';

	interface Props {
		roll?: Roll;
		defaultDate: string;
		/** 入力の候補にする、この開催で記録済みの SSR の名前 */
		ssrNames: string[];
		hasPickup: boolean;
		errors?: Record<string, string>;
		action?: string;
		submitLabel: string;
	}

	let {
		roll,
		defaultDate,
		ssrNames,
		hasPickup,
		errors = {},
		action,
		submitLabel
	}: Props = $props();

	const id = $props.id();
	let saving = $state(false);
	let nextKey = 0;
	let rows = $state(
		untrack(() =>
			(roll?.ssr ?? []).map((ssr) => ({
				key: nextKey++,
				name: ssr.name,
				quantity: ssr.quantity,
				kind: ssr.isPickup ? 'pickup' : 'other',
				source: ssr.source as string
			}))
		)
	);

	function addRow() {
		rows.push({
			key: nextKey++,
			name: '',
			quantity: 1,
			kind: hasPickup ? 'pickup' : 'other',
			source: 'normal'
		});
	}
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
		label="引いた日"
		name="rolledOn"
		type="date"
		value={roll?.rolledOn ?? defaultDate}
		error={errors.rolledOn}
		required
	/>
	<div class="pair">
		<Field
			label="引いた回数"
			name="rollCount"
			type="number"
			inputmode="numeric"
			min={1}
			max={100000}
			unit="連"
			value={roll?.rollCount}
			error={errors.rollCount}
			required
		/>
		<Field
			label="課金額"
			name="costYen"
			type="number"
			inputmode="numeric"
			min={0}
			max={100000000}
			unit="円"
			value={roll?.costYen ?? 0}
			error={errors.costYen}
			hint="無料の石だけなら0"
			required
		/>
	</div>

	<fieldset>
		<legend>出たSSR</legend>
		{#each rows as row, i (row.key)}
			<div class="row">
				<Field
					label="名前"
					name="ssrName"
					bind:value={row.name}
					error={errors[`ssr.${i}.name`]}
					list="{id}-names"
					autocomplete="off"
					maxlength={100}
					required
				/>
				<div class="details">
					<Field
						label="枚数"
						name="ssrQuantity"
						type="number"
						inputmode="numeric"
						min={1}
						max={100000}
						bind:value={row.quantity}
						error={errors[`ssr.${i}.quantity`]}
						required
					/>
					<label class="select">
						種類
						<select name="ssrKind" bind:value={row.kind}>
							<option value="pickup">ピックアップ</option>
							<option value="other">その他</option>
						</select>
					</label>
					<label class="select">
						入手方法
						<select name="ssrSource" bind:value={row.source}>
							<option value="normal">通常排出</option>
							<option value="guaranteed">天井・交換</option>
						</select>
					</label>
				</div>
				<button
					class="remove"
					type="button"
					onclick={() => rows.splice(i, 1)}
					aria-label="{row.name || `${i + 1}行目`}を取り消す"
				>
					取り消す
				</button>
			</div>
		{:else}
			<p class="note">SSRが出ていなければ、このまま保存できます。</p>
		{/each}
		<datalist id="{id}-names">
			{#each ssrNames as name (name)}<option value={name}></option>{/each}
		</datalist>
		<button class="button plain" type="button" onclick={addRow}>SSRを追加</button>
		{#if errors.ssr}<p class="error" role="alert">{errors.ssr}</p>{/if}
	</fieldset>

	{#if errors.form}<p class="error" role="alert">{errors.form}</p>{/if}
	<button class="button large" disabled={saving}>{submitLabel}</button>
</form>

<style>
	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}

	fieldset {
		display: flex;
		flex-direction: column;
		gap: 14px;
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		width: 100%;
		margin-bottom: 10px;
		padding-bottom: 4px;
		border-bottom: 1px solid var(--ink);
		font-size: 14px;
		font-weight: 700;
	}

	.row {
		padding-bottom: 6px;
		border-bottom: 1px solid var(--line);
	}

	.details {
		display: grid;
		grid-template-columns: 72px repeat(2, minmax(0, 1fr));
		gap: 8px;
		margin-top: 10px;
	}

	.select {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 13px;
		font-weight: 500;
	}

	select {
		width: 100%;
		height: 46px;
		padding: 0 8px;
		border: 1px solid #8b929e;
		border-radius: 6px;
		background: #fff;
		font-size: 16px;
		font-weight: 400;
	}

	.remove {
		min-height: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--danger);
		font-size: 13px;
		cursor: pointer;
	}
</style>
