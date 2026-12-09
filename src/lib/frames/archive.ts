import type { ExifData, FrameDefinition, FrameOptions, FrameSettingValue } from '../types';
import {
	computeFramedLayout,
	createCanvas,
	drawRoundedImage,
	fitText,
	formatExposureTriangle,
	radiusFromSetting,
	roundedRectPath
} from './helpers';

function formatArchiveDateMotif(dateStr: string): { yearTag: string; dayTag: string } {
	const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
	if (match) {
		const yy = match[1].slice(2);
		return {
			yearTag: `2k${yy}`,
			dayTag: `${match[2]} . ${match[3]}`
		};
	}
	return { yearTag: 'Archive', dayTag: 'Log' };
}

function renderArchiveFrame(
	image: HTMLImageElement,
	exif: ExifData,
	options: FrameOptions,
	settings: Record<string, FrameSettingValue>,
	maxDim: number
): HTMLCanvasElement {
	const layout = computeFramedLayout(image, options.aspectRatio, maxDim, 0.072, 0.042, 0.215);
	const { canvasW, canvasH, photoX, photoY, drawW, drawH, u, marginTop, marginSide, bottomArea } =
		layout;

	const isLight = settings.theme === 'light';
	const showGrid = Boolean(settings.showGrid);
	const bg = isLight ? '#f4f2ec' : '#0a0a0c';
	const ink = isLight ? '#18181b' : '#f4f4f5';
	const muted = isLight ? 'rgba(24, 24, 27, 0.56)' : 'rgba(244, 244, 245, 0.54)';
	const textSoft = isLight ? 'rgba(24, 24, 27, 0.84)' : 'rgba(255, 255, 255, 0.85)';
	const divider = isLight ? 'rgba(24, 24, 27, 0.16)' : 'rgba(255, 255, 255, 0.14)';
	const gridColor = isLight ? 'rgba(24, 24, 27, 0.24)' : 'rgba(255, 255, 255, 0.22)';

	const { canvas, ctx } = createCanvas(canvasW, canvasH);

	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, canvasW, canvasH);

	const barW = canvasW - marginSide * 2;
	const hasExt = options.showExtendedExif;

	const microSize = Math.round(u * 0.014);
	ctx.font = `500 ${microSize}px "IBM Plex Mono", monospace`;
	ctx.fillStyle = muted;
	ctx.textBaseline = 'middle';
	ctx.textAlign = 'left';
	ctx.fillText('Archive // Photographic Log', marginSide, marginTop * 0.52);

	if (hasExt) {
		const topSpec = [exif.exposureProgram, exif.meteringMode, exif.colorSpace]
			.filter(Boolean)
			.join(' · ');
		if (topSpec) {
			ctx.textAlign = 'center';
			ctx.fillText(fitText(ctx, topSpec, barW * 0.36), canvasW / 2, marginTop * 0.52);
		}
	}

	ctx.textAlign = 'right';
	const resLabel = exif.width && exif.height ? `${exif.width} × ${exif.height}` : '';
	ctx.fillText(resLabel, canvasW - marginSide, marginTop * 0.52);

	const imgR = radiusFromSetting(options.imageRadius, u);
	drawRoundedImage(ctx, image, photoX, photoY, drawW, drawH, imgR);

	if (showGrid) {
		ctx.save();
		if (imgR > 0) {
			roundedRectPath(ctx, photoX, photoY, drawW, drawH, imgR);
			ctx.clip();
		}
		ctx.strokeStyle = gridColor;
		ctx.lineWidth = Math.max(1, u * 0.0014);
		for (let i = 1; i <= 2; i++) {
			const gx = photoX + (drawW * i) / 3;
			ctx.beginPath();
			ctx.moveTo(gx, photoY);
			ctx.lineTo(gx, photoY + drawH);
			ctx.stroke();

			const gy = photoY + (drawH * i) / 3;
			ctx.beginPath();
			ctx.moveTo(photoX, gy);
			ctx.lineTo(photoX + drawW, gy);
			ctx.stroke();
		}
		ctx.restore();
	}

	const barTop = canvasH - bottomArea;
	const colY = barTop + bottomArea * 0.2;
	const colH = bottomArea * 0.6;

	const col1W = barW * 0.42;
	const titleText = exif.title || exif.model || 'Untitled';
	const titleSize = Math.round(u * 0.04);
	ctx.font = `700 ${titleSize}px "Space Grotesk", "Inter", sans-serif`;
	ctx.fillStyle = ink;
	ctx.textAlign = 'left';
	ctx.textBaseline = 'top';
	ctx.fillText(fitText(ctx, titleText, col1W), marginSide, colY);

	const subText = [
		exif.lens || (exif.make && exif.model ? `${exif.make} ${exif.model}` : ''),
		exif.date
	]
		.filter(Boolean)
		.join('  ·  ');
	const subSize = Math.round(u * 0.015);
	ctx.font = `400 ${subSize}px "IBM Plex Mono", monospace`;
	ctx.fillStyle = muted;
	ctx.fillText(fitText(ctx, subText || 'Documented frame', col1W), marginSide, colY + titleSize * 1.24);

	if (hasExt) {
		const extraCol1 = [exif.filmSimulation, exif.artist || exif.software].filter(Boolean).join(' · ');
		if (extraCol1) {
			ctx.font = `400 ${Math.round(u * 0.0125)}px "IBM Plex Mono", monospace`;
			ctx.fillStyle = muted;
			ctx.fillText(
				fitText(ctx, extraCol1, col1W),
				marginSide,
				colY + titleSize * 1.24 + subSize * 1.45
			);
		}
	}

	const div1X = marginSide + barW * 0.45;
	ctx.strokeStyle = divider;
	ctx.lineWidth = Math.max(1, u * 0.0015);
	ctx.beginPath();
	ctx.moveTo(div1X, colY);
	ctx.lineTo(div1X, colY + colH);
	ctx.stroke();

	const col2X = div1X + barW * 0.03;
	const col2W = barW * 0.16;
	const { yearTag, dayTag } = formatArchiveDateMotif(exif.date);
	const motifSize = Math.round(u * 0.03);
	ctx.font = `600 ${motifSize}px "IBM Plex Mono", monospace`;
	ctx.fillStyle = ink;
	ctx.fillText(yearTag, col2X, colY);
	ctx.fillStyle = muted;
	ctx.fillText(dayTag, col2X, colY + motifSize * 1.12);

	if (hasExt) {
		const col2Extra = [
			exif.whiteBalance ? `${exif.whiteBalance} WB` : '',
			exif.exposureBias
		]
			.filter(Boolean)
			.join(' · ');
		if (col2Extra) {
			ctx.font = `400 ${Math.round(u * 0.0115)}px "IBM Plex Mono", monospace`;
			ctx.fillStyle = muted;
			ctx.fillText(fitText(ctx, col2Extra, col2W), col2X, colY + motifSize * 2.38);
		}
	}

	const col3X = marginSide + barW * 0.65;
	const col3W = barW * 0.35;
	const metaSize = Math.round(u * 0.0135);
	const rowGap = colH / 3;

	ctx.font = `400 ${metaSize}px "IBM Plex Mono", monospace`;
	ctx.textBaseline = 'middle';
	ctx.fillStyle = textSoft;

	const row1Y = colY + rowGap * 0.4;
	const row2Y = colY + rowGap * 1.45;
	const row3Y = colY + rowGap * 2.5;

	const dtLabel =
		[exif.date, exif.time, hasExt ? exif.altitude : ''].filter(Boolean).join(' · ') || 'No date';
	ctx.fillText(fitText(ctx, dtLabel, col3W), col3X, row1Y);

	const fileLabel =
		[exif.filename, exif.fileSize, hasExt ? exif.flash : ''].filter(Boolean).join(' · ') ||
		`${exif.width}×${exif.height}`;
	ctx.fillText(fitText(ctx, fileLabel, col3W), col3X, row2Y);

	const camParts = [
		[exif.make, exif.model].filter(Boolean).join(' '),
		formatExposureTriangle(exif, options.use35mmFocal)
	].filter(Boolean);
	ctx.fillText(fitText(ctx, camParts.join(' · ') || 'Manual', col3W), col3X, row3Y);

	return canvas;
}

export const archiveFrame: FrameDefinition = {
	id: 'archive',
	code: '02',
	name: 'Archive',
	shortName: 'Archive',
	tagline: 'Editorial log & optional 3×3 grid',
	supportsImageRadius: true,
	thumbnailSvg: `<svg width="28" height="34" viewBox="0 0 36 44" fill="none" shape-rendering="crispEdges"><rect width="36" height="44" fill="#0a0a0c"/><rect x="3" y="5" width="30" height="24" fill="#3f3f46"/><line x1="13" y1="5" x2="13" y2="29" stroke="#71717a" stroke-width="1"/><line x1="23" y1="5" x2="23" y2="29" stroke="#71717a" stroke-width="1"/><line x1="3" y1="13" x2="33" y2="13" stroke="#71717a" stroke-width="1"/><line x1="3" y1="21" x2="33" y2="21" stroke="#71717a" stroke-width="1"/><rect x="3" y="33" width="11" height="3" fill="#f4f4f5"/><rect x="17" y="33" width="6" height="5" fill="#a1a1aa"/><rect x="26" y="33" width="7" height="2" fill="#71717a"/><rect x="26" y="37" width="7" height="2" fill="#71717a"/></svg>`,
	settings: [
		{
			key: 'theme',
			label: 'Archive theme',
			type: 'segmented',
			options: [
				{ value: 'light', label: 'Light' },
				{ value: 'dark', label: 'Dark' }
			],
			default: 'dark'
		},
		{
			key: 'showGrid',
			label: '3×3 grid overlay',
			type: 'toggle',
			default: true
		}
	],
	render: renderArchiveFrame
};
