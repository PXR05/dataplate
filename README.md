# Dataplate

A minimal EXIF frame studio that extracts camera metadata locally in your browser and renders it onto clean, exportable photo borders.

## What It Does

- **100% Client-Side EXIF Extraction**: Parses TIFF, EXIF, GPS, XMP, and IPTC metadata (`exifr`) directly in the browser.
- **Multi-Photo Roll**: Drop images anywhere on the page and assign an independent frame design, aspect ratio, and metadata overrides to each photo.
- **Customizable Layouts**:
  - **12 Aspect Ratios**: `Original`, `1:1`, `4:5`, `5:4`, `3:4`, `4:3`, `2:3`, `3:2`, `9:16`, `16:9`, `21:9`, `2:1`.
  - **Rounded Corners**: Independent `Frame radius` and `Image radius` controls.
  - **Extended EXIF**: Toggle extended camera tags on the frame.
  - **Live Metadata Editing**: Edit any primary or extended EXIF field, or inspect all raw parsed tags.
- **Single & Batch Export**: Export individual framed photos (`PNG` or `JPG`) or download the entire roll as a `.zip`.

## Sample Frames

|                   Gallery                   |                Archive                |                    Frosted                    |                 Dataplate                  |
| :-----------------------------------------: | :-----------------------------------: | :-------------------------------------------: | :----------------------------------------: |
| ![Gallery Matte](docs/samples/gallery.webp) | ![Archive](docs/samples/archive.webp) | ![Frosted Telemetry](docs/samples/frost.webp) | ![Data Plate](docs/samples/dataplate.webp) |

## Quick Start

```sh
bun install
bun run dev
```

Typecheck and production build:

```sh
bun run check
bun run build
```

## Adding a New Frame

Frames are **self-contained** `FrameDefinition` modules. Adding a new frame takes 2 steps:

1. **Create `src/lib/frames/<name>.ts`** exporting a `FrameDefinition`:

```ts
import type { FrameDefinition } from "../types";
import { computeFramedLayout, createCanvas, drawRoundedImage, radiusFromSetting } from "./helpers";

export const myFrame: FrameDefinition = {
  id: "myframe",
  code: "05",
  name: "My Frame",
  shortName: "MyFrame",
  tagline: "Short description",
  supportsImageRadius: true,
  thumbnailSvg: `<svg width="28" height="34" viewBox="0 0 36 44" fill="none">...</svg>`,
  settings: [
    {
      key: "theme",
      label: "Theme",
      type: "segmented",
      options: [
        { value: "light", label: "Light" },
        { value: "dark", label: "Dark" },
      ],
      default: "light",
    },
  ],
  render(image, exif, options, settings, maxDim) {
    const layout = computeFramedLayout(image, options.aspectRatio, maxDim, 0.05, 0.05, 0.16);
    const { canvas, ctx } = createCanvas(layout.canvasW, layout.canvasH);
    ctx.fillStyle = settings.theme === "dark" ? "#121214" : "#ffffff";
    ctx.fillRect(0, 0, layout.canvasW, layout.canvasH);
    drawRoundedImage(
      ctx,
      image,
      layout.photoX,
      layout.photoY,
      layout.drawW,
      layout.drawH,
      radiusFromSetting(options.imageRadius, layout.u),
    );
    return canvas;
  },
};
```

2. **Register it in [`src/lib/frames/index.ts`](src/lib/frames/index.ts)**:
   - Import `myFrame` and add it to `FRAME_DESIGNS`.
