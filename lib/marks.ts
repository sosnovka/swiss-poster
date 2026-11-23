import type { Composition, Zone } from "./engine";
import { mulberry32 } from "./prng";

export const MARK_KINDS = [
  "circle",
  "ring",
  "concentric",
  "quarter",
  "arc",
  "square",
  "bar",
  "dots",
  "plus",
  "disks",
  "stripes",
  "blocks",
] as const;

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
};

const FIELD_KINDS = ["stripes", "stripes", "disks", "blocks", "square", "disks"] as const;
const FILLS = ["accent", "second", "third", "ink"] as const;

function inset(zone: Zone, rand: () => number): Pick<Graphic, "c" | "r" | "w" | "h"> {
  const w = Math.max(1, Math.min(zone.w, Math.round(zone.w * (0.45 + rand() * 0.55))));
  const h = Math.max(1, Math.min(zone.h, Math.round(zone.h * (0.4 + rand() * 0.6))));
  const c = zone.c + Math.floor(rand() * (zone.w - w + 1));
  const r = zone.r + Math.floor(rand() * (zone.h - h + 1));
  return { c, r, w, h };
}

/** Several figures inside the shape field, plus a color treatment behind a full-height band. */
export function generateGraphics(seed: number, composition: Composition): Graphic[] {
  const rand = mulberry32(seed + 17);
  const graphics: Graphic[] = [];
  const { field, shape } = composition.zones;

  if (field && field.w > 0 && field.h > 0) {
    graphics.push({
      kind: FIELD_KINDS[Math.floor(rand() * FIELD_KINDS.length)] ?? "stripes",
      c: field.c,
      r: field.r,
      w: field.w,
      h: field.h,
      fill: "accent",
      role: "field",
      bleed: field.bleed,
    });
  }

  if (shape && shape.w > 0 && shape.h > 0) {
    const count = shape.w * shape.h < 4 ? 1 : 2 + Math.floor(rand() * 3);
    for (let index = 0; index < count; index += 1) {
      const box = index === 0 ? shape : inset(shape, rand);
      graphics.push({
        kind: MARK_KINDS[Math.floor(rand() * MARK_KINDS.length)] ?? "circle",
        c: box.c,
        r: box.r,
        w: box.w,
        h: box.h,
        fill: FILLS[index % FILLS.length] ?? "accent",
        role: "figure",
      });
    }
  }

  return graphics;
}

export function markName(kind: MarkKind): string {
  if (kind === "disks") return "Disks";
  if (kind === "stripes") return "Stripes";
  if (kind === "blocks") return "Blocks";
  if (kind === "dots") return "Halftone";
  if (kind === "plus") return "Register";
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

export function graphicSummary(graphics: Graphic[]): string {
  const names = [...new Set(graphics.map((graphic) => markName(graphic.kind)))];
  return names.slice(0, 3).join(" · ");
}
