<script lang="ts">
	import { FRAME_DESIGNS } from '#lib/frames';
	import type { PhotoItem } from '#lib/types';
	import PixelIcon from './PixelIcon.svelte';

	let {
		photos,
		activeId,
		onSelect,
		onRemove,
		onAddClick
	}: {
		photos: PhotoItem[];
		activeId: string;
		onSelect: (id: string) => void;
		onRemove: (id: string) => void;
		onAddClick: () => void;
	} = $props();

	function designCode(id: PhotoItem['design']): string {
		return FRAME_DESIGNS.find((d) => d.id === id)?.code ?? '01';
	}
</script>

<div
	class="border-t border-(--border) bg-(--surface) px-3 py-2 flex items-center gap-2 overflow-x-auto"
>
	{#each photos as photo (photo.id)}
		{@const active = photo.id === activeId}
		<div
			class="relative group shrink-0 border transition-colors {active
				? 'border-(--accent) bg-(--accent-soft)'
				: 'border-(--border) bg-(--bg) hover:border-(--border-strong)'}"
		>
			<button
				type="button"
				onclick={() => onSelect(photo.id)}
				class="flex flex-col items-start p-1 w-16 sm:w-18 text-left cursor-pointer"
				title={photo.exif.filename}
			>
				<div class="relative w-full h-10 sm:h-12 bg-zinc-900 overflow-hidden">
					<img
						src={photo.objectUrl}
						alt={photo.exif.filename}
						class="w-full h-full object-cover"
					/>
					<span
						class="absolute bottom-0.5 right-0.5 px-1 text-[9px] font-pixel leading-tight bg-zinc-900/90 text-white"
					>
						{designCode(photo.design)}
					</span>
				</div>
				<span class="mt-1 w-full truncate text-[10px] text-(--ink)">
					{photo.exif.filename}
				</span>
			</button>

			<button
				type="button"
				onclick={(e) => {
					e.stopPropagation();
					onRemove(photo.id);
				}}
				aria-label={`Remove ${photo.exif.filename}`}
				class="absolute -top-1.5 -right-1.5 w-4 h-4 bg-(--surface) border border-(--border-strong) text-(--ink) hover:bg-(--accent) hover:text-white hover:border-(--accent) flex items-center justify-center text-[10px] font-pixel transition-opacity cursor-pointer {active
					? 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
					: 'opacity-0 group-hover:opacity-100'} focus-visible:opacity-100"
			>
				×
			</button>
		</div>
	{/each}

	<button
		type="button"
		onclick={onAddClick}
		class="shrink-0 w-16 sm:w-18 h-15 sm:h-17 border border-dashed border-(--border-strong) bg-(--bg) hover:bg-(--surface-hover) flex flex-col items-center justify-center gap-1 text-(--muted) hover:text-(--ink) cursor-pointer transition-colors"
	>
		<PixelIcon name="plus" size={14} />
		<span class="font-pixel text-[10px]">Add</span>
	</button>
</div>
