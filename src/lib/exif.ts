import exifr from 'exifr';
import type { ExifData } from './types';

function formatShutter(val: unknown): string {
	if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '';
	if (val < 1) {
		const denom = Math.round(1 / val);
		return `1/${denom}s`;
	}
	return `${Number(val.toFixed(1))}s`;
}

function formatAperture(val: unknown): string {
	if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '';
	return `f/${Number(val.toFixed(1))}`;
}

function formatFocalLength(val: unknown): string {
	if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '';
	return `${Math.round(val)}mm`;
}

function formatIso(val: unknown): string {
	if (Array.isArray(val) && val.length > 0) {
		return formatIso(val[0]);
	}
	if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
		return String(Math.round(val));
	}
	if (typeof val === 'string' && val.trim()) {
		return val.trim();
	}
	return '';
}

function cleanModel(make: string, model: string): string {
	const m = model.trim();
	const mk = make.trim();
	if (!m) return '';
	if (mk && m.toLowerCase().startsWith(mk.toLowerCase())) {
		const stripped = m.slice(mk.length).trim();
		return stripped || m;
	}
	return m;
}

function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

function formatDateParts(dt: unknown, fallbackMs?: number): { date: string; time: string } {
	if (dt instanceof Date && !Number.isNaN(dt.getTime())) {
		return {
			date: `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`,
			time: `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`
		};
	}
	if (typeof dt === 'string') {
		const match = dt.trim().match(/^(\d{4})[:\-](\d{2})[:\-](\d{2})(?:[T\s](\d{2}):(\d{2}))?/);
		if (match) {
			return {
				date: `${match[1]}-${match[2]}-${match[3]}`,
				time: match[4] && match[5] ? `${match[4]}:${match[5]}` : ''
			};
		}
	}
	if (fallbackMs) {
		const d = new Date(fallbackMs);
		if (!Number.isNaN(d.getTime())) {
			return {
				date: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
				time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
			};
		}
	}
	return { date: '', time: '' };
}

export function formatFileSize(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return '';
	if (bytes < 1024 * 1024) {
		return `${(bytes / 1024).toFixed(1)} KB`;
	}
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stemFromFilename(name: string): string {
	return name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

function formatWhiteBalance(val: unknown): string {
	if (typeof val === 'string' && val.trim()) {
		return val.trim();
	}
	if (typeof val === 'number') {
		return val === 0 ? 'Auto' : 'Manual';
	}
	return '';
}

function formatExposureBias(val: unknown): string {
	if (typeof val !== 'number' || !Number.isFinite(val)) return '';
	if (val === 0) return '0.0 EV';
	const sign = val > 0 ? '+' : '';
	return `${sign}${val.toFixed(1)} EV`;
}

function formatGps(lat: unknown, lon: unknown): string {
	if (
		typeof lat !== 'number' ||
		typeof lon !== 'number' ||
		!Number.isFinite(lat) ||
		!Number.isFinite(lon)
	) {
		return '';
	}
	const ns = lat >= 0 ? 'N' : 'S';
	const ew = lon >= 0 ? 'E' : 'W';
	return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lon).toFixed(4)}° ${ew}`;
}

function formatAltitude(val: unknown): string {
	if (typeof val !== 'number' || !Number.isFinite(val)) return '';
	return `${Math.round(val)}m`;
}

function strVal(val: unknown): string {
	if (typeof val === 'string') return val.trim();
	if (typeof val === 'number' && Number.isFinite(val)) return String(val);
	return '';
}

function collectAllTags(raw: Record<string, unknown>): Record<string, string> {
	const entries: Array<[string, string]> = [];

	for (const [key, val] of Object.entries(raw)) {
		if (val === null || val === undefined) continue;
		if (val instanceof Uint8Array || ArrayBuffer.isView(val)) continue;

		if (val instanceof Date && !Number.isNaN(val.getTime())) {
			entries.push([key, val.toISOString()]);
		} else if (typeof val === 'string') {
			const trimmed = val.trim();
			if (trimmed && trimmed.length <= 240) {
				entries.push([key, trimmed]);
			}
		} else if (typeof val === 'number' && Number.isFinite(val)) {
			entries.push([key, Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)))]);
		} else if (typeof val === 'boolean') {
			entries.push([key, val ? 'Yes' : 'No']);
		} else if (Array.isArray(val) && val.length > 0 && val.length <= 8) {
			const scalar = val.every(
				(item) => typeof item === 'number' || typeof item === 'string'
			);
			if (scalar) {
				entries.push([key, val.join(', ')]);
			}
		}
	}

	entries.sort(([a], [b]) => a.localeCompare(b));
	return Object.fromEntries(entries);
}

const EXIFR_OPTIONS = {
	tiff: true,
	exif: true,
	gps: true,
	xmp: true,
	iptc: true,
	translateValues: true,
	mergeOutput: true
} as const;

async function tryParseExif(source: File | Blob): Promise<Record<string, unknown> | undefined> {
	try {
		const parsed = (await exifr.parse(source, EXIFR_OPTIONS)) as Record<string, unknown> | undefined;
		if (parsed && typeof parsed === 'object') {
			return parsed;
		}
	} catch {
		return undefined;
	}
	return undefined;
}

function hasPrimaryExifFields(raw: Record<string, unknown> | undefined): boolean {
	if (!raw) return false;
	return Boolean(raw.Make || raw.Model || raw.ExposureTime || raw.FNumber);
}

export async function extractExif(
	file: File,
	width: number,
	height: number,
	fallbackSource?: Blob
): Promise<ExifData> {
	const fallbackDt = formatDateParts(null, file.lastModified);
	const base: ExifData = {
		make: '',
		model: '',
		lens: '',
		focalLength: '',
		focalLength35mm: '',
		aperture: '',
		shutter: '',
		iso: '',
		date: fallbackDt.date,
		time: fallbackDt.time,
		whiteBalance: '',
		exposureBias: '',
		meteringMode: '',
		exposureProgram: '',
		flash: '',
		colorSpace: '',
		filmSimulation: '',
		gps: '',
		altitude: '',
		artist: '',
		copyright: '',
		software: '',
		title: stemFromFilename(file.name),
		filename: file.name,
		fileSize: formatFileSize(file.size),
		width,
		height,
		hasExif: false,
		allTags: {}
	};

	try {
		let raw = await tryParseExif(file);
		if (!hasPrimaryExifFields(raw) && fallbackSource) {
			const fallbackRaw = await tryParseExif(fallbackSource);
			if (fallbackRaw) {
				raw = fallbackRaw;
			}
		}

		if (!raw) {
			return base;
		}

		const make = typeof raw.Make === 'string' ? raw.Make.trim() : '';
		const rawModel = typeof raw.Model === 'string' ? raw.Model.trim() : '';
		const model = cleanModel(make, rawModel);
		const lens = typeof raw.LensModel === 'string' ? raw.LensModel.trim() : '';
		const focalLength = formatFocalLength(raw.FocalLength ?? raw.FocalLengthIn35mmFormat);
		const focalLength35mm = formatFocalLength(raw.FocalLengthIn35mmFormat);
		const aperture = formatAperture(raw.FNumber ?? raw.ApertureValue);
		const shutter = formatShutter(raw.ExposureTime);
		const iso = formatIso(raw.ISO ?? raw.ISOSpeedRatings);
		const dt = formatDateParts(
			raw.DateTimeOriginal ?? raw.CreateDate ?? raw.ModifyDate,
			file.lastModified
		);
		const whiteBalance = formatWhiteBalance(raw.WhiteBalance);
		const exposureBias = formatExposureBias(raw.ExposureCompensation);
		const meteringMode = strVal(raw.MeteringMode);
		const exposureProgram = strVal(raw.ExposureProgram);
		const flash = strVal(raw.Flash);
		const colorSpace = strVal(raw.ColorSpace);
		const filmSimulation = strVal(raw.FilmMode ?? raw.PictureStyle ?? raw.ColorProfile);
		const gps = formatGps(raw.latitude, raw.longitude);
		const altitude = formatAltitude(raw.GPSAltitude);
		const artist = strVal(raw.Artist ?? raw.Creator);
		const copyright = strVal(raw.Copyright);
		const software = strVal(raw.Software);
		const allTags = collectAllTags(raw);

		const hasExif = Boolean(
			make ||
				model ||
				lens ||
				focalLength ||
				aperture ||
				shutter ||
				iso ||
				Object.keys(allTags).length > 0
		);

		return {
			...base,
			make,
			model,
			lens,
			focalLength,
			focalLength35mm,
			aperture,
			shutter,
			iso,
			date: dt.date,
			time: dt.time,
			whiteBalance,
			exposureBias,
			meteringMode,
			exposureProgram,
			flash,
			colorSpace,
			filmSimulation,
			gps,
			altitude,
			artist,
			copyright,
			software,
			hasExif,
			allTags
		};
	} catch {
		return base;
	}
}
