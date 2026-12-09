<script lang="ts">
	import { renderFramedCanvas } from '#lib/frames';
	import type { PhotoItem } from '#lib/types';
	import PixelIcon from './PixelIcon.svelte';

	let {
		photo,
		index,
		total,
		onPrev,
		onNext
	}: {
		photo: PhotoItem;
		index: number;
		total: number;
		onPrev: () => void;
		onNext: () => void;
	} = $props();

	let canvasEl: HTMLCanvasElement | undefined = $state();
	let outputSize = $state({ w: 0, h: 0 });

	$effect(() => {
		const img = photo.image;
		const design = photo.design;
		const customSnapshot = JSON.stringify(photo.options.custom[design] ?? {});
		const options = {
			...photo.options,
			custom: { [design]: JSON.parse(customSnapshot) }
		};
		const exif = { ...photo.exif };

		let cancelled = false;
		const raf = requestAnimationFrame(async () => {
			if (typeof document !== 'undefined' && document.fonts?.ready) {
				await document.fonts.ready;
			}
			if (cancelled || !canvasEl) return;

			const rendered = renderFramedCanvas(img, exif, design, options, 1400);
			if (cancelled || !canvasEl) return;

			canvasEl.width = rendered.width;
			canvasEl.height = rendered.height;
			const ctx = canvasEl.getContext('2d');
			if (ctx) {
				ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
				ctx.drawImage(rendered, 0, 0);
			}
			outputSize = { w: rendered.width, h: rendered.height };
		});

		return () => {
			cancelled = true;
			cancelAnimationFrame(raf);
		};
	});
</script>

<div class="flex-1 flex flex-col min-w-0 min-h-0 bg-(--stage)">
	<div
		class="px-3 sm:px-4 py-1.5 border-b border-(--border) bg-(--surface) flex flex-wrap items-center justify-between gap-2 text-xs"
	>
		<div class="flex items-center gap-2 min-w-0">
			<span class="font-pixel text-[10px] text-(--muted)">
				{String(index + 1).padStart(2, '0')}/{String(total).padStart(2, '0')}
			</span>
			<span class="font-medium truncate">{photo.exif.filename}</span>
		</div>

		<div class="flex items-center gap-2.5 text-[11px] text-(--muted)">
			{#if outputSize.w > 0}
				<span>{outputSize.w}×{outputSize.h}</span>
			{/if}
			{#if total > 1}
				<div class="flex items-center gap-1">
					<button
						type="button"
						onclick={onPrev}
						aria-label="Previous photo"
						class="ui-btn p-1"
					>
						<PixelIcon name="left" size={12} />
					</button>
					<button
						type="button"
						onclick={onNext}
						aria-label="Next photo"
						class="ui-btn p-1"
					>
						<PixelIcon name="right" size={12} />
					</button>
				</div>
			{/if}
		</div>
	</div>

	<div class="flex-1 min-h-0 p-2.5 sm:p-4 md:p-7 flex items-center justify-center overflow-hidden">
		<canvas
			bind:this={canvasEl}
			class="max-w-full max-h-full w-auto h-auto object-contain {photo.options.frameRadius === 0
				? 'border border-(--border)'
				: ''}"
		></canvas>
	</div>
</div>
