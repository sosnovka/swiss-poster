"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PosterFrame } from "@/components/poster/sheet";
import {
  composeDesign,
  DEFAULT_SEED,
  textureName,
  typePlayName,
} from "@/lib/design";
import { graphicSummary } from "@/lib/marks";
import {
  COLUMN_OPTIONS,
  GUTTER_OPTIONS,
  MARGIN_SCHEMES,
  ROW_OPTIONS,
  marginsFromScheme,
  type GridSpec,
  type MarginScheme,
} from "@/lib/grid";
import { gridSvg, posterSvg } from "@/lib/poster-svg";
import { FORMATS, isSheetFormat, type SheetFormat } from "@/lib/sheet";
import { SAMPLES } from "@/lib/samples";
import { measure, structureText } from "@/lib/summarize";
import { showHeading, showHeadline, showKicker } from "@/lib/type";
import { cn } from "@/lib/utils";

type Snapshot = {
  text: string;
  seed: number;
  grid: Partial<GridSpec> | null;
  ink: number;
  format: SheetFormat;
};

const TEXT_KEY = "raster-draft";
const SEED_KEY = "raster-seed";
const INK_KEY = "raster-ink";
const FORMAT_KEY = "raster-format";

function randomSeed(): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0] || 1;
}

function readSeed(value: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const seed = Number(value);
  return Number.isSafeInteger(seed) ? seed : null;
}

const listeners = new Set<() => void>();

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  return () => listeners.delete(onStoreChange);
}

function emit() {
  listeners.forEach((listener) => listener());
}

function readText(): string {
  try {
    return localStorage.getItem(TEXT_KEY) ?? "";
  } catch {
    return "";
  }
}

function readCurrentSeed(): number {
  try {
    const params = new URLSearchParams(window.location.search);
    return readSeed(params.get("seed")) ?? readSeed(localStorage.getItem(SEED_KEY)) ?? DEFAULT_SEED;
  } catch {
    return DEFAULT_SEED;
  }
}

function writeText(text: string) {
  localStorage.setItem(TEXT_KEY, text);
  emit();
}

function writeSeed(next: number) {
  localStorage.setItem(SEED_KEY, String(next));
  const url = new URL(window.location.href);
  url.searchParams.set("seed", String(next));
  window.history.replaceState(null, "", `${url.pathname}?${url.searchParams.toString()}`);
  emit();
}

function readInk(): number {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("ink");
    if (fromUrl && /^\d+$/.test(fromUrl)) {
      const ink = Number(fromUrl);
      if (Number.isSafeInteger(ink)) return ink;
    }
    if (params.get("seed")) return 0;
    const stored = localStorage.getItem(INK_KEY);
    if (stored && /^\d+$/.test(stored)) return Number(stored);
  } catch {
    return 0;
  }
  return 0;
}

function readFormat(): SheetFormat {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("format");
    if (fromUrl && isSheetFormat(fromUrl)) return fromUrl;
    if (params.get("seed")) return "portrait";
    const stored = localStorage.getItem(FORMAT_KEY);
    if (stored && isSheetFormat(stored)) return stored;
  } catch {
    return "portrait";
  }
  return "portrait";
}

function writeFormat(next: SheetFormat) {
  localStorage.setItem(FORMAT_KEY, next);
  const url = new URL(window.location.href);
  if (next === "portrait") url.searchParams.delete("format");
  else url.searchParams.set("format", next);
  window.history.replaceState(null, "", `${url.pathname}?${url.searchParams.toString()}`);
  emit();
}

function writeInk(next: number) {
  const ink = Math.max(0, next);
  localStorage.setItem(INK_KEY, String(ink));
  const url = new URL(window.location.href);
  if (ink === 0) url.searchParams.delete("ink");
  else url.searchParams.set("ink", String(ink));
  window.history.replaceState(null, "", `${url.pathname}?${url.searchParams.toString()}`);
  emit();
}

export function Studio() {
  const draft = useSyncExternalStore(subscribe, readText, () => "");
  const seed = useSyncExternalStore(subscribe, readCurrentSeed, () => DEFAULT_SEED);
  const ink = useSyncExternalStore(subscribe, readInk, () => 0);
  const format = useSyncExternalStore(subscribe, readFormat, () => "portrait" as SheetFormat);
  const [revealGrid, setRevealGrid] = useState(false);
  const [gridOverride, setGridOverride] = useState<Partial<GridSpec> | null>(null);
  const [saving, setSaving] = useState(false);
  const [exportError, setExportError] = useState("");
  const [canUndo, setCanUndo] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const past = useRef<Snapshot[]>([]);
  const editing = useRef(false);

  const remember = useCallback(() => {
    past.current.push({
      text: readText(),
      seed: readCurrentSeed(),
      grid: gridOverride,
      ink: readInk(),
      format: readFormat(),
    });
    if (past.current.length > 40) past.current.shift();
    setCanUndo(true);
  }, [gridOverride]);

  const undo = useCallback(() => {
    const previous = past.current.pop();
    setCanUndo(past.current.length > 0);
    if (!previous) return;
    editing.current = false;
    setGridOverride(previous.grid);
    writeText(previous.text);
    writeSeed(previous.seed);
    writeInk(previous.ink);
    writeFormat(previous.format);
  }, []);

  const randomize = useCallback(() => {
    setExportError("");
    remember();
    editing.current = false;
    setGridOverride(null);
    writeSeed(randomSeed());
    writeInk(0);
  }, [remember]);

  const recolor = useCallback(() => {
    remember();
    writeInk(readInk() + 1);
  }, [remember]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "TEXTAREA" || target.tagName === "INPUT" || target.isContentEditable)
      ) {
        return;
      }
      if (event.key.toLowerCase() === "r" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        randomize();
      }
      if (event.key === " " && event.target === document.body) {
        event.preventDefault();
        recolor();
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [randomize, undo, recolor]);

  const copy = useMemo(() => structureText(draft, seed), [draft, seed]);
  const design = useMemo(
    () => composeDesign(seed, gridOverride ?? undefined, ink, format),
    [seed, gridOverride, ink, format],
  );
  const counted = measure(draft);

  async function savePng() {
    const node = sheetRef.current;
    if (!node) return;
    setSaving(true);
    setExportError("");
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: design.palette.paper,
        width: design.composition.geom.width,
        height: design.composition.geom.height,
      });
      const link = document.createElement("a");
      link.href = url;
      link.download = `raster-${design.job.toLowerCase()}.png`;
      link.click();
    } catch {
      setExportError("The PNG could not be written. Print still sends the sheet to paper.");
    } finally {
      setSaving(false);
    }
  }

  function saveSvg() {
    setExportError("");
    try {
      const job = design.job.toLowerCase();
      downloadSvg(posterSvg(design, copy), `raster-${job}.svg`);
      window.setTimeout(() => downloadSvg(gridSvg(design), `raster-${job}-grid.svg`), 250);
    } catch {
      setExportError("The SVG could not be written.");
    }
  }

  function downloadSvg(svg: string, filename: string) {
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const control =
    "h-11 rounded-none border-[#161616] bg-[#F4F1EA] px-3 text-[13px] font-medium text-[#161616] hover:bg-[#161616] hover:text-[#F4F1EA]";

  return (
    <div className="studio flex min-h-dvh flex-col bg-[#D4CFC5] text-[#161616] lg:grid lg:h-dvh lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)] lg:overflow-hidden">
      <aside className="no-print order-2 flex flex-col bg-[#F4F1EA] lg:order-1 lg:overflow-y-auto lg:border-r lg:border-[#161616]">
        <div className="h-2 bg-[#E30613]" />
        <div className="flex flex-1 flex-col gap-6 px-5 py-5 sm:px-6">
          <header>
            <div className="flex items-center gap-3">
              <span className="h-3.5 w-3.5 bg-[#161616]" />
              <span className="h-3.5 w-3.5 rounded-full bg-[#E30613]" />
              <p className="text-[28px] leading-none font-semibold">Raster</p>
            </div>
            <p className="mt-3 text-[13px]">International typographic style</p>
            <p className="mt-3 max-w-[36ch] text-[14px] leading-snug">
              Paste any writing. Raster reduces it to a hierarchy and locks that hierarchy to a modular grid.
            </p>
          </header>

          <div className="grid grid-cols-2 gap-2">
            <Button type="button" className={cn(control, "col-span-2 h-12 bg-[#161616] text-[#F4F1EA] hover:bg-[#E30613]")} onClick={randomize}>
              <span className="mr-2 h-2.5 w-2.5 bg-[#E30613]" />
              Randomize
              <span className="ml-auto text-[11px] opacity-70">R</span>
            </Button>
            <Button type="button" variant="outline" className={control} onClick={undo} disabled={!canUndo}>
              Undo
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-pressed={revealGrid}
              className={cn(control, revealGrid && "bg-[#161616] text-[#F4F1EA]")}
              onClick={() => setRevealGrid((value) => !value)}
            >
              {revealGrid ? "Hide grid" : "Show grid"}
            </Button>
            <Button type="button" variant="outline" className={control} onClick={() => void savePng()} disabled={saving}>
              {saving ? "Saving" : "Save PNG"}
            </Button>
            <Button type="button" variant="outline" className={control} onClick={saveSvg}>
              Save SVG
            </Button>
            <Button type="button" variant="outline" className={control} onClick={() => window.print()}>
              Print
            </Button>
            <Button
              type="button"
              variant="outline"
              className={control}
              onClick={() => {
                remember();
                editing.current = false;
                writeText("");
              }}
            >
              Clear
            </Button>
          </div>
          <div>
            <p className="text-[13px] font-medium">Format</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {(Object.keys(FORMATS) as SheetFormat[]).map((option) => (
                <Button
                  key={option}
                  type="button"
                  variant="outline"
                  aria-pressed={format === option}
                  className={`h-8 rounded-none border-[#161616] px-2 text-[13px] ${format === option ? "bg-[#161616] text-[#F4F1EA]" : "bg-[#F4F1EA]"}`}
                  onClick={() => {
                    if (option === format) return;
                    remember();
                    writeFormat(option);
                    if (gridOverride) {
                      setGridOverride({
                        ...gridOverride,
                        format: option,
                        margins: marginsFromScheme(gridOverride.margins?.scheme ?? design.spec.margins.scheme, option),
                      });
                    }
                  }}
                >
                  {FORMATS[option].name}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-[12px] text-[#5c564c]">
              {FORMATS[format].width} × {FORMATS[format].height}
              {format === "square" ? " · cover" : ""}
            </p>
          </div>
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-medium">Palette</p>
              <Button
                type="button"
                variant="outline"
                className="h-8 rounded-none border-[#161616] bg-[#F4F1EA] px-2 text-[13px]"
                onClick={recolor}
              >
                New colors
              </Button>
            </div>
            <div className="mt-2 flex gap-1" role="img" aria-label={design.palette.name}>
              {design.palette.swatches.map((swatch, index) => (
                <span key={`${swatch}-${index}`} className="h-8 flex-1 border border-[#161616]" style={{ background: swatch }} />
              ))}
            </div>
            <p className="mt-2 text-[12px] text-[#5c564c]">{design.palette.name}</p>
          </div>
          {exportError ? (
            <p role="alert" className="text-[13px] leading-snug">
              {exportError}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor="source" className="text-[13px]">
                Source
              </Label>
              <p className="text-[13px] text-[#5c564c]">
                {counted.count} {counted.unit}
              </p>
            </div>
            <Textarea
              id="source"
              value={draft}
              onChange={(event) => {
                if (!editing.current) {
                  remember();
                  editing.current = true;
                }
                writeText(event.target.value);
              }}
              onBlur={() => {
                editing.current = false;
              }}
              rows={8}
              placeholder="A paragraph, a set of notes, a list, or a rough thought."
              className="min-h-44 rounded-none border-[#161616] bg-[#F7F4EC] px-3 py-3 text-[15px] leading-relaxed text-[#161616] placeholder:text-[#8a8478]"
            />
            <p className="text-[13px] leading-snug text-[#3f3c38]">
              {copy.mode === "empty"
                ? "A specimen is on the sheet. Paste text, or load a sample, and the sheet is reset in levels."
                : copy.truncated
                  ? "The first 12,000 characters are on the sheet."
                  : "Levels on the sheet: kicker, headline, deck, numbered sections, pull, margin."}
            </p>
          </div>

          <div>
            <p className="text-[13px]">Samples</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SAMPLES.map((sample) => (
                <Button
                  key={sample.id}
                  type="button"
                  variant="outline"
                  className={cn(control, "h-9 px-3")}
                  onClick={() => {
                    remember();
                    editing.current = false;
                    setGridOverride(null);
                    writeText(sample.text);
                    writeSeed(randomSeed());
                    writeInk(0);
                  }}
                >
                  {sample.label}
                </Button>
              ))}
            </div>
          </div>

          <section aria-label="Hierarchy">
            <h2 className="text-[13px] font-medium">Hierarchy</h2>
            <ol className="mt-3 flex list-none flex-col">
              <Level n="01" label="Kicker" value={showKicker(copy.kicker)} />
              <Level n="02" label="Headline" value={showHeadline(copy.headline)} />
              <Level n="03" label="Deck" value={copy.deck || "—"} />
              <li className="grid grid-cols-[36px_1fr] gap-3 border-t border-[#161616] py-2">
                <span className="text-[13px]">04</span>
                <div>
                  <p className="text-[12px] text-[#5c564c]">Sections</p>
                  <ol className="mt-2 flex list-none flex-col gap-2">
                    {copy.sections.map((section) => (
                      <li key={section.n}>
                        <p className="text-[13px] font-medium">
                          {section.n} {showHeading(section.heading)}
                        </p>
                        {section.body ? <p className="text-[13px] leading-snug text-[#3f3c38]">{section.body}</p> : null}
                      </li>
                    ))}
                  </ol>
                </div>
              </li>
              <Level n="05" label="Pull" value={copy.pull || "—"} />
              <Level n="06" label="Margin" value={copy.keywords.join(" · ") || "—"} />
            </ol>
          </section>

          <section aria-label="System">
            <h2 className="text-[13px] font-medium">Grid</h2>
            <div className="mt-3 flex flex-col gap-3">
              <Choice
                label="Columns"
                value={design.spec.columns}
                options={COLUMN_OPTIONS}
                onPick={(columns) => {
                  remember();
                  setGridOverride({ ...design.spec, columns });
                }}
              />
              <Choice
                label="Rows"
                value={design.spec.rows}
                options={ROW_OPTIONS}
                onPick={(rows) => {
                  remember();
                  setGridOverride({ ...design.spec, rows });
                }}
              />
              <Choice
                label="Gap"
                value={design.spec.gutter}
                options={GUTTER_OPTIONS}
                onPick={(gutter) => {
                  remember();
                  setGridOverride({ ...design.spec, gutter });
                }}
              />
            </div>
            <div className="mt-3">
              <p className="text-[12px] text-[#5c564c]">Margins</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {(Object.keys(MARGIN_SCHEMES) as MarginScheme[]).map((scheme) => (
                  <Button
                    key={scheme}
                    type="button"
                    variant="outline"
                    aria-pressed={design.spec.margins.scheme === scheme}
                    className={`h-8 rounded-none border-[#161616] px-2 text-[13px] ${design.spec.margins.scheme === scheme ? "bg-[#161616] text-[#F4F1EA]" : "bg-[#F4F1EA]"}`}
                    onClick={() => {
                      remember();
                      setGridOverride({ ...design.spec, margins: marginsFromScheme(scheme) });
                    }}
                  >
                    {MARGIN_SCHEMES[scheme].name}
                  </Button>
                ))}
              </div>
              <p className="mt-2 text-[12px] text-[#5c564c]">
                Left {design.spec.margins.left} · head {design.spec.margins.top} · right {design.spec.margins.right} · foot {design.spec.margins.bottom}
              </p>
            </div>
            <p className="mt-2 text-[12px] text-[#5c564c]">{design.grid}</p>
            <p className="text-[12px] text-[#5c564c]">{design.division}</p>
          </section>

          <section aria-label="System">
            <h2 className="text-[13px] font-medium">Sheet</h2>
            <dl className="mt-3 grid grid-cols-[88px_1fr] gap-y-1 text-[13px]">
              <dt className="text-[#5c564c]">Layout</dt>
              <dd>{design.layoutName}</dd>
              <dt className="text-[#5c564c]">Ink</dt>
              <dd>{design.palette.name}</dd>
              <dt className="text-[#5c564c]">Figures</dt>
              <dd>{graphicSummary(design.graphics) || "Type"}</dd>
              <dt className="text-[#5c564c]">Type</dt>
              <dd>{typePlayName(design.typePlay)}</dd>
              <dt className="text-[#5c564c]">Texture</dt>
              <dd>{textureName(design.texture)}</dd>
              <dt className="text-[#5c564c]">Setting</dt>
              <dd>{design.treatment}</dd>
              <dt className="text-[#5c564c]">Job</dt>
              <dd>{design.job}</dd>
            </dl>
          </section>

          <p className="mt-auto pt-2 text-[12px] leading-relaxed text-[#5c564c]">
            The text stays in this browser. Nothing is uploaded.
          </p>
        </div>
      </aside>

      <main className="order-1 flex min-h-0 flex-col lg:order-2 lg:h-dvh">
        <div className="no-print flex items-center justify-between gap-3 px-4 pt-3 text-[12px] sm:px-6">
          <span>Proof</span>
          <span className="truncate">
            {FORMATS[format].name} · {design.layoutName} · {design.palette.name}
          </span>
          <span>{design.job}</span>
        </div>
        <div className="h-[62dvh] min-h-0 px-3 py-3 sm:px-6 lg:h-auto lg:flex-1">
          <PosterFrame
            copy={copy}
            design={design}
            revealGrid={revealGrid}
            sheetRef={sheetRef}
          />
        </div>
        <p className="sr-only" aria-live="polite">
          {design.layoutName}, {design.palette.name}. Headline: {copy.headline}
        </p>
      </main>
    </div>
  );
}

function Choice<T extends number>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onPick: (option: T) => void;
}) {
  return (
    <div>
      <p className="text-[12px] text-[#5c564c]">{label}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {options.map((option) => (
          <Button
            key={option}
            type="button"
            variant="outline"
            aria-pressed={option === value}
            className={`h-8 rounded-none border-[#161616] px-2 text-[13px] ${option === value ? "bg-[#161616] text-[#F4F1EA]" : "bg-[#F4F1EA]"}`}
            onClick={() => onPick(option)}
          >
            {option}
          </Button>
        ))}
      </div>
    </div>
  );
}

function Level({ n, label, value }: { n: string; label: string; value: string }) {
  return (
    <li className="grid grid-cols-[36px_1fr] gap-3 border-t border-[#161616] py-2">
      <span className="text-[13px]">{n}</span>
      <div className="min-w-0">
        <p className="text-[12px] text-[#5c564c]">{label}</p>
        <p className="text-[14px] leading-snug">{value}</p>
      </div>
    </li>
  );
}
