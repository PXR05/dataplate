<script lang="ts">
  import { FILE_ACCEPT } from "#lib/raw";
  import PixelIcon from "./PixelIcon.svelte";

  let {
    onFiles,
    loading = false,
    dragging = false,
  }: {
    onFiles: (files: FileList | File[]) => void;
    loading?: boolean;
    dragging?: boolean;
  } = $props();

  let fileInput: HTMLInputElement | undefined = $state();

  function handleChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    if (input.files?.length) {
      onFiles(input.files);
      input.value = "";
    }
  }
</script>

<div
  role="region"
  aria-label="Upload photos"
  class="flex flex-1 items-center justify-center p-6 transition-colors {dragging
    ? 'bg-(--accent-soft)'
    : 'bg-(--stage)'}"
>
  <div class="w-full max-w-sm text-center flex flex-col items-center gap-4">
    <div class="text-(--muted)">
      <PixelIcon name="upload" size={24} />
    </div>

    <div class="space-y-1">
      <h1 class="font-pixel text-lg tracking-wide">Drop photos anywhere</h1>
      <p class="text-xs text-(--muted) leading-relaxed">
        Extracts EXIF metadata locally. JPEG, PNG, HEIC and camera RAW
        supported.
      </p>
    </div>

    <button
      type="button"
      disabled={loading}
      onclick={() => fileInput?.click()}
      class="ui-btn-accent font-pixel text-xs px-4 py-2 inline-flex items-center gap-2"
    >
      <PixelIcon name="plus" size={13} />
      <span>{loading ? "Loading..." : "Select images"}</span>
    </button>

    <input
      bind:this={fileInput}
      type="file"
      accept={FILE_ACCEPT}
      multiple
      onchange={handleChange}
      class="hidden"
    />
  </div>
</div>
