import type { ExifData, FrameDefinition, FrameOptions, FrameSettingValue } from '../types';
import {
	collectExtendedExifPairs,
	computeFramedLayout,
	createCanvas,
	drawRoundedImage,
	fitText,
	getDisplayFocal,
	radiusFromSetting
} from './helpers';

const BRAND_ACCENT_MAKES = new Set(['FUJIFILM', 'LEICA', 'CANON', 'RICOH', 'HASSELBLAD']);

function formatBrandDisplay(make: string): string {
	if (!make) return '';
	const trimmed = make.trim();
	if (trimmed.length <= 4) return trimmed.toUpperCase();
	return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

function renderGalleryFrame(
	image: HTMLImageElement,
	exif: ExifData,
	options: FrameOptions,
	settings: Record<string, FrameSettingValue>,
	maxDim: number
): HTMLCanvasElement {
	const layout = computeFramedLayout(image, options.aspectRatio, maxDim, 0.06, 0.06, 0.165);
	const { canvasW, canvasH, photoX, photoY, drawW, drawH, u, marginSide, bottomArea } = layout;

	const isDark = settings.theme === 'dark';
	const bg = isDark ? '#121214' : '#faf9f6';
	const ink = isDark ? '#f2f2ee' : '#141416';
	const muted = isDark ? '#92929a' : '#68665f';

	const { canvas, ctx } = createCanvas(canvasW, canvasH);

	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, canvasW, canvasH);

	const imgR = radiusFromSetting(options.imageRadius, u);
	drawRoundedImage(ctx, image, photoX, photoY, drawW, drawH, imgR);

	const extPairs = options.showExtendedExif
		? collectExtendedExifPairs(exif, options.use35mmFocal).slice(0, 5)
		: [];
	const hasExt = extPairs.length > 0;
	const captionW = canvasW - marginSide * 2;
	const chinTop = canvasH - bottomArea;
	const row1Y = chinTop + Math.round(bottomArea * (hasExt ? 0.19 : 0.36));
	const row2Y = chinTop + Math.round(bottomArea * (hasExt ? 0.38 : 0.64));
	const leftMaxW = captionW * 0.48;
	const rightMaxW = captionW * 0.48;

	const rawBrand = exif.make || exif.model || 'Photograph';
	const brand = formatBrandDisplay(rawBrand);
	const brandFontSize = Math.round(u * 0.027);
	const modelFontSize = Math.round(u * 0.022);

	ctx.textAlign = 'left';
	ctx.textBaseline = 'middle';
	ctx.font = `700 ${brandFontSize}px "Space Grotesk", "Inter", sans-serif`;
	ctx.fillStyle = ink;
	const brandText = fitText(ctx, brand, leftMaxW * 0.65);
	ctx.fillText(brandText, marginSide, row1Y);

	let cursorX = marginSide + ctx.measureText(brandText).width;

	if (BRAND_ACCENT_MAKES.has(rawBrand.trim().toUpperCase())) {
		const dotR = brandFontSize * 0.11;
		const dotX = cursorX + brandFontSize * 0.24;
		const dotY = row1Y - brandFontSize * 0.22;
		ctx.fillStyle = '#d93829';
		ctx.beginPath();
		ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
		ctx.fill();
		cursorX = dotX + brandFontSize * 0.28;
	} else {
		cursorX += brandFontSize * 0.35;
	}

	if (exif.make && exif.model) {
		ctx.font = `500 ${modelFontSize}px "Inter", sans-serif`;
		ctx.fillStyle = muted;
		const avail = Math.max(20, marginSide + leftMaxW - cursorX);
		ctx.fillText(fitText(ctx, exif.model, avail), cursorX, row1Y);
	}

	const leftSub = exif.lens || exif.title || 'Exhibition Print';
	const subFontSize = Math.round(u * 0.015);
	ctx.font = `400 ${subFontSize}px "IBM Plex Mono", monospace`;
	ctx.fillStyle = muted;
	ctx.fillText(fitText(ctx, leftSub, leftMaxW), marginSide, row2Y);

	const displayFocal = getDisplayFocal(exif, options.use35mmFocal);
	const expParts = [
		displayFocal,
		exif.aperture,
		exif.shutter,
		exif.iso ? `ISO ${exif.iso}` : ''
	].filter(Boolean);
	const expLine = expParts.join('  ·  ') || `${exif.width} × ${exif.height}`;

	ctx.textAlign = 'right';
	const minExpSize = Math.max(8, Math.floor(subFontSize * 0.9));
	let expFontSize = Math.round(u * 0.0185);
	ctx.font = `600 ${expFontSize}px "IBM Plex Mono", monospace`;
	while (ctx.measureText(expLine).width > rightMaxW && expFontSize > minExpSize) {
		expFontSize = Math.max(minExpSize, Math.min(expFontSize - 1, Math.floor(expFontSize * 0.92)));
		ctx.font = `600 ${expFontSize}px "IBM Plex Mono", monospace`;
	}
	ctx.fillStyle = ink;
	ctx.fillText(fitText(ctx, expLine, rightMaxW), canvasW - marginSide, row1Y);

	const metaParts = [
		exif.date,
		exif.gps || (exif.width && exif.height ? `${exif.width}×${exif.height}` : '')
	].filter(Boolean);
	ctx.font = `400 ${subFontSize}px "IBM Plex Mono", monospace`;
	ctx.fillStyle = muted;
	ctx.fillText(fitText(ctx, metaParts.join('  ·  '), rightMaxW), canvasW - marginSide, row2Y);

	if (hasExt) {
		const lblY = chinTop + Math.round(bottomArea * 0.61);
		const valY = chinTop + Math.round(bottomArea * 0.74);
		const cols = extPairs.length;
		const colW = captionW / cols;
		const lblSize = Math.round(u * 0.0105);
		const valSize = Math.round(u * 0.013);

		extPairs.forEach((pair, idx) => {
			const cx = marginSide + idx * colW;
			const align: CanvasTextAlign =
				idx === 0 ? 'left' : idx === cols - 1 ? 'right' : 'center';
			const textX = idx === 0 ? cx : idx === cols - 1 ? cx + colW : cx + colW / 2;
			const maxColW = colW * 0.9;

			ctx.textAlign = align;
			ctx.textBaseline = 'middle';
			ctx.font = `400 ${lblSize}px "IBM Plex Mono", monospace`;
			ctx.fillStyle = muted;
			ctx.fillText(fitText(ctx, pair.label, maxColW), textX, lblY);

			ctx.font = `500 ${valSize}px "IBM Plex Mono", monospace`;
			ctx.fillStyle = ink;
			ctx.fillText(fitText(ctx, pair.value, maxColW), textX, valY);
		});
	}

	return canvas;
}

export const galleryFrame: FrameDefinition = {
	id: 'gallery',
	code: '01',
	name: 'Gallery',
	shortName: 'Gallery',
	tagline: 'Clean matte & exhibition plaque',
	supportsImageRadius: true,
	thumbnailSvg: `<svg width="28" height="34" viewBox="0 0 36 44" fill="none" shape-rendering="crispEdges"><rect width="36" height="44" fill="#faf9f6"/><rect x="4" y="4" width="28" height="26" fill="#52525b"/><rect x="4" y="34" width="10" height="2" fill="#18181b"/><rect x="15" y="34" width="2" height="2" fill="#e04f2a"/><rect x="22" y="34" width="10" height="2" fill="#52525b"/><rect x="4" y="38" width="12" height="1" fill="#a1a1aa"/><rect x="23" y="38" width="9" height="1" fill="#a1a1aa"/></svg>`,
	settings: [
		{
			key: 'theme',
			label: 'Matte theme',
			type: 'segmented',
			options: [
				{ value: 'light', label: 'Light' },
				{ value: 'dark', label: 'Dark' }
			],
			default: 'light'
		}
	],
	render: renderGalleryFrame
};
