import type { Composition, Zone } from "./engine";
import type { GridGeom } from "./grid";
import { mulberry32 } from "./prng";

/** Single motifs. A poster may hold more than one, but only at contrasting sizes and positions. */
export const MARK_KINDS = ["circle", "ring", "quarter", "arc", "square", "bar"] as const;

export type MarkKind = (typeof MARK_KINDS)[number];

export type Graphic = {
  kind: MarkKind;
  c: number;
  r: number;
  w: number;
  h: number;
  fill: "accent" | "second" | "third" | "ink";
  role: "field" | "figure";
  bleed?: Zone["bleed"];
  corner?: "tl" | "tr" | "bl" | "br";
  /** Draw the motif larger than its cell so the sheet or the cell crops it. */
  crop?: number;
};

const MOTIFS = ["circle", "ring", "quarter", "arc"] as const;

export type BleedSide = "left" | "right" | "top" | "bottom";

export type PaintBox = { left: number; top: number; width: number; height: number };

/**
 * Grid box, extended to the page on each bleed side.
 * The other edges stay on the grid, so the shape still shows the module.
 */
export function paintBox(
  source: { c: number; r: number; w: number; h: number; bleed?: Zone["bleed"] },
  geom: GridGeom,
): PaintBox {
  let left = geom.colX[source.c] ?? 0;
  let top = geom.rowY[source.r] ?? 0;
  let right = left + geom.spanW(source.c, source.w);
  let bottom = top + geom.spanH(source.r, source.h);
  for (const side of source.bleed ?? []) {
    if (side === "left") left = 0;
    if (side === "right") right = geom.width;
    if (side === "top") top = 0;
    if (side === "bottom") bottom = geom.height;
  }
  return { left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
}

/** One bleed side. The motif pins to the grid on the other sides and runs off this one. */
export function motifAspect(side?: BleedSide): string {
  if (side === "right") return "xMinYMid slice";
  if (side === "left") return "xMaxYMid slice";
  if (side === "bottom") return "xMidYMin slice";
  if (side === "top") return "xMidYMax slice";
  return "xMidYMid meet";
}

/** Place the 100×100 motif in the paint box the way `motifAspect` does. */
export function motifPlace(frame: PaintBox, side?: BleedSide, zoom = 1): { x: number; y: number; scale: number } {
  const scale = ((side ? Math.max(frame.width, frame.height) : Math.min(frame.width, frame.height)) / 100) * zoom;
  const drawn = 100 * scale;
  let x = frame.left;
  let y = frame.top;
  const xAlign = side === "left" ? "max" : side === "right" ? "min" : "mid";
  const yAlign = side === "top" ? "max" : side === "bottom" ? "min" : "mid";
  if (xAlign === "mid") x += (frame.width - drawn) / 2;
  if (xAlign === "max") x += frame.width - drawn;
  if (yAlign === "mid") y += (frame.height - drawn) / 2;
  if (yAlign === "max") y += frame.height - drawn;
  return { x, y, scale };
}

function chooseBleed(
  box: { c: number; r: number; w: number; h: number },
  columns: number,
  rows: number,
  rand: () => number,
): BleedSide | undefined {
  if (rand() > 0.62) return undefined;
  const sides: BleedSide[] = ["left", "right", "top", "bottom"];
  const distance: Record<BleedSide, number> = {
    left: box.c,
    right: columns - (box.c + box.w),
    top: box.r,
    bottom: rows - (box.r + box.h),
  };
  const nearest = sides.reduce((best, side) => (distance[side] < distance[best] ? side : best));
  return rand() < 0.75 ? nearest : (sides[Math.floor(rand() * sides.length)] ?? nearest);
}

function cornerFor(side: BleedSide, box: { c: number; r: number }, columns: number, rows: number): Graphic["corner"] {
  const lower = box.r > rows / 2;
  const right = box.c > columns / 2;
  if (side === "right") return lower ? "bl" : "tl";
  if (side === "left") return lower ? "br" : "tr";
  if (side === "bottom") return right ? "tr" : "tl";
  return right ? "br" : "bl";
}

function release(graphic: Graphic, columns: number, rows: number, rand: () => number): Graphic {
  if (graphic.role !== "figure") return graphic;
  const side = chooseBleed(graphic, columns, rows, rand);
  if (!side) return graphic;
  return { ...graphic, bleed: [side], crop: 1, corner: graphic.kind === "quarter" ? cornerFor(side, graphic, columns, rows) : graphic.corner };
}

function area(box: { w: number; h: number }): number {
  return box.w * box.h;
}

function center(box: { c: number; r: number; w: number; h: number }): { x: number; y: number } {
  return { x: box.c + box.w / 2, y: box.r + box.h / 2 };
}

/** Far apart on the stage, not piled into one corner. */
export function spreadApart(
  a: { c: number; r: number; w: number; h: number },
  b: { c: number; r: number; w: number; h: number },
  stage: { w: number; h: number },
): boolean {
  const left = center(a);
  const right = center(b);
  const dx = Math.abs(left.x - right.x);
  const dy = Math.abs(left.y - right.y);
  return dx >= stage.w * 0.28 || dy >= stage.h * 0.34;
}

function pickStage(zones: Composition["zones"]): Zone | null {
  const field = zones.field && zones.field.w > 0 && zones.field.h > 0 ? zones.field : null;
  const shape = zones.shape && zones.shape.w > 0 && zones.shape.h > 0 ? zones.shape : null;
  if (field && shape) return area(field) >= area(shape) ? field : shape;
  return field ?? shape;
}

/** Largest span that is still at most about a third of the stage. */
function motifSpan(stage: Zone): number | null {
  const dominant = area(stage);
  const short = Math.min(stage.w, stage.h);
  let span = Math.max(2, Math.round(short * 0.72));
  while (span >= 2 && span * span * 2.6 > dominant) span -= 1;
  if (span < 2 || span * span * 2.6 > dominant) return null;
  return span;
}

function placeMotif(stage: Zone, span: number, place: "upper" | "lower", alignEnd: boolean): Zone {
  const w = Math.min(stage.w, span);
  const h = Math.min(stage.h, span);
  const c = alignEnd ? stage.c + stage.w - w : stage.c;
  const r = place === "lower" ? stage.r + stage.h - h : stage.r;
  return { c, r, w, h };
}

/**
 * One large field, then at most two motifs.
 * The motifs are much smaller than the field and sit at opposite ends of it.
 * A small stage gets one shape and nothing else.
 */
export function generateGraphics(seed: number, composition: Composition, dramatic = false): Graphic[] {
  const rand = mulberry32(seed + 17);
  const { columns, rows } = composition.geom.spec;
  const stage = pickStage(composition.zones);
  if (!stage) return [];
  const open = (graphic: Graphic) => release(graphic, columns, rows, rand);

  const dominant = area(stage);
  if (dominant < 16) {
    const kind = MOTIFS[Math.floor(rand() * MOTIFS.length)] ?? "circle";
    return [
      open({
        kind,
        c: stage.c,
        r: stage.r,
        w: stage.w,
        h: stage.h,
        fill: "accent",
        role: "figure",
        crop: dramatic ? 1.8 : 1,
      }),
    ];
  }

  const fromField = Boolean(composition.zones.field && area(composition.zones.field) >= area(stage));
  const graphics: Graphic[] = fromField
    ? [
        {
          kind: "square",
          c: stage.c,
          r: stage.r,
          w: stage.w,
          h: stage.h,
          fill: "accent",
          role: "field",
          bleed: stage.bleed,
        },
      ]
    : [
        open({
          kind: MOTIFS[Math.floor(rand() * MOTIFS.length)] ?? "circle",
          c: stage.c,
          r: stage.r,
          w: stage.w,
          h: stage.h,
          fill: "accent",
          role: "figure",
          crop: dramatic ? 1.65 : 1,
          corner: "bl",
        }),
      ];

  if (fromField && stage.w >= 4 && stage.h >= 8) {
    const width = Math.max(2, Math.round(stage.w * (rand() > 0.5 ? 0.62 : 0.5)));
    if (width < stage.w) {
      const alignEnd = rand() > 0.5;
      const bar = {
        c: alignEnd ? stage.c + stage.w - width : stage.c,
        r: stage.r,
        w: width,
        h: stage.h,
      };
      const side = chooseBleed(bar, columns, rows, rand);
      graphics.push({
        kind: "square",
        ...bar,
        fill: "second",
        role: "field",
        bleed: side ? [side] : undefined,
      });
    }
  }

  const span = motifSpan(stage);
  if (span == null) return graphics;

  const places = stage.h >= 8 ? (["upper", "lower"] as const) : (["lower"] as const);
  const fills = ["third", "ink"] as const;
  places.forEach((place, index) => {
    const alignEnd = place === "lower";
    const step = place === "upper" ? Math.max(2, Math.round(span * 0.62)) : span;
    const box = placeMotif(stage, step, place, alignEnd);
    if (dominant < area(box) * 2.6) return;
    const previous = graphics.filter((graphic) => graphic.role === "figure");
    if (previous.some((graphic) => !spreadApart(graphic, box, stage))) return;
    const kind = MOTIFS[Math.floor(rand() * MOTIFS.length)] ?? "circle";
    graphics.push(
      open({
        kind,
        c: box.c,
        r: box.r,
        w: box.w,
        h: box.h,
        fill: fills[index] ?? "third",
        role: "figure",
        corner: place === "lower" ? (alignEnd ? "br" : "bl") : alignEnd ? "tr" : "tl",
        crop: dramatic ? 1.7 + rand() * 0.8 : 1,
      }),
    );
  });

  return graphics;
}

export function markName(kind: MarkKind): string {
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

export function graphicSummary(graphics: Graphic[]): string {
  const names = [...new Set(graphics.filter((graphic) => graphic.role === "figure").map((graphic) => markName(graphic.kind)))];
  if (names.length) return names.slice(0, 2).join(" · ");
  return graphics.some((graphic) => graphic.role === "field") ? "Field" : "";
}
