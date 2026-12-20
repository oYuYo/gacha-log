<script lang="ts">
	import type { Verdict } from '#lib/luck.js';

	interface Props {
		hits: number;
		expected: number;
		/** 目盛りの右端の枚数。一覧の中でそろえて、長さを比べられるようにする */
		max: number;
		verdict: Verdict;
	}

	let { hits, expected, max, verdict }: Props = $props();
	const percent = (value: number) => `${(value / max) * 100}%`;
</script>

<div class={['bar', verdict]} aria-hidden="true">
	<div class="axis"></div>
	<div
		class="diff"
		style:left={percent(Math.min(hits, expected))}
		style:width={percent(Math.abs(hits - expected))}
	></div>
	<div class="expected" style:left={percent(expected)}></div>
</div>

<style>
	.bar {
		position: relative;
		height: 18px;
		--color: var(--even);
	}

	.up {
		--color: var(--up);
	}

	.down {
		--color: var(--down);
	}

	.bar > div {
		position: absolute;
	}

	.axis {
		inset: 8px 0 auto;
		height: 2px;
		background: var(--line);
	}

	.diff {
		top: 5px;
		height: 8px;
		background: var(--color);
	}

	.expected {
		top: 0;
		width: 2px;
		height: 18px;
		background: var(--ink);
	}
</style>
