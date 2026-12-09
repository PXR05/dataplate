export type FrameDesignId = string;
export type AspectRatioId =
	| 'original'
	| '1:1'
	| '4:5'
	| '5:4'
	| '3:4'
	| '4:3'
	| '2:3'
	| '3:2'
	| '9:16'
	| '16:9'
	| '21:9'
	| '2:1';

export type FrameSettingValue = string | boolean | number;

export type FrameSettingDef =
	| {
			key: string;
			label: string;
			type: 'segmented';
			options: Array<{ value: string; label: string }>;
			default: string;
	  }
	| {
			key: string;
			label: string;
			type: 'toggle';
			default: boolean;
	  }
	| {
			key: string;
			label: string;
			type: 'text';
			placeholder?: string;
			default: string;
	  };

export interface ExifData {
	make: string;
	model: string;
	lens: string;
	focalLength: string;
	focalLength35mm: string;
	aperture: string;
	shutter: string;
	iso: string;
	date: string;
	time: string;
	whiteBalance: string;
	exposureBias: string;
	meteringMode: string;
	exposureProgram: string;
	flash: string;
	colorSpace: string;
	filmSimulation: string;
	gps: string;
	altitude: string;
	artist: string;
	copyright: string;
	software: string;
	title: string;
	filename: string;
	fileSize: string;
	width: number;
	height: number;
	hasExif: boolean;
	allTags: Record<string, string>;
}

export interface FrameOptions {
	aspectRatio: AspectRatioId;
	frameRadius: number;
	imageRadius: number;
	showExtendedExif: boolean;
	use35mmFocal: boolean;
	custom: Record<string, Record<string, FrameSettingValue>>;
}

export interface FrameDefinition {
	id: string;
	code: string;
	name: string;
	shortName: string;
	tagline: string;
	supportsImageRadius?: boolean;
	thumbnailSvg: string;
	settings: FrameSettingDef[];
	render: (
		image: HTMLImageElement,
		exif: ExifData,
		options: FrameOptions,
		settings: Record<string, FrameSettingValue>,
		maxDim: number
	) => HTMLCanvasElement;
}

export interface PhotoItem {
	id: string;
	file?: File;
	objectUrl: string;
	image: HTMLImageElement;
	originalExif: ExifData;
	exif: ExifData;
	design: FrameDesignId;
	options: FrameOptions;
}
