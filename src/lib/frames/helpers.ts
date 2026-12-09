import QRCode from 'qrcode';
import type { AspectRatioId, ExifData } from '../types';

export const ASPECT_RATIOS: Array<{ id: AspectRatioId; label: string }> = [
	{ id: 'original', label: 'Original' },
	{ id: '1:1', label: '1:1' },
	{ id: '4:5', label: '4:5' },
	{ id: '5:4', label: '5:4' },
	{ id: '3:4', label: '3:4' },
	{ id: '4:3', label: '4:3' },
	{ id: '2:3', label: '2:3' },
	{ id: '3:2', label: '3:2' },
	{ id: '9:16', label: '9:16' },
	{ id: '16:9', label: '16:9' },
	{ id: '21:9', label: '21:9' },
	{ id: '2:1', label: '2:1' }
];

export function parseAspectRatio(id: AspectRatioId): number | null {
	switch (id) {
		case '1:1':
			return 1;
		case '4:5':
			return 4 / 5;
		case '5:4':
			return 5 / 4;
		case '3:4':
			return 3 / 4;
		case '4:3':
			return 4 / 3;
		case '2:3':
			return 2 / 3;
		case '3:2':
			return 3 / 2;
		case '9:16':
			return 9 / 16;
		case '16:9':
			return 16 / 9;
		case '21:9':
			return 21 / 9;
		case '2:1':
			return 2;
		default:
			return null;
	}
}

export function computeDrawDimensions(
	img: HTMLImageElement,
	maxDim: number
): { drawW: number; drawH: number; u: number } {
	const nw = img.naturalWidth || img.width || 1200;
	const nh = img.naturalHeight || img.height || 900;
	const longest = Math.max(nw, nh);
	const scale = longest > maxDim ? maxDim / longest : 1;
	const drawW = Math.max(1, Math.round(nw * scale));
	const drawH = Math.max(1, Math.round(nh * scale));
	const rawMin = Math.min(drawW, drawH);
	const rawMax = Math.max(drawW, drawH);
	const u = Math.max(rawMin, rawMax * 0.42);
	return { drawW, drawH, u };
}

export interface FramedLayout {
	canvasW: number;
	canvasH: number;
	photoX: number;
	photoY: number;
	drawW: number;
	drawH: number;
	u: number;
	marginTop: number;
	marginSide: number;
	bottomArea: number;
}

export function computeFramedLayout(
	img: HTMLImageElement,
	aspectRatio: AspectRatioId,
	maxDim: number,
	topRatio: number,
	sideRatio: number,
	bottomRatio: number
): FramedLayout {
	const targetRatio = parseAspectRatio(aspectRatio);
	if (targetRatio === null) {
		const { drawW, drawH, u } = computeDrawDimensions(img, maxDim);
		const marginTop = Math.round(u * topRatio);
		const marginSide = Math.round(u * sideRatio);
		const bottomArea = Math.round(u * bottomRatio);
		return {
			canvasW: drawW + marginSide * 2,
			canvasH: marginTop + drawH + bottomArea,
			photoX: marginSide,
			photoY: marginTop,
			drawW,
			drawH,
			u,
			marginTop,
			marginSide,
			bottomArea
		};
	}

	const canvasW = targetRatio >= 1 ? maxDim : Math.round(maxDim * targetRatio);
	const canvasH = targetRatio >= 1 ? Math.round(maxDim / targetRatio) : maxDim;
	const u = Math.max(Math.min(canvasW, canvasH), Math.max(canvasW, canvasH) * 0.42);

	const marginTop = Math.round(u * topRatio);
	const marginSide = Math.round(u * sideRatio);
	const bottomArea = Math.round(u * bottomRatio);

	const availW = Math.max(40, canvasW - marginSide * 2);
	const availH = Math.max(40, canvasH - marginTop - bottomArea);

	const nw = img.naturalWidth || img.width || 1200;
	const nh = img.naturalHeight || img.height || 900;
	const scale = Math.min(availW / nw, availH / nh);
	const drawW = Math.max(1, Math.round(nw * scale));
	const drawH = Math.max(1, Math.round(nh * scale));

	const photoX = Math.round(marginSide + (availW - drawW) / 2);
	const photoY = Math.round(marginTop + (availH - drawH) / 2);

	return {
		canvasW,
		canvasH,
		photoX,
		photoY,
		drawW,
		drawH,
		u,
		marginTop,
		marginSide,
		bottomArea
	};
}

export function createCanvas(width: number, height: number): {
	canvas: HTMLCanvasElement;
	ctx: CanvasRenderingContext2D;
} {
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(width);
	canvas.height = Math.round(height);
	const ctx = canvas.getContext('2d');
	if (!ctx) {
		throw new Error('Could not acquire 2D canvas context');
	}
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	return { canvas, ctx };
}

export function roundedRectPath(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number
): void {
	const radius = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	ctx.moveTo(x + radius, y);
	ctx.lineTo(x + w - radius, y);
	ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
	ctx.lineTo(x + w, y + h - radius);
	ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
	ctx.lineTo(x + radius, y + h);
	ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
	ctx.lineTo(x, y + radius);
	ctx.quadraticCurveTo(x, y, x + radius, y);
	ctx.closePath();
}

export function radiusFromSetting(setting: number, u: number): number {
	if (!Number.isFinite(setting) || setting <= 0) return 0;
	return Math.round((setting / 1000) * u * 1.4);
}

export function drawRoundedImage(
	ctx: CanvasRenderingContext2D,
	image: HTMLImageElement | HTMLCanvasElement,
	x: number,
	y: number,
	w: number,
	h: number,
	radius: number
): void {
	if (radius <= 0) {
		ctx.drawImage(image, x, y, w, h);
		return;
	}
	ctx.save();
	roundedRectPath(ctx, x, y, w, h, radius);
	ctx.clip();
	ctx.drawImage(image, x, y, w, h);
	ctx.restore();
}

export function applyFrameRadius(
	sourceCanvas: HTMLCanvasElement,
	radius: number
): HTMLCanvasElement {
	if (radius <= 0) return sourceCanvas;
	const { canvas, ctx } = createCanvas(sourceCanvas.width, sourceCanvas.height);
	roundedRectPath(ctx, 0, 0, canvas.width, canvas.height, radius);
	ctx.clip();
	ctx.drawImage(sourceCanvas, 0, 0);
	return canvas;
}

export function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
	if (!text) return '';
	if (ctx.measureText(text).width <= maxWidth) return text;
	let lo = 0;
	let hi = text.length;
	while (lo < hi) {
		const mid = Math.ceil((lo + hi) / 2);
		const candidate = text.slice(0, mid) + '…';
		if (ctx.measureText(candidate).width <= maxWidth) {
			lo = mid;
		} else {
			hi = mid - 1;
		}
	}
	return lo > 0 ? text.slice(0, lo) + '…' : '…';
}

export function drawQrCode(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	size: number,
	payload: string,
	darkColor: string,
	lightColor: string
): void {
	const qr = QRCode.create(payload || 'Dataplate', { errorCorrectionLevel: 'L' });
	const count = qr.modules.size;
	const quiet = 2;
	const total = count + quiet * 2;
	const mod = size / total;

	ctx.save();
	ctx.fillStyle = lightColor;
	ctx.fillRect(x, y, size, size);

	ctx.fillStyle = darkColor;
	for (let row = 0; row < count; row++) {
		for (let col = 0; col < count; col++) {
			if (qr.modules.get(row, col)) {
				const rx = Math.floor(x + (col + quiet) * mod);
				const ry = Math.floor(y + (row + quiet) * mod);
				const rw = Math.max(1, Math.ceil(x + (col + quiet + 1) * mod) - rx);
				const rh = Math.max(1, Math.ceil(y + (row + quiet + 1) * mod) - ry);
				ctx.fillRect(rx, ry, rw, rh);
			}
		}
	}
	ctx.restore();
}

export function getDisplayFocal(exif: ExifData, use35mm: boolean): string {
	return use35mm
		? exif.focalLength35mm || exif.focalLength
		: exif.focalLength || exif.focalLength35mm;
}

export function formatExposureTriangle(exif: ExifData, use35mm = false): string {
	const focal = getDisplayFocal(exif, use35mm);
	const parts = [focal, exif.aperture, exif.shutter, exif.iso ? `ISO ${exif.iso}` : ''].filter(
		Boolean
	);
	return parts.join(' ');
}

export function formatExtendedExifLine(exif: ExifData): string {
	const eq35 =
		exif.focalLength35mm && exif.focalLength35mm !== exif.focalLength
			? `${exif.focalLength35mm} eq.`
			: '';
	const wb = exif.whiteBalance ? `${exif.whiteBalance} WB` : '';
	const parts = [
		eq35,
		wb,
		exif.exposureBias,
		exif.exposureProgram,
		exif.meteringMode,
		exif.filmSimulation,
		exif.colorSpace,
		exif.flash,
		exif.altitude,
		exif.artist,
		exif.software,
		exif.copyright
	].filter(Boolean);
	return parts.join('  ·  ');
}

export function collectExtendedExifPairs(
	exif: ExifData,
	use35mm = false
): Array<{ label: string; value: string }> {
	const diffFocal = Boolean(exif.focalLength35mm && exif.focalLength && exif.focalLength35mm !== exif.focalLength);
	const focalExtra = diffFocal
		? use35mm
			? { label: 'Actual', value: exif.focalLength }
			: { label: '35mm eq.', value: exif.focalLength35mm }
		: null;

	const candidates: Array<{ label: string; value: string }> = [
		{ label: 'Mode', value: exif.exposureProgram },
		{ label: 'Metering', value: exif.meteringMode },
		{ label: 'White bal.', value: exif.whiteBalance },
		{ label: 'EV', value: exif.exposureBias },
		{ label: 'Profile', value: exif.filmSimulation },
		{ label: 'Color', value: exif.colorSpace },
		...(focalExtra ? [focalExtra] : []),
		{ label: 'Flash', value: exif.flash },
		{ label: 'Altitude', value: exif.altitude },
		{ label: 'Artist', value: exif.artist },
		{ label: 'Software', value: exif.software },
		{ label: 'Copyright', value: exif.copyright }
	];
	return candidates.filter((item) => Boolean(item.value));
}
