<script lang="ts">
	import Distribution from '#lib/components/Distribution.svelte';
	import {
		formatActualRate,
		formatDate,
		formatNumber,
		formatPeriod,
		formatRank,
		formatRate,
		formatYen,
		verdictLabel
	} from '#lib/format.js';
	import type { SsrInput } from '#lib/types.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const { event, rolls, totals, ssrLuck, pickupLuck, bars } = $derived(data);

	function describe(ssr: SsrInput): string {
		const notes = [ssr.isPickup && 'ピックアップ', ssr.source === 'guaranteed' && '天井・交換'];
		const note = notes.filter(Boolean).join('、');
		return `${ssr.name}${note && `（${note}）`}${ssr.quantity > 1 ? ` ${ssr.quantity}枚` : ''}`;
	}
</script>

<svelte:head><title>{event.gachaName} - ガチャ記録</title></svelte:head>

<main>
	<div class="bar">
		<a class="back" href="/">一覧へ戻る</a>
		<a class="back" href="/gacha-events/{event.id}/edit">編集</a>
	</div>
	<div class="heading">
		<h1>{event.gachaName}</h1>
		<p class="note">{event.gameTitle}　{formatPeriod(event.startDate, event.endDate)}</p>
	</div>

	<div class="columns">
		<section aria-label="結果">
			{#if ssrLuck.verdict === 'none'}
				<p class="empty">引いた記録を追加すると、上振れか下振れかを表示します。</p>
			{:else}
				<div class={['result', ssrLuck.verdict]}>
					<div class="verdict">
						<strong>{verdictLabel[ssrLuck.verdict]}</strong>
						<span>{formatRank(ssrLuck, totals.normalSsr)}</span>
					</div>
					<Distribution
						{bars}
						hits={totals.normalSsr}
						expected={ssrLuck.expected}
						rolls={totals.rollCount}
					/>
				</div>
			{/if}

			<div class="table">
				<table>
					<thead>
						<tr>
							<th scope="col">項目</th>
							<th scope="col">公表値</th>
							<th scope="col">実績</th>
							<th scope="col">枚数</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<th scope="row">SSR</th>
							<td>{formatRate(event.ssrRatePpm)}</td>
							<td>{formatActualRate(totals.normalSsr, totals.rollCount)}</td>
							<td class="count">{totals.normalSsr}枚</td>
						</tr>
						{#if event.pickupRatePpm !== null && pickupLuck}
							<tr>
								<th scope="row">
									ピックアップ
									{#if pickupLuck.verdict !== 'none'}
										<span class={['luck', pickupLuck.verdict]}>
											{verdictLabel[pickupLuck.verdict]}
											{formatRank(pickupLuck, totals.normalPickup)}
										</span>
									{/if}
								</th>
								<td>{formatRate(event.pickupRatePpm)}</td>
								<td>{formatActualRate(totals.normalPickup, totals.rollCount)}</td>
								<td class="count">{totals.normalPickup}枚</td>
							</tr>
						{/if}
						<tr>
							<th scope="row">天井・交換</th>
							<td>対象外</td>
							<td>対象外</td>
							<td class="count">{totals.guaranteedSsr}枚</td>
						</tr>
					</tbody>
				</table>
			</div>

			{#if event.memo}
				<div class="memo">
					<h2>メモ</h2>
					<p>{event.memo}</p>
				</div>
			{/if}
		</section>

		<section aria-labelledby="rolls">
			<div class="band">
				<h2 id="rolls">引いた記録</h2>
				<span>合計 {formatNumber(totals.rollCount)}連　{formatYen(totals.costYen)}</span>
			</div>
			<ul>
				{#each rolls as roll (roll.id)}
					<li>
						<a href="/gacha-events/{event.id}/rolls/{roll.id}/edit">
							<span class="date">{formatDate(roll.rolledOn).slice(5)}</span>
							<span class="line">
								<span>{formatNumber(roll.rollCount)}連</span>
								<span>{formatYen(roll.costYen)}</span>
							</span>
							<span class="names">{roll.ssr.map(describe).join('、') || 'SSRなし'}</span>
						</a>
					</li>
				{/each}
			</ul>
			<div class="add">
				<a class="button large" href="/gacha-events/{event.id}/rolls/new">
					{rolls.length ? '追加で引いた' : '引いた記録を追加'}
				</a>
			</div>
		</section>
	</div>
</main>

<style>
	main {
		max-width: 1040px;
		margin: 0 auto;
		padding-bottom: 20px;
	}

	.bar {
		display: flex;
		justify-content: space-between;
		padding: 12px var(--gutter) 0;
	}

	.heading {
		padding: 6px var(--gutter) 18px;
	}

	h1 {
		font-size: 26px;
		overflow-wrap: anywhere;
	}

	.empty {
		padding: 24px var(--gutter);
		background: var(--band);
		color: var(--text);
	}

	.result {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 18px var(--gutter) 14px;
		background: var(--even);
		color: #fff;
		--bar: #969daa;
	}

	.result.up {
		background: var(--up);
		--bar: #6d9bf0;
	}

	.result.down {
		background: var(--down);
		--bar: #e2936b;
	}

	.verdict {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: flex-end;
		gap: 0 12px;
	}

	.verdict strong {
		font-size: 32px;
		line-height: 1.2;
	}

	.verdict span {
		font-size: 15px;
		font-weight: 500;
	}

	.table {
		padding: 14px var(--gutter) 0;
	}

	table {
		width: 100%;
		border-spacing: 0;
		font-size: 14px;
		line-height: 1.5;
	}

	th,
	td {
		padding: 9px 0;
		border-bottom: 1px solid var(--line);
		text-align: right;
	}

	thead th:not(:first-child) {
		width: 21%;
	}

	thead th {
		padding: 4px 0;
		border-color: var(--ink);
		color: var(--muted);
		font-size: 12px;
		font-weight: 500;
	}

	th:first-child {
		text-align: left;
	}

	tbody th {
		font-weight: 500;
	}

	.count {
		font-weight: 700;
	}

	.luck {
		display: block;
		color: var(--even);
		font-size: 12px;
	}

	.luck.up {
		color: var(--up);
	}

	.luck.down {
		color: var(--down);
	}

	.memo {
		padding: 16px var(--gutter) 0;
		font-size: 14px;
	}

	.memo p {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	h2 {
		font-size: 13px;
		font-weight: 700;
	}

	.band {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: 40px;
		margin-top: 20px;
		padding: 0 var(--gutter);
		background: var(--band);
		font-size: 13px;
		font-weight: 500;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li a {
		display: grid;
		grid-template-columns: 56px minmax(0, 1fr);
		gap: 3px 12px;
		padding: 13px var(--gutter);
		border-bottom: 1px solid var(--line);
		font-size: 14px;
	}

	li a:hover {
		background: #f7f8fa;
		color: inherit;
	}

	.date {
		font-size: 15px;
		font-weight: 700;
		line-height: 1.5;
	}

	.line {
		display: flex;
		justify-content: space-between;
	}

	.names {
		grid-column: 2;
		color: var(--text);
		font-size: 13px;
		overflow-wrap: anywhere;
	}

	.add {
		padding: 16px var(--gutter) 20px;
	}

	.add .button:hover {
		color: #fff;
	}

	@media (min-width: 800px) {
		.columns {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: start;
			gap: 32px;
			padding: 0 var(--gutter);
		}

		.band {
			margin-top: 0;
		}

		.table,
		.memo,
		.add {
			padding-right: 0;
			padding-left: 0;
		}
	}
</style>
