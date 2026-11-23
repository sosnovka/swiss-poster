import type { Composition, Zone } from "./engine";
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
  const stage = pickStage(composition.zones);
  if (!stage) return [];

  const dominant = area(stage);
  if (dominant < 16) {
    const kind = MOTIFS[Math.floor(rand() * MOTIFS.length)] ?? "circle";
    return [
      {
        kind,
        c: stage.c,
        r: stage.r,
        w: stage.w,
        h: stage.h,
        fill: "accent",
        role: "figure",
        bleed: stage.bleed,
        crop: dramatic ? 1.8 : 1,
      },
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
        {
          kind: MOTIFS[Math.floor(rand() * MOTIFS.length)] ?? "circle",
          c: stage.c,
          r: stage.r,
          w: stage.w,
          h: stage.h,
          fill: "accent",
          role: "figure",
          bleed: stage.bleed,
          crop: dramatic ? 1.65 : 1,
          corner: "bl",
        },
      ];

  if (fromField && stage.w >= 4 && stage.h >= 8) {
    const width = Math.max(2, Math.round(stage.w * (rand() > 0.5 ? 0.62 : 0.5)));
    if (width < stage.w) {
      const alignEnd = rand() > 0.5;
      graphics.push({
        kind: "square",
        c: alignEnd ? stage.c + stage.w - width : stage.c,
        r: stage.r,
        w: width,
        h: stage.h,
        fill: "second",
        role: "field",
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
    graphics.push({
      kind,
      c: box.c,
      r: box.r,
      w: box.w,
      h: box.h,
      fill: fills[index] ?? "third",
      role: "figure",
      corner: place === "lower" ? (alignEnd ? "br" : "bl") : alignEnd ? "tr" : "tl",
      crop: dramatic ? 1.7 + rand() * 0.8 : 1,
    });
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
