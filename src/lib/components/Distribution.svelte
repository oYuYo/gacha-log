<script lang="ts">
	import { formatExpected, formatNumber } from '#lib/format.js';
	import type { Bar } from '#lib/luck.js';

	interface Props {
		bars: Bar[];
		hits: number;
		expected: number;
		rolls: number;
	}

	let { bars, hits, expected, rolls }: Props = $props();

	const peak = $derived(Math.max(...bars.map((bar) => bar.probability)));
	const dense = $derived(bars.length > 24);
	// 本数が多いと数字が重なるため、間引いて表示する
	const step = $derived(
		[1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => bars.length / s <= 16) ?? 1000
	);
</script>

<figure>
	<div
		class={['bars', { dense }]}
		role="img"
		aria-label="{formatNumber(rolls)}連で出るSSR枚数の分布。期待値は{formatExpected(
			expected
		)}枚、今回は{hits}枚"
	>
		{#each bars as bar (bar.count)}
			<div class={['column', { hit: bar.count === hits }]}>
				<div class="fill" style:height="max(2px, {(bar.probability / peak) * 96}px)"></div>
				<span class="label">
					{#if bar.count === hits || (bar.count % step === 0 && Math.abs(bar.count - hits) >= step)}
						{bar.count}
					{/if}
				</span>
			</div>
		{/each}
	</div>
	<figcaption>
		{formatNumber(rolls)}連で出るSSR枚数の分布。白が今回の{hits}枚、期待値は{formatExpected(
			expected
		)}枚
	</figcaption>
</figure>

<style>
	figure {
		margin: 0;
	}

	.bars {
		display: flex;
		gap: 4px;
	}

	.dense {
		gap: 1px;
	}

	.column {
		display: flex;
		flex: 1;
		flex-direction: column;
		justify-content: flex-end;
		min-width: 0;
		height: 120px;
	}

	.fill {
		background: var(--bar);
	}

	.hit .fill {
		background: #fff;
	}

	.label {
		display: flex;
		justify-content: center;
		height: 24px;
		padding-top: 5px;
		font-size: 12px;
		line-height: 1.4;
		white-space: nowrap;
	}

	.hit .label {
		font-weight: 700;
	}

	figcaption {
		margin-top: 6px;
		font-size: 12px;
		line-height: 1.5;
	}
</style>
