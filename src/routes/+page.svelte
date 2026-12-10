<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import DropZone from "#lib/components/DropZone.svelte";
  import Filmstrip from "#lib/components/Filmstrip.svelte";
  import FramePreview from "#lib/components/FramePreview.svelte";
  import Inspector from "#lib/components/Inspector.svelte";
  import PixelIcon from "#lib/components/PixelIcon.svelte";
  import { extractExif } from "#lib/exif";
  import {
    decodeRawPreview,
    FILE_ACCEPT,
    isRawFile,
    isSupportedImageFile,
  } from "#lib/raw";
  import {
    buildFramedFilename,
    downloadBlob,
    exportAllAsZip,
    exportPhotoBlob,
  } from "#lib/frames";
  import type { FrameDesignId, PhotoItem } from "#lib/types";

  let photos = $state<PhotoItem[]>([]);
  let activeId = $state<string>("");
  let exportFormat = $state<"png" | "jpeg">("png");
  let loadingFiles = $state(false);
  let exportingSingle = $state(false);
  let exportingZip = $state(false);
  let zipProgress = $state("");
  let windowDragging = $state(false);
  let dragDepth = 0;

  let isDark = $state(false);

  let hiddenInput: HTMLInputElement | undefined = $state();

  const activeIndex = $derived(photos.findIndex((p) => p.id === activeId));
  const activePhoto = $derived(
    activeIndex >= 0 ? photos[activeIndex] : undefined,
  );

  function syncResolvedTheme() {
    if (typeof document === "undefined") return;
    const meta = document.querySelector('meta[name="color-scheme"]');
    const content = meta?.getAttribute("content") ?? "light dark";
    if (content === "dark") {
      isDark = true;
    } else if (content === "light") {
      isDark = false;
    } else {
      isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
  }

  function toggleColorScheme() {
    const target = isDark ? "light" : "dark";
    const systemDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    const systemScheme = systemDark ? "dark" : "light";
    const meta = document.querySelector('meta[name="color-scheme"]');

    try {
      if (target === systemScheme) {
        localStorage.removeItem("color-scheme");
        meta?.setAttribute("content", "light dark");
      } else {
        localStorage.setItem("color-scheme", target);
        meta?.setAttribute("content", target);
      }
    } catch {
      meta?.setAttribute("content", target);
    }
    isDark = target === "dark";
  }

  onMount(() => {
    syncResolvedTheme();
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => syncResolvedTheme();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "color-scheme") {
        const meta = document.querySelector('meta[name="color-scheme"]');
        const val =
          e.newValue === "light" || e.newValue === "dark"
            ? e.newValue
            : "light dark";
        meta?.setAttribute("content", val);
        syncResolvedTheme();
      }
    };
    mql.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    return () => {
      mql.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
    };
  });

  function loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to decode image"));
      img.src = url;
    });
  }

  async function handleFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter(isSupportedImageFile);
    if (files.length === 0) return;

    loadingFiles = true;
    try {
      const added: PhotoItem[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        let objectUrl = "";
        let previewBlob: Blob | undefined;
        try {
          let img: HTMLImageElement;
          if (isRawFile(file)) {
            previewBlob = await decodeRawPreview(file);
            objectUrl = URL.createObjectURL(previewBlob);
            img = await loadImage(objectUrl);
          } else {
            objectUrl = URL.createObjectURL(file);
            try {
              img = await loadImage(objectUrl);
            } catch {
              URL.revokeObjectURL(objectUrl);
              objectUrl = "";
              previewBlob = await decodeRawPreview(file);
              objectUrl = URL.createObjectURL(previewBlob);
              img = await loadImage(objectUrl);
            }
          }
          const exif = await extractExif(
            file,
            img.naturalWidth,
            img.naturalHeight,
            previewBlob,
          );
          added.push({
            id: crypto.randomUUID(),
            file,
            objectUrl,
            image: img,
            originalExif: { ...exif },
            exif: { ...exif },
            design: "gallery",
            options: {
              aspectRatio: "original",
              frameRadius: 0,
              imageRadius: 0,
              showExtendedExif: false,
              use35mmFocal: false,
              custom: {},
            },
          });
        } catch (err) {
          if (objectUrl) {
            URL.revokeObjectURL(objectUrl);
          }
          console.warn("Could not open", file.name, err);
        }
      }

      if (added.length > 0) {
        photos = [...photos, ...added];
        activeId = added[0].id;
      }
    } finally {
      loadingFiles = false;
    }
  }

  function handleRemove(id: string) {
    const idx = photos.findIndex((p) => p.id === id);
    if (idx < 0) return;
    const removed = photos[idx];
    URL.revokeObjectURL(removed.objectUrl);
    const next = photos.filter((p) => p.id !== id);
    photos = next;

    if (activeId === id) {
      if (next.length === 0) {
        activeId = "";
      } else {
        const nextIdx = Math.min(idx, next.length - 1);
        activeId = next[nextIdx].id;
      }
    }
  }

  function handleClearAll() {
    for (const p of photos) {
      URL.revokeObjectURL(p.objectUrl);
    }
    photos = [];
    activeId = "";
  }

  function handlePrev() {
    if (photos.length <= 1 || activeIndex < 0) return;
    const prevIdx = (activeIndex - 1 + photos.length) % photos.length;
    activeId = photos[prevIdx].id;
  }

  function handleNext() {
    if (photos.length <= 1 || activeIndex < 0) return;
    const nextIdx = (activeIndex + 1) % photos.length;
    activeId = photos[nextIdx].id;
  }

  function handleSelectDesign(design: FrameDesignId) {
    if (!activePhoto) return;
    activePhoto.design = design;
  }

  function handleApplyToAll() {
    if (!activePhoto) return;
    const d = activePhoto.design;
    const {
      aspectRatio,
      frameRadius,
      imageRadius,
      showExtendedExif,
      use35mmFocal,
      custom,
    } = activePhoto.options;
    for (const p of photos) {
      p.design = d;
      p.options.aspectRatio = aspectRatio;
      p.options.frameRadius = frameRadius;
      p.options.imageRadius = imageRadius;
      p.options.showExtendedExif = showExtendedExif;
      p.options.use35mmFocal = use35mmFocal;
      const clonedCustom: typeof custom = {};
      for (const [k, v] of Object.entries(custom)) {
        clonedCustom[k] = { ...v };
      }
      p.options.custom = clonedCustom;
    }
  }

  function handleResetExif() {
    if (!activePhoto) return;
    activePhoto.exif = {
      ...activePhoto.originalExif,
      allTags: { ...activePhoto.originalExif.allTags },
    };
  }

  async function handleExportSingle() {
    if (!activePhoto || exportingSingle) return;
    exportingSingle = true;
    try {
      const blob = await exportPhotoBlob(activePhoto, exportFormat);
      const filename = buildFramedFilename(
        activePhoto.exif.filename,
        activePhoto.design,
        exportFormat,
      );
      downloadBlob(blob, filename);
    } finally {
      exportingSingle = false;
    }
  }

  async function handleExportAllZip() {
    if (photos.length === 0 || exportingZip) return;
    exportingZip = true;
    zipProgress = `0/${photos.length}`;
    try {
      const blob = await exportAllAsZip(
        photos,
        exportFormat,
        0.94,
        (done, total) => {
          zipProgress = `${done}/${total}`;
        },
      );
      downloadBlob(blob, `dataplate_framed_${photos.length}.zip`);
    } finally {
      exportingZip = false;
      zipProgress = "";
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT")
    ) {
      return;
    }
    if (e.key === "ArrowLeft") {
      handlePrev();
    } else if (e.key === "ArrowRight") {
      handleNext();
    }
  }

  function handleWindowDragEnter(e: DragEvent) {
    if (e.dataTransfer?.types?.includes("Files")) {
      dragDepth++;
      windowDragging = true;
    }
  }

  function handleWindowDragLeave() {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      windowDragging = false;
    }
  }

  function handleWindowDrop(e: DragEvent) {
    e.preventDefault();
    dragDepth = 0;
    windowDragging = false;
    if (e.dataTransfer?.files?.length) {
      handleFiles(e.dataTransfer.files);
    }
  }

  onDestroy(() => {
    for (const p of photos) {
      URL.revokeObjectURL(p.objectUrl);
    }
  });
</script>

<svelte:window
  onkeydown={handleKeydown}
  ondragenter={handleWindowDragEnter}
  ondragover={(e) => e.preventDefault()}
  ondragleave={handleWindowDragLeave}
  ondrop={handleWindowDrop}
/>

<div class="h-dvh flex flex-col overflow-hidden bg-(--bg) text-(--ink)">
  <header
    class="h-11 shrink-0 px-3 sm:px-4 border-b border-(--border) bg-(--surface) flex items-center justify-between gap-2 sm:gap-3"
  >
    <div class="flex items-center gap-2 min-w-0">
      <span
        class="w-5 h-5 shrink-0 bg-(--accent) flex items-center justify-center text-white"
      >
        <PixelIcon name="camera" size={12} />
      </span>
      <span class="font-pixel text-sm tracking-wide truncate">Dataplate</span>
    </div>

    <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
      {#if photos.length > 0}
        <button
          type="button"
          onclick={() => hiddenInput?.click()}
          disabled={loadingFiles}
          class="ui-btn px-2 sm:px-2.5 h-7.5 font-pixel text-xs inline-flex items-center gap-1.5"
          title="Add photos"
        >
          <PixelIcon name="plus" size={11} />
          <span class="hidden sm:inline">Add</span>
        </button>

        <button
          type="button"
          onclick={handleClearAll}
          class="ui-btn px-2 sm:px-2.5 h-7.5 font-pixel text-xs inline-flex items-center gap-1.5"
          title="Clear all photos"
        >
          <PixelIcon name="trash" size={11} />
          <span class="hidden sm:inline">Clear</span>
        </button>

        {#if photos.length > 1}
          <button
            type="button"
            onclick={handleExportAllZip}
            disabled={exportingZip}
            class="ui-btn-accent px-2 sm:px-2.5 h-7.5 font-pixel text-xs inline-flex items-center gap-1.5"
          >
            <PixelIcon name="zip" size={11} />
            <span>{exportingZip ? `${zipProgress}` : "Export all"}</span>
          </button>
        {/if}
      {/if}

      <button
        type="button"
        onclick={toggleColorScheme}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        class="ui-btn px-2 h-7.5 font-pixel text-xs inline-flex items-center gap-1.5"
        title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      >
        <PixelIcon name={isDark ? "sun" : "moon"} size={12} />
        <span class="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
      </button>

      <a
        title="View on GitHub"
        href="https://github.com/PXR05/dataplate"
        target="_blank"
        rel="noopener noreferrer"
        class="ui-btn px-2 h-7.5 font-pixel text-xs inline-flex items-center gap-1.5"
      >
        <PixelIcon name="github" size={14} />
      </a>
    </div>
  </header>

  {#if photos.length === 0}
    <DropZone
      onFiles={handleFiles}
      loading={loadingFiles}
      dragging={windowDragging}
    />
  {:else if activePhoto}
    <main class="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
      <div
        class="h-[46dvh] min-h-57.5 lg:h-auto lg:flex-1 min-w-0 flex flex-col shrink-0 lg:shrink"
      >
        <FramePreview
          photo={activePhoto}
          index={activeIndex}
          total={photos.length}
          onPrev={handlePrev}
          onNext={handleNext}
        />
        <Filmstrip
          {photos}
          {activeId}
          onSelect={(id) => (activeId = id)}
          onRemove={handleRemove}
          onAddClick={() => hiddenInput?.click()}
        />
      </div>

      <Inspector
        photo={activePhoto}
        totalPhotos={photos.length}
        bind:exportFormat
        exporting={exportingSingle}
        onSelectDesign={handleSelectDesign}
        onApplyToAll={handleApplyToAll}
        onResetExif={handleResetExif}
        onExportSingle={handleExportSingle}
      />
    </main>
  {/if}

  <input
    bind:this={hiddenInput}
    type="file"
    accept={FILE_ACCEPT}
    multiple
    onchange={(e) => {
      const input = e.currentTarget as HTMLInputElement;
      if (input.files?.length) {
        handleFiles(input.files);
        input.value = "";
      }
    }}
    class="hidden"
  />

  {#if windowDragging && photos.length > 0}
    <div
      class="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-6 pointer-events-none"
    >
      <p class="font-pixel text-sm tracking-wide text-white">
        Drop images to add
      </p>
    </div>
  {/if}
</div>
