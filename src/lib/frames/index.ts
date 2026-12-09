import JSZip from 'jszip';
import type {
	ExifData,
	FrameDefinition,
	FrameDesignId,
	FrameOptions,
	FrameSettingValue,
	PhotoItem
} from '../types';
import { archiveFrame } from './archive';
import { dataPlateFrame } from './dataplate';
import { galleryFrame } from './gallery';
import { applyFrameRadius, radiusFromSetting } from './helpers';
import { frostedFrame } from './frosted';

export const FRAME_DESIGNS: FrameDefinition[] = [
	galleryFrame,
	archiveFrame,
	frostedFrame,
	dataPlateFrame
];

export function getFrameDesign(id: FrameDesignId): FrameDefinition {
	return FRAME_DESIGNS.find((f) => f.id === id) ?? FRAME_DESIGNS[0];
}

export function resolveFrameSettings(
	frame: FrameDefinition,
	options: FrameOptions
): Record<string, FrameSettingValue> {
	const resolved: Record<string, FrameSettingValue> = {};
	const stored = options.custom[frame.id];
	for (const def of frame.settings) {
		resolved[def.key] = stored && def.key in stored ? stored[def.key] : def.default;
	}
	return resolved;
}

export function renderFramedCanvas(
	image: HTMLImageElement,
	exif: ExifData,
	designId: FrameDesignId,
	options: FrameOptions,
	maxDim: number
): HTMLCanvasElement {
	const frame = getFrameDesign(designId);
	const settings = resolveFrameSettings(frame, options);
	const result = frame.render(image, exif, options, settings, maxDim);
	const u = Math.min(result.width, result.height);
	return applyFrameRadius(result, radiusFromSetting(options.frameRadius, u));
}

export async function exportPhotoBlob(
	photo: PhotoItem,
	format: 'png' | 'jpeg',
	quality = 0.94
): Promise<Blob> {
	if (typeof document !== 'undefined' && document.fonts?.ready) {
		await document.fonts.ready;
	}
	const canvas = renderFramedCanvas(photo.image, photo.exif, photo.design, photo.options, 4800);
	const mime = format === 'png' ? 'image/png' : 'image/jpeg';
	return new Promise<Blob>((resolve, reject) => {
		canvas.toBlob(
			(blob) => {
				if (blob) {
					resolve(blob);
				} else {
					reject(new Error('Failed to encode framed image'));
				}
			},
			mime,
			format === 'jpeg' ? quality : undefined
		);
	});
}

export function buildFramedFilename(
	originalName: string,
	design: FrameDesignId,
	format: 'png' | 'jpeg'
): string {
	const stem = originalName.replace(/\.[^.]+$/, '') || 'photo';
	const ext = format === 'png' ? 'png' : 'jpg';
	return `${stem}_${design}.${ext}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportAllAsZip(
	photos: PhotoItem[],
	format: 'png' | 'jpeg',
	quality = 0.94,
	onProgress?: (done: number, total: number) => void
): Promise<Blob> {
	const zip = new JSZip();
	const usedNames = new Map<string, number>();

	for (let i = 0; i < photos.length; i++) {
		const photo = photos[i];
		const blob = await exportPhotoBlob(photo, format, quality);
		let filename = buildFramedFilename(photo.exif.filename, photo.design, format);

		const count = usedNames.get(filename) ?? 0;
		usedNames.set(filename, count + 1);
		if (count > 0) {
			filename = filename.replace(/(\.[^.]+)$/, `_${count + 1}$1`);
		}

		zip.file(filename, blob);
		onProgress?.(i + 1, photos.length);
	}

	return zip.generateAsync({ type: 'blob' });
}
