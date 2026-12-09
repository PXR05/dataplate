import type { ExifData, FrameDefinition, FrameOptions, FrameSettingValue } from '../types';
import {
	computeFramedLayout,
	createCanvas,
	drawQrCode,
	drawRoundedImage,
	fitText,
	getDisplayFocal,
	radiusFromSetting
} from './helpers';

function buildQrPayload(
	exif: ExifData,
	options: FrameOptions,
	settings: Record<string, FrameSettingValue>
): string {
	const custom = String(settings.qrCustomText ?? '').trim();
	if (custom) return custom;
	const displayFocal = getDisplayFocal(exif, options.use35mmFocal);
	const summary = [
		[exif.make, exif.model].filter(Boolean).join(' '),
		[displayFocal, exif.aperture, exif.shutter, exif.iso ? `ISO ${exif.iso}` : '']
			.filter(Boolean)
			.join(' '),
		exif.date
	]
		.filter(Boolean)
		.join(' | ');
	return summary || exif.filename || 'Dataplate';
}

function renderDataPlateFrame(
	image: HTMLImageElement,
	exif: ExifData,
	options: FrameOptions,
	settings: Record<string, FrameSettingValue>,
	maxDim: number
): HTMLCanvasElement {
	const layout = computeFramedLayout(image, options.aspectRatio, maxDim, 0.05, 0.05, 0.295);
	const { canvasW, canvasH, photoX, photoY, drawW, drawH, u, marginSide, bottomArea } = layout;

	const isDark = settings.theme === 'dark';
	const bg = isDark ? '#16181a' : '#f2f0e8';
	const ink = isDark ? '#e6e5de' : '#18181b';
	const muted = isDark ? 'rgba(230, 229, 222, 0.56)' : 'rgba(24, 24, 27, 0.56)';
	const rule = isDark ? 'rgba(230, 229, 222, 0.25)' : 'rgba(24, 24, 27, 0.28)';
	const accent = '#e04f2a';

	const { canvas, ctx } = createCanvas(canvasW, canvasH);

	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, canvasW, canvasH);

	const imgR = radiusFromSetting(options.imageRadius, u);
	drawRoundedImage(ctx, image, photoX, photoY, drawW, drawH, imgR);

	const gapTop = Math.round(bottomArea * 0.1);
	const bottomPad = Math.round(bottomArea * 0.12);
	const tableX = marginSide;
	const tableY = canvasH - bottomArea + gapTop;
	const tableW = canvasW - marginSide * 2;
	const tableH = bottomArea - gapTop - bottomPad;

	const lineW = Math.max(1, u * 0.0016);
	ctx.strokeStyle = ink;
	ctx.lineWidth = lineW;
	ctx.strokeRect(tableX, tableY, tableW, tableH);

	const headerH = Math.round(tableH * 0.23);
	ctx.beginPath();
	ctx.moveTo(tableX, tableY + headerH);
	ctx.lineTo(tableX + tableW, tableY + headerH);
	ctx.stroke();

	const sq = Math.round(headerH * 0.42);
	const padX = Math.round(u * 0.016);
	ctx.fillStyle = accent;
	ctx.fillRect(tableX + padX, tableY + (headerH - sq) / 2, sq, sq);

	const hdrFont = Math.round(u * 0.015);
	ctx.font = `600 ${hdrFont}px "IBM Plex Mono", monospace`;
	ctx.textBaseline = 'middle';
	ctx.textAlign = 'left';
	ctx.fillStyle = ink;
	ctx.fillText('Dataplate // Spec sheet', tableX + padX + sq * 1.7, tableY + headerH / 2);

	ctx.textAlign = 'right';
	ctx.fillStyle = muted;
	ctx.fillText(
		fitText(ctx, exif.title || exif.filename || 'Untitled', tableW * 0.42),
		tableX + tableW - padX,
		tableY + headerH / 2
	);

	const bodyY = tableY + headerH;
	const bodyH = tableH - headerH;
	const qrColW = Math.max(Math.round(bodyH * 1.05), Math.round(tableW * 0.19));
	const gridW = tableW - qrColW;

	const extended = options.showExtendedExif;
	const cols = extended ? 5 : 4;
	const rows = extended ? 3 : 2;
	const colW = gridW / cols;
	const rowH = bodyH / rows;

	ctx.strokeStyle = rule;
	ctx.lineWidth = Math.max(1, u * 0.0013);

	for (let r = 1; r < rows; r++) {
		const hy = bodyY + rowH * r;
		ctx.beginPath();
		ctx.moveTo(tableX, hy);
		ctx.lineTo(tableX + gridW, hy);
		ctx.stroke();
	}

	for (let c = 1; c <= cols; c++) {
		const vx = tableX + colW * c;
		ctx.beginPath();
		ctx.moveTo(vx, bodyY);
		ctx.lineTo(vx, tableY + tableH);
		ctx.stroke();
	}

	const keySize = Math.round(u * (extended ? 0.01 : 0.012));
	const valSize = Math.round(u * (extended ? 0.0135 : 0.018));
	const cellPad = Math.round(u * (extended ? 0.009 : 0.013));

	const displayFocal = getDisplayFocal(exif, options.use35mmFocal);
	const cells = extended
		? [
				{ key: 'Make', val: exif.make || '—' },
				{ key: 'Model', val: exif.model || '—' },
				{ key: 'Focal', val: displayFocal || '—' },
				{ key: 'Aperture', val: exif.aperture || '—' },
				{ key: 'Shutter', val: exif.shutter || '—' },
				{ key: 'ISO', val: exif.iso || '—' },
				{ key: 'WB', val: exif.whiteBalance || '—' },
				{ key: 'EV', val: exif.exposureBias || '—' },
				{ key: 'Mode', val: exif.exposureProgram || '—' },
				{ key: 'Metering', val: exif.meteringMode || '—' },
				{ key: 'Profile', val: exif.filmSimulation || exif.focalLength35mm || '—' },
				{ key: 'Color', val: exif.colorSpace || '—' },
				{ key: 'Flash', val: exif.flash || '—' },
				{ key: 'Date', val: exif.date || '—' },
				{ key: 'Credit', val: exif.artist || exif.software || exif.altitude || exif.fileSize || '—' }
			]
		: [
				{ key: 'Make', val: exif.make || '—' },
				{ key: 'Model', val: exif.model || '—' },
				{ key: 'Focal', val: displayFocal || '—' },
				{ key: 'Aperture', val: exif.aperture || '—' },
				{ key: 'Shutter', val: exif.shutter || '—' },
				{ key: 'ISO', val: exif.iso || '—' },
				{ key: 'Date', val: exif.date || '—' },
				{ key: 'Size', val: exif.fileSize || `${exif.width}×${exif.height}` }
			];

	cells.forEach((cell, idx) => {
		const row = Math.floor(idx / cols);
		const col = idx % cols;
		const cx = tableX + col * colW + cellPad;
		const cy = bodyY + row * rowH;

		ctx.textAlign = 'left';
		ctx.textBaseline = 'top';
		ctx.font = `500 ${keySize}px "IBM Plex Mono", monospace`;
		ctx.fillStyle = muted;
		ctx.fillText(cell.key, cx, cy + rowH * 0.14);

		const minValSize = Math.max(8, Math.floor(u * 0.0105));
		let cellValSize = valSize;
		ctx.font = `600 ${cellValSize}px "IBM Plex Mono", monospace`;
		const maxCellW = colW - cellPad * 2;
		while (ctx.measureText(cell.val).width > maxCellW && cellValSize > minValSize) {
			cellValSize = Math.max(minValSize, Math.min(cellValSize - 1, Math.floor(cellValSize * 0.92)));
			ctx.font = `600 ${cellValSize}px "IBM Plex Mono", monospace`;
		}
		ctx.fillStyle = ink;
		ctx.fillText(fitText(ctx, cell.val, maxCellW), cx, cy + rowH * 0.44);
	});

	const qrSize = Math.min(qrColW, bodyH) * 0.78;
	const qrX = Math.round(tableX + gridW + (qrColW - qrSize) / 2);
	const qrY = Math.round(bodyY + (bodyH - qrSize) / 2);
	drawQrCode(ctx, qrX, qrY, qrSize, buildQrPayload(exif, options, settings), ink, bg);

	return canvas;
}

export const dataPlateFrame: FrameDefinition = {
	id: 'dataplate',
	code: '04',
	name: 'Dataplate',
	shortName: 'Dataplate',
	tagline: 'Spec sheet & EXIF QR code',
	supportsImageRadius: true,
	thumbnailSvg: `<svg width="28" height="34" viewBox="0 0 36 44" fill="none" shape-rendering="crispEdges"><rect width="36" height="44" fill="#f2f0e8"/><rect x="3" y="3" width="30" height="26" fill="#52525b"/><rect x="3" y="31" width="30" height="10" fill="#f2f0e8" stroke="#18181b" stroke-width="1"/><rect x="5" y="32" width="2" height="2" fill="#e04f2a"/><line x1="3" y1="35" x2="33" y2="35" stroke="#18181b" stroke-width="1"/><line x1="13" y1="35" x2="13" y2="41" stroke="#18181b" stroke-width="1"/><line x1="25" y1="35" x2="25" y2="41" stroke="#18181b" stroke-width="1"/><rect x="27" y="36" width="4" height="4" fill="#18181b"/></svg>`,
	settings: [
		{
			key: 'theme',
			label: 'Plate theme',
			type: 'segmented',
			options: [
				{ value: 'light', label: 'Light' },
				{ value: 'dark', label: 'Dark' }
			],
			default: 'light'
		},
		{
			key: 'qrCustomText',
			label: 'QR content',
			type: 'text',
			placeholder: 'Auto EXIF (or custom URL / text)',
			default: ''
		}
	],
	render: renderDataPlateFrame
};
