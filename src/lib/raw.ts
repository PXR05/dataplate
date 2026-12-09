import exifr from 'exifr';

export const RAW_EXTENSIONS: string[] = [
	'arw',
	'dng',
	'nef',
	'cr2',
	'cr3',
	'raf',
	'orf',
	'rw2',
	'pef',
	'srw',
	'nrw',
	'sr2',
	'srf',
	'3fr',
	'erf',
	'kdc',
	'dcr',
	'mrw',
	'mos',
	'iiq',
	'rwl',
	'x3f',
	'fff'
];

const RAW_EXT_SET = new Set(RAW_EXTENSIONS);

export const FILE_ACCEPT = `image/*,${RAW_EXTENSIONS.map((e) => `.${e}`).join(',')},.tif,.tiff`;

function getExtension(name: string): string {
	const idx = name.lastIndexOf('.');
	if (idx < 0 || idx === name.length - 1) return '';
	return name.slice(idx + 1).toLowerCase();
}

export function isRawFile(file: File): boolean {
	return RAW_EXT_SET.has(getExtension(file.name));
}

export function isSupportedImageFile(file: File): boolean {
	return file.type.startsWith('image/') || isRawFile(file) || /\.(tiff?)$/i.test(file.name);
}

export interface EmbeddedJpegMatch {
	start: number;
	end: number;
	width: number;
	height: number;
}

function isUnsupportedSof(marker: number): boolean {
	return (
		marker === 0xc3 ||
		(marker >= 0xc5 && marker <= 0xc7) ||
		(marker >= 0xc9 && marker <= 0xcb) ||
		(marker >= 0xcd && marker <= 0xcf)
	);
}

export function findLargestEmbeddedJpeg(bytes: Uint8Array): EmbeddedJpegMatch | null {
	const candidates: Array<{
		start: number;
		sosEnd: number;
		width: number;
		height: number;
		area: number;
	}> = [];

	const limit = bytes.length - 3;
	for (let i = 0; i < limit; i++) {
		if (bytes[i] !== 0xff || bytes[i + 1] !== 0xd8 || bytes[i + 2] !== 0xff) {
			continue;
		}

		let pos = i + 2;
		let width = 0;
		let height = 0;
		let rejected = false;
		let sosEnd = -1;
		let markers = 0;

		while (pos + 1 < bytes.length && markers < 64) {
			if (bytes[pos] !== 0xff) break;
			while (pos < bytes.length && bytes[pos] === 0xff) {
				pos++;
			}
			if (pos >= bytes.length) break;

			const marker = bytes[pos++];
			if (marker === 0x00 || marker === 0xd9) break;

			// Standalone markers without a length field
			if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
				markers++;
				continue;
			}

			if (pos + 1 >= bytes.length) break;
			const len = (bytes[pos] << 8) | bytes[pos + 1];
			if (len < 2 || pos + len > bytes.length) break;

			if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
				if (len >= 8 && pos + 6 < bytes.length) {
					height = (bytes[pos + 3] << 8) | bytes[pos + 4];
					width = (bytes[pos + 5] << 8) | bytes[pos + 6];
				}
			} else if (isUnsupportedSof(marker)) {
				rejected = true;
				break;
			} else if (marker === 0xda) {
				sosEnd = pos + len;
				break;
			}

			pos += len;
			markers++;
		}

		if (!rejected && sosEnd > 0 && width >= 160 && height >= 160) {
			candidates.push({
				start: i,
				sosEnd,
				width,
				height,
				area: width * height
			});
		}
	}

	if (candidates.length === 0) return null;

	candidates.sort((a, b) => b.area - a.area);
	const winner = candidates[0];

	let end = bytes.length;
	for (let j = winner.sosEnd; j < bytes.length - 1; j++) {
		if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) {
			end = j + 2;
			break;
		}
	}

	return {
		start: winner.start,
		end,
		width: winner.width,
		height: winner.height
	};
}

async function applyExifOrientation(blob: Blob, orientation: number): Promise<Blob> {
	const bitmap = await createImageBitmap(blob);
	try {
		const w = bitmap.width;
		const h = bitmap.height;
		const swap = orientation >= 5 && orientation <= 8;

		const canvas = document.createElement('canvas');
		canvas.width = swap ? h : w;
		canvas.height = swap ? w : h;

		const ctx = canvas.getContext('2d');
		if (!ctx) return blob;

		switch (orientation) {
			case 2:
				ctx.translate(w, 0);
				ctx.scale(-1, 1);
				break;
			case 3:
				ctx.translate(w, h);
				ctx.rotate(Math.PI);
				break;
			case 4:
				ctx.translate(0, h);
				ctx.scale(1, -1);
				break;
			case 5:
				ctx.rotate(Math.PI / 2);
				ctx.scale(1, -1);
				break;
			case 6:
				ctx.translate(h, 0);
				ctx.rotate(Math.PI / 2);
				break;
			case 7:
				ctx.translate(h, w);
				ctx.rotate(Math.PI / 2);
				ctx.scale(-1, 1);
				break;
			case 8:
				ctx.translate(0, w);
				ctx.rotate(-Math.PI / 2);
				break;
		}

		ctx.drawImage(bitmap, 0, 0);

		const rotated = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, 'image/jpeg', 0.95)
		);
		return rotated ?? blob;
	} finally {
		bitmap.close();
	}
}

export async function decodeRawPreview(file: File): Promise<Blob> {
	const bytes = new Uint8Array(await file.arrayBuffer());
	const hit = findLargestEmbeddedJpeg(bytes);
	if (!hit) {
		throw new Error('No embedded preview found');
	}

	let preview = new Blob([bytes.slice(hit.start, hit.end)], { type: 'image/jpeg' });

	const rawOrient = await exifr.orientation(file).catch(() => undefined);
	const previewOrient = await exifr.orientation(preview).catch(() => undefined);

	if (previewOrient === undefined && rawOrient !== undefined && rawOrient >= 2 && rawOrient <= 8) {
		preview = await applyExifOrientation(preview, rawOrient);
	}

	return preview;
}
