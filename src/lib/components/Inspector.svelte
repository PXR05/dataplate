<script lang="ts">
  import { FRAME_DESIGNS, getFrameDesign } from "#lib/frames";
  import { ASPECT_RATIOS } from "#lib/frames/helpers";
  import type { FrameDesignId, FrameSettingValue, PhotoItem } from "#lib/types";
  import DesignThumb from "./DesignThumb.svelte";
  import PixelIcon from "./PixelIcon.svelte";

  let {
    photo,
    totalPhotos,
    exportFormat = $bindable<"png" | "jpeg">("png"),
    exporting = false,
    onSelectDesign,
    onApplyToAll,
    onResetExif,
    onExportSingle,
  }: {
    photo: PhotoItem;
    totalPhotos: number;
    exportFormat: "png" | "jpeg";
    exporting?: boolean;
    onSelectDesign: (design: FrameDesignId) => void;
    onApplyToAll: () => void;
    onResetExif: () => void;
    onExportSingle: () => void;
  } = $props();

  const activeFrame = $derived(getFrameDesign(photo.design));

  function getSettingValue(key: string, fallback: FrameSettingValue): FrameSettingValue {
    const map = photo.options.custom[activeFrame.id];
    return map && key in map ? map[key] : fallback;
  }

  function setSettingValue(key: string, value: FrameSettingValue) {
    const current = photo.options.custom[activeFrame.id] ?? {};
    photo.options.custom = {
      ...photo.options.custom,
      [activeFrame.id]: { ...current, [key]: value },
    };
  }
</script>

<aside
  class="flex-1 lg:flex-none w-full lg:w-75 shrink-0 border-t lg:border-t-0 lg:border-l border-(--border) bg-(--surface) flex flex-col min-h-0 overflow-hidden"
>
  <div class="flex-1 min-h-0 overflow-y-auto">
    <section class="p-3 lg:p-3.5 border-b border-(--border) space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <h2 class="font-pixel text-xs tracking-wide text-(--muted)">
          Frame design
        </h2>
        {#if totalPhotos > 1}
          <button
            type="button"
            onclick={onApplyToAll}
            class="ui-btn font-pixel text-[11px] px-2 py-0.5"
            title="Apply this design and options to all uploaded photos"
          >
            Apply all
          </button>
        {/if}
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
        {#each FRAME_DESIGNS as design (design.id)}
          {@const selected = photo.design === design.id}
          <button
            type="button"
            onclick={() => onSelectDesign(design.id)}
            class="w-full text-left px-2 py-1.5 border flex items-center gap-2 cursor-pointer transition-colors {selected
              ? 'border-(--accent) bg-(--accent-soft)'
              : 'border-(--border) bg-(--bg) hover:border-(--border-strong) hover:bg-(--surface-hover)'}"
          >
            <DesignThumb design={design.id} />
            <span class="font-pixel text-[11px] lg:text-xs truncate flex-1">
              {design.code}
              {design.name}
            </span>
            {#if selected}
              <span class="text-(--accent) shrink-0">
                <PixelIcon name="check" size={12} />
              </span>
            {/if}
          </button>
        {/each}
      </div>
    </section>

    <details open class="group/opt border-b border-(--border) bg-(--bg)">
      <summary
        class="list-none [&::-webkit-details-marker]:hidden px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer select-none hover:bg-(--surface-hover)"
      >
        <span
          class="flex items-center gap-1.5 font-pixel text-xs tracking-wide text-(--muted)"
        >
          <PixelIcon
            name="right"
            size={11}
            class="shrink-0 transition-transform group-open/opt:rotate-90"
          />
          <span>Options</span>
        </span>
      </summary>

      <div class="px-3.5 pb-3.5 pt-1 space-y-2.5">
        <div class="space-y-1.5">
          <span class="block text-xs text-(--ink)">Ratio</span>
          <div class="grid grid-cols-4 gap-1">
            {#each ASPECT_RATIOS as r (r.id)}
              {@const active = photo.options.aspectRatio === r.id}
              <button
                type="button"
                onclick={() => (photo.options.aspectRatio = r.id)}
                class="px-2 py-1 border font-pixel text-[11px] cursor-pointer transition-colors {active
                  ? 'border-(--ink) bg-(--ink) text-(--surface)'
                  : 'border-(--border) bg-(--surface) text-(--ink) hover:border-(--border-strong)'}"
              >
                {r.label}
              </button>
            {/each}
          </div>
        </div>

        <div class="space-y-2 pt-0.5">
          <label class="block space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span>Frame radius</span>
              <span class="text-[11px] text-(--muted)">
                {photo.options.frameRadius}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="60"
              step="2"
              bind:value={photo.options.frameRadius}
              class="ui-slider"
            />
          </label>

          {#if activeFrame.supportsImageRadius !== false}
            <label class="block space-y-1">
              <div class="flex items-center justify-between text-xs">
                <span>Image radius</span>
                <span class="text-[11px] text-(--muted)">
                  {photo.options.imageRadius}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="60"
                step="2"
                bind:value={photo.options.imageRadius}
                class="ui-slider"
              />
            </label>
          {/if}
        </div>

        <label
          class="flex items-center justify-between gap-2 text-xs cursor-pointer pt-0.5"
        >
          <span>Show extended EXIF</span>
          <input
            type="checkbox"
            bind:checked={photo.options.showExtendedExif}
            class="w-4 h-4 accent-(--accent) cursor-pointer"
          />
        </label>

        <label
          class="flex items-center justify-between gap-2 text-xs cursor-pointer"
        >
          <span>Use 35mm eq. focal</span>
          <input
            type="checkbox"
            bind:checked={photo.options.use35mmFocal}
            class="w-4 h-4 accent-(--accent) cursor-pointer"
          />
        </label>

        {#each activeFrame.settings as setting (setting.key)}
          {#if setting.type === "segmented"}
            {@const val = String(getSettingValue(setting.key, setting.default))}
            <div class="flex items-center justify-between gap-2 text-xs pt-0.5">
              <span>{setting.label}</span>
              <div class="flex border border-(--border)">
                {#each setting.options as opt, idx (opt.value)}
                  <button
                    type="button"
                    onclick={() => setSettingValue(setting.key, opt.value)}
                    class="px-2.5 py-0.5 font-pixel text-[11px] cursor-pointer {idx > 0
                      ? 'border-l border-(--border)'
                      : ''} {val === opt.value
                      ? 'bg-(--ink) text-(--surface)'
                      : 'bg-(--surface) text-(--ink)'}"
                  >
                    {opt.label}
                  </button>
                {/each}
              </div>
            </div>
          {:else if setting.type === "toggle"}
            {@const checked = Boolean(getSettingValue(setting.key, setting.default))}
            <label
              class="flex items-center justify-between gap-2 text-xs cursor-pointer pt-0.5"
            >
              <span>{setting.label}</span>
              <input
                type="checkbox"
                {checked}
                onchange={(e) => setSettingValue(setting.key, e.currentTarget.checked)}
                class="w-4 h-4 accent-(--accent) cursor-pointer"
              />
            </label>
          {:else if setting.type === "text"}
            {@const textVal = String(getSettingValue(setting.key, setting.default))}
            <label class="block space-y-1 pt-0.5">
              <span class="block text-xs">{setting.label}</span>
              <input
                type="text"
                value={textVal}
                oninput={(e) => setSettingValue(setting.key, e.currentTarget.value)}
                placeholder={setting.placeholder ?? ""}
                class="ui-input"
              />
            </label>
          {/if}
        {/each}
      </div>
    </details>

    <details open class="group/exif border-b border-(--border)">
      <summary
        class="list-none [&::-webkit-details-marker]:hidden px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer select-none hover:bg-(--surface-hover)"
      >
        <span
          class="flex items-center gap-1.5 font-pixel text-xs tracking-wide text-(--muted)"
        >
          <PixelIcon
            name="right"
            size={11}
            class="shrink-0 transition-transform group-open/exif:rotate-90"
          />
          <span>Exif metadata</span>
        </span>
        <button
          type="button"
          onclick={(e) => {
            e.preventDefault();
            onResetExif();
          }}
          class="ui-btn inline-flex items-center gap-1 font-pixel text-[11px] px-1.5 py-0.5"
          title="Restore extracted EXIF values"
        >
          <PixelIcon name="reset" size={10} />
          <span>Reset</span>
        </button>
      </summary>

      <div class="px-3.5 pb-3.5 pt-1 grid grid-cols-2 gap-2">
        <label class="col-span-2 block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">Title</span>
          <input
            type="text"
            bind:value={photo.exif.title}
            placeholder="Untitled"
            class="ui-input"
          />
        </label>

        <label class="block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">Make</span>
          <input
            type="text"
            bind:value={photo.exif.make}
            placeholder="Fujifilm"
            class="ui-input"
          />
        </label>

        <label class="block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">Model</span>
          <input
            type="text"
            bind:value={photo.exif.model}
            placeholder="X-T5"
            class="ui-input"
          />
        </label>

        <label class="col-span-2 block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">Lens</span>
          <input
            type="text"
            bind:value={photo.exif.lens}
            placeholder="XF 33mm f/1.4"
            class="ui-input"
          />
        </label>

        <label class="block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">Focal</span>
          <input
            type="text"
            bind:value={photo.exif.focalLength}
            placeholder="33mm"
            class="ui-input"
          />
        </label>

        <label class="block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">
            Aperture
          </span>
          <input
            type="text"
            bind:value={photo.exif.aperture}
            placeholder="f/4.5"
            class="ui-input"
          />
        </label>

        <label class="block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">
            Shutter
          </span>
          <input
            type="text"
            bind:value={photo.exif.shutter}
            placeholder="1/1500s"
            class="ui-input"
          />
        </label>

        <label class="block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">ISO</span>
          <input
            type="text"
            bind:value={photo.exif.iso}
            placeholder="320"
            class="ui-input"
          />
        </label>

        <label class="block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">Date</span>
          <input
            type="text"
            bind:value={photo.exif.date}
            placeholder="2025-07-23"
            class="ui-input"
          />
        </label>

        <label class="block space-y-1">
          <span class="block text-[11px] font-pixel text-(--muted)">Time</span>
          <input
            type="text"
            bind:value={photo.exif.time}
            placeholder="17:11"
            class="ui-input"
          />
        </label>

        <details
          class="group/more col-span-2 mt-1 border-t border-(--border) pt-2"
        >
          <summary
            class="list-none [&::-webkit-details-marker]:hidden flex items-center gap-1.5 cursor-pointer select-none font-pixel text-[11px] text-(--muted) hover:text-(--ink)"
          >
            <PixelIcon
              name="right"
              size={10}
              class="shrink-0 transition-transform group-open/more:rotate-90"
            />
            <span>More EXIF tags</span>
          </summary>
          <div class="mt-2 grid grid-cols-2 gap-2">
            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                35mm eq.
              </span>
              <input
                type="text"
                bind:value={photo.exif.focalLength35mm}
                placeholder="50mm"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                White balance
              </span>
              <input
                type="text"
                bind:value={photo.exif.whiteBalance}
                placeholder="Auto"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                EV bias
              </span>
              <input
                type="text"
                bind:value={photo.exif.exposureBias}
                placeholder="0.0 EV"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                Exposure mode
              </span>
              <input
                type="text"
                bind:value={photo.exif.exposureProgram}
                placeholder="Aperture Priority"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                Metering
              </span>
              <input
                type="text"
                bind:value={photo.exif.meteringMode}
                placeholder="Multi-segment"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                Flash
              </span>
              <input
                type="text"
                bind:value={photo.exif.flash}
                placeholder="Did not fire"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                Color space
              </span>
              <input
                type="text"
                bind:value={photo.exif.colorSpace}
                placeholder="sRGB"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                Profile / Film
              </span>
              <input
                type="text"
                bind:value={photo.exif.filmSimulation}
                placeholder="Provia"
                class="ui-input"
              />
            </label>

            <label class="col-span-2 block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                GPS
              </span>
              <input
                type="text"
                bind:value={photo.exif.gps}
                placeholder="35.3606° N, 138.7274° E"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                Altitude
              </span>
              <input
                type="text"
                bind:value={photo.exif.altitude}
                placeholder="1650m"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                Artist
              </span>
              <input
                type="text"
                bind:value={photo.exif.artist}
                placeholder="Photographer"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                Copyright
              </span>
              <input
                type="text"
                bind:value={photo.exif.copyright}
                placeholder="© 2025"
                class="ui-input"
              />
            </label>

            <label class="block space-y-1">
              <span class="block text-[11px] font-pixel text-(--muted)">
                Software
              </span>
              <input
                type="text"
                bind:value={photo.exif.software}
                placeholder="Firmware / App"
                class="ui-input"
              />
            </label>

            {#if Object.keys(photo.exif.allTags).length > 0}
              <details
                class="group/raw col-span-2 mt-1 border border-(--border) bg-(--bg) p-2"
              >
                <summary
                  class="list-none [&::-webkit-details-marker]:hidden flex items-center gap-1.5 cursor-pointer select-none font-pixel text-[11px] text-(--muted)"
                >
                  <PixelIcon
                    name="right"
                    size={10}
                    class="shrink-0 transition-transform group-open/raw:rotate-90"
                  />
                  <span>
                    All raw tags ({Object.keys(photo.exif.allTags).length})
                  </span>
                </summary>
                <div
                  class="mt-2 max-h-40 overflow-y-auto space-y-1 text-[10px]"
                >
                  {#each Object.entries(photo.exif.allTags) as [tagKey, tagVal] (tagKey)}
                    <div
                      class="flex justify-between gap-2 border-b border-(--border) pb-0.5"
                    >
                      <span class="text-(--muted) truncate">{tagKey}</span>
                      <span
                        class="text-(--ink) text-right truncate max-w-35"
                        title={tagVal}
                      >
                        {tagVal}
                      </span>
                    </div>
                  {/each}
                </div>
              </details>
            {/if}
          </div>
        </details>
      </div>
    </details>
  </div>

  <section
    class="shrink-0 p-3 lg:p-3.5 border-t border-(--border) bg-(--surface) pb-[max(0.75rem,env(safe-area-inset-bottom))"
  >
    <div
      class="flex items-center gap-2 lg:flex-col lg:items-stretch lg:gap-2.5"
    >
      <div class="flex items-center justify-between gap-2 shrink-0">
        <span class="hidden lg:inline font-pixel text-xs text-(--muted)">
          Format
        </span>
        <div class="flex border border-(--border)">
          <button
            type="button"
            onclick={() => (exportFormat = "png")}
            class="px-2.5 py-2 lg:py-0.5 font-pixel text-[11px] cursor-pointer {exportFormat ===
            'png'
              ? 'bg-(--ink) text-(--surface)'
              : 'bg-(--surface) text-(--ink)'}"
          >
            PNG
          </button>
          <button
            type="button"
            onclick={() => (exportFormat = "jpeg")}
            class="px-2.5 py-2 lg:py-0.5 font-pixel text-[11px] cursor-pointer border-l border-(--border) {exportFormat ===
            'jpeg'
              ? 'bg-(--ink) text-(--surface)'
              : 'bg-(--surface) text-(--ink)'}"
          >
            JPG
          </button>
        </div>
      </div>

      <button
        type="button"
        disabled={exporting}
        onclick={onExportSingle}
        class="ui-btn-accent flex-1 lg:w-full py-2 px-3 font-pixel text-xs flex items-center justify-center gap-2"
      >
        <PixelIcon name="download" size={13} />
        <span>{exporting ? "Rendering..." : "Export photo"}</span>
      </button>
    </div>
  </section>
</aside>
