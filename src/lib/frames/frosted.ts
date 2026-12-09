import type { ExifData, FrameDefinition, FrameOptions, FrameSettingValue } from '../types';
import {
	computeDrawDimensions,
	createCanvas,
	fitText,
	getDisplayFocal,
	parseAspectRatio,
	roundedRectPath
} from './helpers';

function drawPill(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	text: string,
	fontSize: number,
	bgColor: string,
	textColor: string,
	padX: number,
	height: number,
	borderColor?: string
): number {
	ctx.font = `500 ${fontSize}px "Inter", sans-serif`;
	const textW = ctx.measureText(text).width;
	const w = textW + padX * 2;
	ctx.save();
	roundedRectPath(ctx, x, y, w, height, height / 2);
	ctx.fillStyle = bgColor;
	ctx.fill();
	if (borderColor) {
		ctx.strokeStyle = borderColor;
		ctx.lineWidth = Math.max(1, height * 0.04);
		ctx.stroke();
	}
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.fillStyle = textColor;
	ctx.fillText(text, x + w / 2, y + height / 2);
	ctx.restore();
	return w;
}

function renderFrostedFrame(
	image: HTMLImageElement,
	exif: ExifData,
	options: FrameOptions,
	_settings: Record<string, FrameSettingValue>,
	maxDim: number
): HTMLCanvasElement {
	const targetRatio = parseAspectRatio(options.aspectRatio);
	let canvasW: number;
	let canvasH: number;
	let photoAreaH: number;
	let u: number;

	if (targetRatio === null) {
		const dims = computeDrawDimensions(image, maxDim);
		u = dims.u;
		canvasW = dims.drawW;
		photoAreaH = dims.drawH;
		canvasH = photoAreaH + Math.round(u * 0.36);
	} else {
		canvasW = targetRatio >= 1 ? maxDim : Math.round(maxDim * targetRatio);
		canvasH = targetRatio >= 1 ? Math.round(maxDim / targetRatio) : maxDim;
		u = Math.max(Math.min(canvasW, canvasH), Math.max(canvasW, canvasH) * 0.42);
		photoAreaH = Math.round(canvasH * 0.68);
	}

	const { canvas, ctx } = createCanvas(canvasW, canvasH);

	const nw = image.naturalWidth || image.width || 1200;
	const nh = image.naturalHeight || image.height || 900;
	const imgAspect = nw / nh;
	const topAspect = canvasW / photoAreaH;
	let sx = 0;
	let sy = 0;
	let sw = nw;
	let sh = nh;
	if (imgAspect > topAspect) {
		sw = sh * topAspect;
		sx = (nw - sw) / 2;
	} else {
		sh = sw / topAspect;
		sy = (nh - sh) / 2;
	}

	const extCanvas = document.createElement('canvas');
	extCanvas.width = canvasW;
	extCanvas.height = canvasH;
	const extCtx = extCanvas.getContext('2d')!;
	extCtx.imageSmoothingEnabled = true;
	extCtx.imageSmoothingQuality = 'high';
	extCtx.drawImage(image, sx, sy, sw, sh, 0, 0, canvasW, photoAreaH);

	const extH = canvasH - photoAreaH;
	if (extH > 0) {
		extCtx.save();
		extCtx.translate(0, photoAreaH * 2);
		extCtx.scale(1, -1);
		extCtx.drawImage(image, sx, sy, sw, sh, 0, 0, canvasW, photoAreaH);
		extCtx.restore();
	}

	const blurPad = 96;
	const blurOff = document.createElement('canvas');
	blurOff.width = Math.max(200, Math.round(canvasW * 0.45)) + blurPad * 2;
	blurOff.height = Math.max(200, Math.round(canvasH * 0.45)) + blurPad * 2;
	const bCtx = blurOff.getContext('2d');

	if (bCtx) {
		bCtx.filter = 'blur(48px) saturate(1.22) brightness(0.76)';
		bCtx.drawImage(extCanvas, 0, 0, blurOff.width, blurOff.height);
		ctx.drawImage(
			blurOff,
			blurPad,
			blurPad,
			blurOff.width - blurPad * 2,
			blurOff.height - blurPad * 2,
			0,
			0,
			canvasW,
			canvasH
		);
	} else {
		ctx.drawImage(extCanvas, 0, 0, canvasW, canvasH);
	}

	const sharpCanvas = document.createElement('canvas');
	sharpCanvas.width = canvasW;
	sharpCanvas.height = canvasH;
	const sCtx = sharpCanvas.getContext('2d')!;
	sCtx.imageSmoothingEnabled = true;
	sCtx.imageSmoothingQuality = 'high';
	sCtx.drawImage(image, sx, sy, sw, sh, 0, 0, canvasW, photoAreaH);

	const fadeStart = Math.round(photoAreaH * 0.84);
	const fadeEnd = photoAreaH;
	sCtx.globalCompositeOperation = 'destination-in';
	const maskGrad = sCtx.createLinearGradient(0, fadeStart, 0, fadeEnd);
	maskGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
	maskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
	sCtx.fillStyle = maskGrad;
	sCtx.fillRect(0, 0, canvasW, canvasH);

	ctx.drawImage(sharpCanvas, 0, 0);

	const scrim = ctx.createLinearGradient(0, fadeStart, 0, canvasH);
	scrim.addColorStop(0, 'rgba(0, 0, 0, 0)');
	scrim.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
	ctx.fillStyle = scrim;
	ctx.fillRect(0, fadeStart, canvasW, canvasH - fadeStart);

	const hasExt = options.showExtendedExif;
	const pad = Math.round(u * (hasExt ? 0.046 : 0.055));
	const contentW = canvasW - pad * 2;

	const primaryPills = [
		getDisplayFocal(exif, options.use35mmFocal),
		exif.aperture,
		exif.shutter,
		exif.iso ? `ISO ${exif.iso}` : '',
		exif.whiteBalance
	]
		.filter(Boolean)
		.map((text) => ({ text, secondary: false }));

	const secondaryPills = hasExt
		? [
				exif.exposureBias,
				exif.exposureProgram,
				exif.meteringMode,
				exif.filmSimulation,
				exif.colorSpace,
				exif.altitude
			]
				.filter(Boolean)
				.slice(0, 5)
				.map((text) => ({ text, secondary: true }))
		: [];

	const allPills = [...primaryPills, ...secondaryPills];

	const pillFont = Math.round(u * (hasExt ? 0.0155 : 0.017));
	const pillH = Math.round(pillFont * 1.95);
	const pillPadX = Math.round(pillFont * 0.85);
	const pillGap = Math.round(u * 0.012);

	ctx.font = `500 ${pillFont}px "Inter", sans-serif`;
	const pillRows: Array<Array<{ text: string; secondary: boolean }>> = [[]];
	let curRowW = 0;
	for (const p of allPills) {
		const pw = ctx.measureText(p.text).width + pillPadX * 2;
		if (pillRows[pillRows.length - 1].length > 0 && curRowW + pillGap + pw > contentW) {
			pillRows.push([p]);
			curRowW = pw;
		} else {
			curRowW += (pillRows[pillRows.length - 1].length > 0 ? pillGap : 0) + pw;
			pillRows[pillRows.length - 1].push(p);
		}
	}

	const pillsBlockH =
		allPills.length > 0 ? pillRows.length * pillH + (pillRows.length - 1) * pillGap : 0;

	let curY = canvasH - pad;

	if (pillsBlockH > 0) {
		curY -= pillsBlockH;
		let py = curY;
		for (const row of pillRows) {
			let px = pad;
			for (const p of row) {
				const drawnW = drawPill(
					ctx,
					px,
					py,
					p.text,
					pillFont,
					p.secondary ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0.17)',
					p.secondary ? 'rgba(255, 255, 255, 0.88)' : '#ffffff',
					pillPadX,
					pillH,
					p.secondary ? 'rgba(255, 255, 255, 0.18)' : undefined
				);
				px += drawnW + pillGap;
			}
			py += pillH + pillGap;
		}
		curY -= Math.round(u * (hasExt ? 0.018 : 0.024));
	}

	const descFont = Math.round(u * 0.019);
	const descLineH = Math.round(descFont * 1.4);
	const line1 = [
		[exif.make, exif.model].filter(Boolean).join(' '),
		exif.lens,
		hasExt && exif.artist ? exif.artist : ''
	]
		.filter(Boolean)
		.join(' · ');
	const line2 = [
		[exif.date, exif.time].filter(Boolean).join(' '),
		exif.gps || (exif.width && exif.height ? `${exif.width}×${exif.height}` : '')
	]
		.filter(Boolean)
		.join(' · ');

	const descLines = [line1, line2].filter(Boolean);
	if (descLines.length > 0) {
		curY -= descLines.length * descLineH;
		ctx.textAlign = 'left';
		ctx.textBaseline = 'top';
		ctx.font = `400 ${descFont}px "Inter", sans-serif`;
		ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
		descLines.forEach((ln, idx) => {
			ctx.fillText(fitText(ctx, ln, contentW), pad, curY + idx * descLineH);
		});
		curY -= Math.round(u * 0.02);
	}

	const titleSize = Math.round(u * 0.036);
	const badgeFont = Math.round(u * 0.0185);
	const badgeH = Math.round(badgeFont * 2.0);
	const badgePadX = Math.round(badgeFont * 0.9);
	const badgeText = exif.model || exif.make || 'EXIF';

	ctx.font = `600 ${badgeFont}px "Inter", sans-serif`;
	const badgeW = Math.min(contentW * 0.34, ctx.measureText(badgeText).width + badgePadX * 2);

	curY -= Math.max(titleSize * 1.15, badgeH);
	const row1MidY = curY + Math.max(titleSize * 1.15, badgeH) / 2;

	drawPill(
		ctx,
		pad + contentW - badgeW,
		row1MidY - badgeH / 2,
		fitText(ctx, badgeText, badgeW - badgePadX * 2),
		badgeFont,
		'rgba(0, 0, 0, 0.38)',
		'#ffffff',
		badgePadX,
		badgeH
	);

	const titleText = exif.title || exif.model || 'Untitled';
	ctx.textAlign = 'left';
	ctx.textBaseline = 'middle';
	ctx.font = `700 ${titleSize}px "Space Grotesk", "Inter", sans-serif`;
	ctx.fillStyle = '#ffffff';
	ctx.fillText(fitText(ctx, titleText, contentW - badgeW - Math.round(u * 0.025)), pad, row1MidY);

	return canvas;
}

export const frostedFrame: FrameDefinition = {
	id: 'frosted',
	code: '03',
	name: 'Frosted',
	shortName: 'Frosted',
	tagline: 'Seamless blur & frosted pills',
	supportsImageRadius: false,
	thumbnailSvg: `<svg width="28" height="34" viewBox="0 0 36 44" fill="none" shape-rendering="crispEdges"><rect width="36" height="44" fill="#334155"/><rect x="0" y="0" width="36" height="26" fill="#64748b"/><rect x="0" y="22" width="36" height="6" fill="#475569"/><rect x="4" y="27" width="16" height="3" fill="#ffffff"/><rect x="25" y="27" width="7" height="3" rx="1" fill="#1e293b"/><rect x="4" y="32" width="22" height="2" fill="#cbd5e1"/><rect x="4" y="37" width="8" height="3" rx="1" fill="#94a3b8"/><rect x="14" y="37" width="8" height="3" rx="1" fill="#94a3b8"/><rect x="24" y="37" width="8" height="3" rx="1" fill="#94a3b8"/></svg>`,
	settings: [],
	render: renderFrostedFrame
};
