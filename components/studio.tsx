"use client";

import {
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
  useSyncExternalStore,
} from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Grid3X3,
  Redo2,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Undo2,
  RectangleVertical,
  Square,
  RectangleHorizontal,
  LockKeyhole,
  LockKeyholeOpen,
  Dices,
  Maximize,
  Minimize,
} from "lucide-react";
import { PosterFrame } from "./poster/sheet";
import { composeDesign, DEFAULT_SEED, type Texture } from "@/lib/design";
import { FAMILIES, GRAPHIC_PAGES, PAGE_SIZE, plate } from "@/lib/prints";
import {
  STOCKS,
  stock,
  LAYOUT_NAMES,
  STYLES,
  type Edition,
} from "@/lib/edition";
import { isDark } from "@/lib/color";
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
import {
  FORMATS,
  FORMAT_IDS,
  isSheetFormat,
  type SheetFormat,
} from "@/lib/sheet";
import { CONCERT, SAMPLES } from "@/lib/samples";
import { structureText } from "@/lib/summarize";

type Draft = {
  text: string;
  seed: number;
  ink: number;
  format: SheetFormat;
  grid?: Partial<GridSpec>;
  print?: Partial<Edition>;
  stock?: number;
  paletteSeed?: number;
  texture?: Texture;
};
const initial: Draft = {
  text: CONCERT,
  seed: DEFAULT_SEED,
  ink: 0,
  format: "portrait",
};
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;
const samples = [
  { id: "concert", label: "Musica viva", text: CONCERT },
  ...SAMPLES,
];
const formats = [RectangleVertical, Square, RectangleHorizontal];
const subscribe = () => () => {};
function restore(): Draft {
  try {
    const params = new URLSearchParams(location.search);
    const read = (key: string) =>
      params.get(key) ?? localStorage.getItem("raster-" + key);
    const format = params.has("seed") ? params.get("format") : read("format");
    const seed = Number(read("seed")) || DEFAULT_SEED;
    const saved = JSON.parse(localStorage.getItem("raster-settings") || "null");
    return {
      ...initial,
      ...(seed === saved?.seed && !params.has("seed") ? saved : {}),
      text: localStorage.getItem("raster-draft") ?? CONCERT,
      seed,
      ink: Number(params.has("seed") ? params.get("ink") : read("ink")) || 0,
      format: format && isSheetFormat(format) ? format : "portrait",
    };
  } catch {
    return initial;
  }
}
function compose(s: Draft) {
  const d = composeDesign(s.seed, s.grid, s.ink, s.format);
  const palette =
    s.stock != null
      ? stock(s.stock)
      : s.paletteSeed != null
        ? composeDesign(s.paletteSeed, undefined, s.ink).palette
        : d.palette;
  return {
    ...d,
    palette,
    darkPaper: isDark(palette.paper),
    edition: { ...d.edition, ...s.print },
    texture: s.texture ?? d.texture,
  };
}
function download(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}
function vector(body: string, name: string) {
  const url = URL.createObjectURL(new Blob([body], { type: "image/svg+xml" }));
  download(url, name + ".svg");
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
const thumbnails = FAMILIES.map((family) =>
  plate(
    { family, density: 9, rotation: 0, variant: 42 },
    {
      paper: "#fff",
      ink: "currentColor",
      accent: "var(--plate-accent)",
      second: "var(--plate-second)",
    },
  ),
);

export function Studio() {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return ready ? <Workspace /> : null;
}
function Workspace() {
  const [s, set] = useState(restore);
  const [tab, setTab] = useState("Design");
  const [grid, showGrid] = useState(false);
  const [focus, setFocus] = useState(false);
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [batch, setBatch] = useState(0);
  const [locks, lock] = useState<string[]>([]);
  const past = useRef<Draft[]>([]),
    future = useRef<Draft[]>([]);
  const editing = useRef(false);
  const sheet = useRef<HTMLDivElement>(null);
  const d = useMemo(() => compose(s), [s]);
  const e = d.edition;
  const [browsing, browse] = useState<number | null>(null);
  const page = browsing ?? Math.floor(FAMILIES.indexOf(e.family) / PAGE_SIZE);
  const copy = useMemo(() => structureText(s.text, s.seed), [s.text, s.seed]);
  const change = useCallback(
    (patch: Partial<Draft>, continuous = false) => {
      if (!continuous || !editing.current)
        past.current = [...past.current.slice(-39), s];
      editing.current = continuous;
      future.current = [];
      if (
        patch.seed != null ||
        (patch.print?.family !== s.print?.family && patch.print)
      )
        browse(null);
      set({ ...s, ...patch });
    },
    [s],
  );
  const end = () => {
    editing.current = false;
  };
  const print = (patch: Partial<Edition>, continuous = false) =>
    change({ print: { ...s.print, ...patch } }, continuous);
  const undo = useCallback(
    (redo = false) => {
      const next = (redo ? future : past).current.pop();
      if (next) {
        end();
        (redo ? past : future).current.push(s);
        browse(null);
        set(next);
      }
    },
    [s],
  );
  useEffect(() => {
    try {
      const { text, ...settings } = s;
      localStorage.setItem("raster-settings", JSON.stringify(settings));
      for (const [key, value] of Object.entries({
        draft: text,
        seed: s.seed,
        ink: s.ink,
        format: s.format,
      }))
        localStorage.setItem("raster-" + key, String(value));
      const url = new URL(location.href);
      for (const key of ["seed", "format", "ink"]) url.searchParams.delete(key);
      if (
        !s.grid &&
        !s.texture &&
        s.stock == null &&
        s.paletteSeed == null &&
        !Object.keys(s.print ?? {}).length
      ) {
        if (s.seed !== DEFAULT_SEED || s.ink)
          url.searchParams.set("seed", String(s.seed));
        if (s.ink) url.searchParams.set("ink", String(s.ink));
        if (s.format !== "portrait") url.searchParams.set("format", s.format);
      }
      history.replaceState(null, "", url);
    } catch {
      /* Editing also works with browser storage disabled. */
    }
  }, [s]);
  const roll = useCallback(
    (seed: number): Draft => {
      const print: Partial<Edition> = {};
      if (locks.includes("Graphic"))
        Object.assign(print, {
          family: e.family,
          density: e.density,
          variant: e.variant,
          rotation: e.rotation,
          zoom: e.zoom,
        });
      if (locks.includes("Layout")) print.layout = e.layout;
      if (locks.includes("Type")) print.style = e.style;
      return {
        text: s.text,
        seed,
        format: s.format,
        print,
        ink: 0,
        texture: s.texture,
        grid: locks.includes("Grid") ? d.spec : undefined,
        stock: undefined,
        paletteSeed: undefined,
        ...(locks.includes("Palette")
          ? { paletteSeed: s.paletteSeed ?? s.seed, ink: s.ink, stock: s.stock }
          : {}),
      };
    },
    [s, e, d, locks],
  );
  const randomize = useCallback(() => change(roll(random())), [change, roll]);
  const colors = useCallback(
    () => change({ stock: undefined, ink: s.ink + 1, paletteSeed: undefined }),
    [s.ink, change],
  );
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        setFocus(false);
      }
      if (
        event.target instanceof HTMLElement &&
        event.target.matches("input,textarea,select")
      )
        return;
      if ((event.metaKey || event.ctrlKey) && event.key === "z") {
        event.preventDefault();
        undo(event.shiftKey);
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === "r") randomize();
      if (event.key === " " && event.target === document.body) {
        event.preventDefault();
        colors();
      }
      if (event.key.toLowerCase() === "g") showGrid((v) => !v);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [randomize, undo, colors]);
  const variants = useMemo(
    () =>
      [375, 231, 713, 675, 909, 303].map((seed, i) => {
        const next = roll((seed + batch) >>> 0);
        if (!batch) {
          if (!locks.includes("Palette")) next.stock = [1, 2, 3, 5, 7, 4][i];
          if (!locks.includes("Graphic"))
            next.print = {
              ...next.print,
              family: FAMILIES[[5, 4, 3, 9, 2, 1][i]],
              rotation: 0,
              zoom: 100,
            };
          if (!locks.includes("Layout"))
            next.print = {
              ...next.print,
              layout: LAYOUT_NAMES[[1, 2, 0, 8, 6, 11][i]],
            };
        }
        const design = compose(next);
        return {
          next,
          svg: posterSvg(design, structureText(next.text, next.seed)),
        };
      }),
    [batch, roll, locks],
  );
  const exportFile = async (kind: string) => {
    setMenu(false);
    setError("");
    const name = "raster-" + d.job.toLowerCase();
    if (kind === "Print") {
      window.print();
      return;
    }
    if (kind === "Save SVG") {
      vector(posterSvg(d, copy), name);
      setTimeout(() => vector(gridSvg(d), name + "-grid"), 250);
      return;
    }
    if (!sheet.current) return;
    setBusy(true);
    try {
      const { toPng } = await import("html-to-image");
      download(
        await toPng(sheet.current, {
          pixelRatio: 2,
          skipFonts: true,
          style: { animation: "none" },
          filter: (node) =>
            !(node instanceof Element && node.hasAttribute("data-grid")),
        }),
        name + ".png",
      );
    } catch {
      setError("Could not save PNG. Try SVG or print.");
    } finally {
      setBusy(false);
    }
  };
  function pin(name: string) {
    const on = locks.includes(name);
    const Icon = on ? LockKeyhole : LockKeyholeOpen;
    return (
      <button
        title={
          (on ? "Unlock " : "Lock ") + name.toLowerCase() + " during randomize"
        }
        aria-pressed={on}
        onClick={() =>
          lock(on ? locks.filter((x) => x !== name) : [...locks, name])
        }
      >
        <Icon />
      </button>
    );
  }
  const select = (
    label: string,
    options: readonly string[],
    value: string,
    pick: (value: string) => void,
  ) => (
    <label className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => pick(event.target.value)}
      >
        {options.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
  const slider = (
    name: string,
    key: "density" | "rotation" | "zoom",
    min: number,
    max: number,
    suffix: string,
  ) => (
    <label className="range">
      {name}
      <input
        type="range"
        min={min}
        max={max}
        value={e[key]}
        onChange={(event) => print({ [key]: +event.target.value }, true)}
        onBlur={end}
        onPointerUp={end}
        onKeyUp={end}
        style={{
          background: `linear-gradient(to right,#191919 ${(100 * (e[key] - min)) / (max - min)}%,#dfdfdb 0)`,
        }}
      />
      <span>
        {e[key]}
        {suffix}
      </span>
    </label>
  );
  return (
    <div className={"workbench" + (focus ? " focus" : "")}>
      <header className="mast no-print">
        <div className="brand">
          <svg width="29" height="29" viewBox="0 0 30 30" aria-hidden>
            {[0, 10, 20].map((x) => (
              <path
                key={x}
                d={`M${x} 0h9v30h-9z`}
                transform="skewX(-18) translate(10) scale(.69 1)"
                fill="#f4321b"
              />
            ))}
          </svg>
          Raster
        </div>
        <span className="subtitle">Swiss Poster Generator</span>
        <div className="actions">
          <button
            title="Undo"
            disabled={!past.current.length}
            onClick={() => undo()}
          >
            <Undo2 />
          </button>
          <button
            title="Redo"
            disabled={!future.current.length}
            onClick={() => undo(true)}
          >
            <Redo2 />
          </button>
        </div>
        <button
          className="export"
          disabled={busy}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <Download />
          {busy ? "Saving…" : "Export"}
          <ChevronDown />
        </button>
        {menu && (
          <>
            <button
              aria-label="Close export"
              className="shield"
              onClick={() => setMenu(false)}
            />
            <div className="dropdown">
              {["Save PNG", "Save SVG", "Print"].map((kind) => (
                <button key={kind} onClick={() => void exportFile(kind)}>
                  {kind}
                  <small>
                    {kind === "Save PNG"
                      ? "2×"
                      : kind === "Save SVG"
                        ? "+ grid"
                        : "⌘P"}
                  </small>
                </button>
              ))}
            </div>
          </>
        )}
        {error && (
          <button className="dropdown" onClick={() => setError("")}>
            {error}
          </button>
        )}
      </header>
      <aside className="controls no-print">
        <nav>
          {["Design", "Text", "Grid"].map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </nav>
        <div className="panel">
          <button className="random" onClick={randomize}>
            <Shuffle />
            Randomize<kbd>R</kbd>
          </button>
          {tab === "Design" ? (
            <>
              <section>
                <h2>
                  Graphic <span>{e.family}</span>
                  {pin("Graphic")}
                  <button
                    title="Vary graphic"
                    onClick={() =>
                      print({
                        variant: random(),
                        rotation: random() % 360,
                        density: 5 + (random() % 18),
                      })
                    }
                  >
                    <Dices />
                  </button>
                </h2>
                <div className="plates">
                  {GRAPHIC_PAGES[page].map((family, i) => (
                    <button
                      key={family}
                      title={family}
                      aria-pressed={e.family === family}
                      onClick={() => print({ family })}
                    >
                      <svg
                        viewBox="0 0 100 100"
                        dangerouslySetInnerHTML={{
                          __html: thumbnails[page * PAGE_SIZE + i],
                        }}
                      />
                    </button>
                  ))}
                </div>
                <div
                  className="graphic-pages"
                  role="group"
                  aria-label="Graphic pages"
                >
                  <button
                    title="Previous graphic page"
                    onClick={() =>
                      browse(
                        (page + GRAPHIC_PAGES.length - 1) %
                          GRAPHIC_PAGES.length,
                      )
                    }
                  >
                    <ChevronLeft />
                  </button>
                  {GRAPHIC_PAGES.map((families, index) => (
                    <button
                      key={families[0]}
                      aria-label={`Graphic page ${index + 1}`}
                      aria-current={page === index ? "page" : undefined}
                      onClick={() => browse(index)}
                    >
                      {index + 1}
                    </button>
                  ))}
                  <button
                    title="Next graphic page"
                    onClick={() => browse((page + 1) % GRAPHIC_PAGES.length)}
                  >
                    <ChevronRight />
                  </button>
                </div>
                {slider("Density", "density", 4, 26, "")}
                {slider("Rotation", "rotation", 0, 360, "°")}
                {slider("Scale", "zoom", 60, 180, "%")}
              </section>
              <section className="pairs">
                <div>
                  <h2>Layout{pin("Layout")}</h2>
                  {select("Layout", LAYOUT_NAMES, e.layout, (layout) =>
                    print({ layout: layout as Edition["layout"] }),
                  )}
                </div>
                <div>
                  <h2>Type{pin("Type")}</h2>
                  {select("Type", STYLES, e.style, (style) =>
                    print({ style: style as Edition["style"] }),
                  )}
                </div>
              </section>
              <section>
                <h2>
                  Palette<span>{d.palette.name}</span>
                  {pin("Palette")}
                  <button title="New colors" onClick={colors}>
                    <RefreshCw />
                  </button>
                </h2>
                <div className="swatch">
                  {d.palette.swatches.map((color, i) => (
                    <span key={i} title={color} style={{ background: color }} />
                  ))}
                </div>
                <div className="stocks">
                  {STOCKS.map(([name, paper, accent, ink], i) => (
                    <button
                      key={name}
                      title={name}
                      onClick={() =>
                        change({ stock: i, paletteSeed: undefined })
                      }
                      aria-pressed={d.palette.name === name}
                      style={{
                        background: `linear-gradient(120deg,${paper} 33%,${accent} 33% 67%,${ink} 67%)`,
                      }}
                    />
                  ))}
                </div>
              </section>
              <section className="pairs">
                <h2>Texture</h2>
                {select(
                  "Texture",
                  ["Fiber", "Halftone", "Flat"],
                  d.texture === "fiber"
                    ? "Fiber"
                    : d.texture === "none"
                      ? "Flat"
                      : "Halftone",
                  (v) =>
                    change({
                      texture:
                        v === "Flat"
                          ? "none"
                          : v === "Fiber"
                            ? "fiber"
                            : "halftone",
                    }),
                )}
              </section>
            </>
          ) : tab === "Text" ? (
            <>
              <section>
                <h2>
                  Source{" "}
                  <span>
                    {copy.words} {copy.unit}
                  </span>
                  <button onClick={() => change({ text: "" })}>Clear</button>
                </h2>
                <textarea
                  aria-label="Source"
                  value={s.text}
                  placeholder="Paste your text here"
                  onChange={(event) =>
                    change({ text: event.target.value }, true)
                  }
                  onBlur={end}
                />
                <p>
                  Use # for the headline and ## for section headings. Prose is
                  summarized locally.
                  {copy.truncated ? " Using the first 12,000 characters." : ""}
                </p>
              </section>
              <section>
                <h2>Samples</h2>
                <div className="choices">
                  {samples.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => change({ text: item.text })}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <h2>Hierarchy</h2>
                {[
                  copy.kicker,
                  copy.headline,
                  copy.deck,
                  ...copy.sections.map((x) => x.heading + " " + x.body),
                  copy.pull,
                  copy.keywords.join(" · "),
                ]
                  .filter(Boolean)
                  .map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
              </section>
            </>
          ) : (
            <>
              <section>
                <h2>
                  Grid {pin("Grid")}
                  <button
                    title="Reset grid"
                    onClick={() => change({ grid: undefined })}
                  >
                    <RotateCcw />
                  </button>
                </h2>
                <button className="outline" onClick={() => showGrid(!grid)}>
                  {grid ? "Hide grid" : "Show grid"}
                </button>
              </section>
              {(["columns", "rows", "gutter"] as const).map((key, i) => (
                <section key={key}>
                  <h2>{["Columns", "Rows", "Gap"][i]}</h2>
                  <div className="choices">
                    {[COLUMN_OPTIONS, ROW_OPTIONS, GUTTER_OPTIONS][i].map(
                      (n) => (
                        <button
                          key={n}
                          aria-pressed={d.spec[key] === n}
                          onClick={() =>
                            change({ grid: { ...d.spec, [key]: n } })
                          }
                        >
                          {n}
                        </button>
                      ),
                    )}
                  </div>
                </section>
              ))}
              <section>
                <h2>Margins</h2>
                {select(
                  "Margins",
                  Object.values(MARGIN_SCHEMES).map((m) => m.name),
                  MARGIN_SCHEMES[d.spec.margins.scheme].name,
                  (label) =>
                    change({
                      grid: {
                        ...d.spec,
                        margins: marginsFromScheme(
                          Object.keys(MARGIN_SCHEMES).find(
                            (key) =>
                              MARGIN_SCHEMES[key as MarginScheme].name ===
                              label,
                          ) as MarginScheme,
                        ),
                      },
                    }),
                )}
                <p>{d.grid}</p>
              </section>
            </>
          )}
        </div>
      </aside>
      <main className="stage">
        <div className="tools no-print">
          <div className="formats">
            {FORMAT_IDS.map((format, i) => {
              const Icon = formats[i];
              return (
                <button
                  key={format}
                  title={FORMATS[format].name}
                  aria-pressed={format === s.format}
                  onClick={() => change({ format })}
                >
                  <Icon />
                  {format === s.format && FORMATS[format].name}
                </button>
              );
            })}
          </div>
          <span>
            {FORMATS[s.format].width} × {FORMATS[s.format].height}
          </span>
          <button
            aria-pressed={grid}
            title="Toggle grid (G)"
            onClick={() => showGrid(!grid)}
          >
            <Grid3X3 />
            Grid
          </button>
          <button
            title={focus ? "Exit focus" : "Focus"}
            onClick={() => setFocus(!focus)}
          >
            {focus ? <Minimize /> : <Maximize />}
          </button>
        </div>
        <div className="proof">
          <PosterFrame
            design={d}
            copy={copy}
            revealGrid={grid}
            sheetRef={sheet}
          />
        </div>
        <footer className="no-print">
          <span>{d.job}</span>
          <span>
            {d.spec.columns} × {d.spec.rows} grid
          </span>
        </footer>
      </main>
      <aside className="series no-print">
        <h2>
          Variations
          <button title="New variations" onClick={() => setBatch(random())}>
            <RefreshCw />
          </button>
        </h2>
        <div>
          {variants.map(({ next, svg }, i) => (
            <button
              key={i}
              title={"Use variation " + (i + 1)}
              aria-pressed={next.seed === s.seed}
              onClick={() => change(next)}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ))}
        </div>
      </aside>
    </div>
  );
}
