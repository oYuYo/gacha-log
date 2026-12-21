<script lang="ts">
	import LuckBar from '#lib/components/LuckBar.svelte';
	import {
		formatExpected,
		formatNumber,
		formatPeriod,
		formatYen,
		verdictLabel
	} from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const max = $derived(Math.max(1, ...data.events.flatMap((e) => [e.hits, e.expected])) * 1.1);
</script>

<svelte:head><title>ガチャ記録</title></svelte:head>

<main>
	<header>
		<h1>ガチャ記録</h1>
		<nav>
			<a class="settings" href="/settings/passkeys">設定</a>
			<a class="button" href="/gacha-events/new">開催を追加</a>
		</nav>
	</header>

	{#if data.events.length === 0}
		<p class="empty">まだ記録がありません。「開催を追加」から、引いたガチャを登録してください。</p>
	{:else}
		<dl class="totals">
			<div>
				<dt>引いた回数</dt>
				<dd>{formatNumber(data.totals.rollCount)}連</dd>
			</div>
			<div>
				<dt>課金額</dt>
				<dd>{formatYen(data.totals.costYen)}</dd>
			</div>
			<div>
				<dt>SSR 期待{data.totals.expected}枚</dt>
				<dd>{formatNumber(data.totals.hits)}枚</dd>
			</div>
		</dl>

		<div class="band">
			<h2>開催ごとの記録 {data.events.length}件</h2>
			<span>縦線が期待値、帯が期待値との差</span>
		</div>

		<ul>
			{#each data.events as event (event.id)}
				<li>
					<a href="/gacha-events/{event.id}">
						<div class="title">
							<span class="name">{event.gachaName}</span>
							<span class="sub">
								{event.gameTitle}
								<span class="period">{formatPeriod(event.startDate, event.endDate)}</span>
							</span>
						</div>
						<div class={['verdict', event.verdict]}>
							<span class="label">{verdictLabel[event.verdict]}</span>
							<span class="sub">{event.rank}</span>
						</div>
						<div class="chart">
							<LuckBar hits={event.hits} expected={event.expected} verdict={event.verdict} {max} />
						</div>
						<div class="numbers">
							<span>{formatNumber(event.rollCount)}連</span>
							<span>{formatYen(event.costYen)}</span>
							<span>SSR {event.hits}枚 / 期待 {formatExpected(event.expected)}枚</span>
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</main>

<style>
	main {
		max-width: 1040px;
		margin: 0 auto;
		padding-bottom: 40px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 24px var(--gutter) 16px;
	}

	nav {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.settings {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 0 8px;
		font-size: 14px;
		font-weight: 500;
	}

	.empty {
		padding: 40px var(--gutter);
		border-top: 1px solid var(--line);
		color: var(--text);
	}

	.totals {
		display: grid;
		grid-template-columns: repeat(3, auto);
		justify-content: space-between;
		gap: 12px;
		margin: 0;
		padding: 0 var(--gutter) 18px;
	}

	dt {
		color: var(--muted);
		font-size: 12px;
	}

	dd {
		margin: 0;
		font-size: clamp(18px, 5.6vw, 24px);
		font-weight: 500;
		line-height: 1.25;
	}

	.band {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		min-height: 36px;
		padding: 4px var(--gutter);
		background: var(--band);
		color: var(--even);
		font-size: 12px;
	}

	h2 {
		flex: none;
		font-size: 12px;
		font-weight: 500;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li a {
		display: grid;
		grid-template:
			'title verdict'
			'chart chart'
			'numbers numbers' / minmax(0, 1fr) auto;
		gap: 8px 12px;
		padding: 15px var(--gutter) 14px;
		border-bottom: 1px solid var(--line);
	}

	li a:hover {
		background: #f7f8fa;
		color: inherit;
	}

	.title {
		display: flex;
		grid-area: title;
		flex-direction: column;
		gap: 1px;
	}

	.name {
		font-weight: 700;
		line-height: 1.4;
		overflow-wrap: anywhere;
	}

	.sub {
		color: var(--muted);
		font-size: 12px;
		line-height: 1.5;
	}

	.period {
		margin-left: 8px;
		white-space: nowrap;
	}

	.verdict {
		display: flex;
		grid-area: verdict;
		flex-direction: column;
		align-items: flex-end;
		color: var(--even);
	}

	.verdict.up {
		color: var(--up);
	}

	.verdict.down {
		color: var(--down);
	}

	.label {
		font-size: 15px;
		font-weight: 700;
		line-height: 1.5;
	}

	.chart {
		grid-area: chart;
	}

	.numbers {
		display: flex;
		grid-area: numbers;
		justify-content: space-between;
		gap: 8px;
		color: var(--text);
		font-size: 13px;
		line-height: 1.5;
	}

	@media (min-width: 800px) {
		.totals {
			justify-content: start;
			gap: 56px;
		}

		li a {
			grid-template: 'title chart numbers verdict' / minmax(0, 1.2fr) minmax(0, 1fr) 320px 96px;
			align-items: center;
			gap: 24px;
		}

		.numbers {
			display: grid;
			grid-template-columns: 64px 80px 1fr;
			text-align: right;
		}
	}
</style>
