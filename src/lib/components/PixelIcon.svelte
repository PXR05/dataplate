<script lang="ts">
	import archiveSvg from 'pixelarticons/svg/archive.svg?raw';
	import cameraSvg from 'pixelarticons/svg/camera.svg?raw';
	import checkSvg from 'pixelarticons/svg/check.svg?raw';
	import chevronLeftSvg from 'pixelarticons/svg/chevron-left.svg?raw';
	import chevronRightSvg from 'pixelarticons/svg/chevron-right.svg?raw';
	import downloadSvg from 'pixelarticons/svg/download.svg?raw';
	import moonSvg from 'pixelarticons/svg/moon.svg?raw';
	import plusSvg from 'pixelarticons/svg/plus.svg?raw';
	import reloadSvg from 'pixelarticons/svg/reload.svg?raw';
	import sunSvg from 'pixelarticons/svg/sun.svg?raw';
	import trashSvg from 'pixelarticons/svg/trash.svg?raw';
	import uploadSvg from 'pixelarticons/svg/upload.svg?raw';
	import githubSvg from 'pixelarticons/svg/github.svg?raw';

	export type IconName =
		| 'upload'
		| 'plus'
		| 'download'
		| 'zip'
		| 'trash'
		| 'check'
		| 'reset'
		| 'left'
		| 'right'
		| 'camera'
		| 'sun'
		| 'moon'
		| 'github';

	const ICONS: Record<IconName, string> = {
		upload: uploadSvg,
		plus: plusSvg,
		download: downloadSvg,
		zip: archiveSvg,
		trash: trashSvg,
		check: checkSvg,
		reset: reloadSvg,
		left: chevronLeftSvg,
		right: chevronRightSvg,
		camera: cameraSvg,
		sun: sunSvg,
		moon: moonSvg,
		github: githubSvg
	};

	let { name, size = 16, class: className = '' }: { name: IconName; size?: number; class?: string } =
		$props();
</script>

<span
	aria-hidden="true"
	style="width: {size}px; height: {size}px;"
	class="inline-flex items-center justify-center shrink-0 [&>svg]:w-full [&>svg]:h-full {className}"
>
	{@html ICONS[name]}
</span>
