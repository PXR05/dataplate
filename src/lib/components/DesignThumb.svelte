<script lang="ts">
	import { getFrameDesign } from '#lib/frames';
	import type { FrameDesignId } from '#lib/types';

	let { design }: { design: FrameDesignId } = $props();

	const svg = $derived(getFrameDesign(design).thumbnailSvg);
</script>

<span
	aria-hidden="true"
	style="width: 28px; height: 34px;"
	class="inline-flex shrink-0 border border-[var(--border-strong)] [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
>
	{@html svg}
</span>
