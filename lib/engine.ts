import {
  PHI_MINOR,
  goldenSpan,
  gridGeometry,
  gridLabel,
  minorCount,
  specFromRatios,
  type GridGeom,
  type GridSpec,
} from "./grid";

export const ARCHETYPES = [
  "field",
  "monument",
  "column",
  "bands",
  "modules",
  "vertical",
  "word",
  "measure",
  "figure",
] as const;

export type Archetype = (typeof ARCHETYPES)[number];

export const TREATMENTS = [
  "stack",
  "columns",
  "lead",
  "marginal",
  "prose",
  "captions",
  "blocks",
  "vertical",
] as const;

export type Treatment = (typeof TREATMENTS)[number];

export const DIVISIONS = [
  { name: "Golden section", fraction: PHI_MINOR },
  { name: "Halves", fraction: 0.5 },
  { name: "Thirds", fraction: 1 / 3 },
] as const;

export type Division = (typeof DIVISIONS)[number];

export type Zone = {
  c: number;
  r: number;
  w: number;
  h: number;
  tone?: "paper" | "accent" | "ink";
  bleed?: Array<"left" | "right" | "top" | "bottom">;
};

export type Zones = {
  field: Zone | null;
  shape: Zone | null;
  kicker: Zone | null;
  headline: Zone | null;
  deck: Zone | null;
  sections: Zone | null;
  pull: Zone | null;
  footer: Zone | null;
  vertical: Zone | null;
};

export type Composition = {
  archetype: Archetype;
  treatment: Treatment;
  division: Division;
  flipX: boolean;
  spec: GridSpec;
  geom: GridGeom;
  zones: Zones;
  label: string;
};

const MARGIN_SCHEMES_FOR_ROLL = ["classic", "golden", "optical", "wide", "trim", "classic", "golden", "even"] as const;
const GUTTER_RATIOS = [1 / 6, 1 / 4, PHI_MINOR] as const;
const MODULES = ["square", "golden", "wide"] as const;

export function overlaps(a: Zone, b: Zone): boolean {
  return a.c < b.c + b.w && a.c + a.w > b.c && a.r < b.r + b.h && a.r + a.h > b.r;
}

function zone(c: number, r: number, w: number, h: number, extra?: Partial<Zone>): Zone | null {
  if (w < 1 || h < 1) return null;
  return { c, r, w, h, ...extra };
}

function stackText(
  c: number,
  r: number,
  w: number,
  h: number,
  mode: "full" | "quiet",
): Pick<Zones, "kicker" | "headline" | "deck" | "sections" | "pull" | "footer"> {
  const kicker = zone(c, r, w, 1);
  let cursor = r + 1;
  const bottom = r + h;
  const footer = zone(c, bottom - 1, w, 1);
  const room = bottom - 1 - cursor;
  const titleH = mode === "full" ? Math.max(2, Math.min(room - 1, Math.round(h * 0.34))) : Math.max(2, Math.min(3, room - 1));
  const headline = zone(c, cursor, w, Math.max(1, titleH));
  cursor += headline?.h ?? 0;
  let deck: Zone | null = null;
  if (bottom - 1 - cursor >= 3) {
    deck = zone(c, cursor, w, 1);
    cursor += 1;
  }
  let pull: Zone | null = null;
  if (bottom - 1 - cursor >= 2) {
    pull = zone(c, bottom - 2, w, 1);
  }
  const sectionBottom = pull ? pull.r : bottom - 1;
  const sections = zone(c, cursor, w, sectionBottom - cursor);
  return { kicker, headline, deck, sections, pull, footer };
}

function placeShape(geom: GridGeom, c: number, r: number, w: number, h: number): Zone | null {
  if (w < 1 || h < 1) return null;
  const span = goldenSpan(geom, w, h);
  const offsetC = c + Math.max(0, Math.floor((w - span.w) / 2));
  const offsetR = r + Math.max(0, Math.floor((h - span.h) / 2));
  return zone(offsetC, offsetR, span.w, span.h);
}

export function layoutZones(
  archetype: Archetype,
  geom: GridGeom,
  division: number,
  flipX: boolean,
): Zones {
  const { columns, rows } = geom.spec;
  const minorW = minorCount(columns, division);
  const majorW = columns - minorW;
  const minorH = minorCount(rows, division);
  const majorH = rows - minorH;
  const empty: Zones = {
    field: null,
    shape: null,
    kicker: null,
    headline: null,
    deck: null,
    sections: null,
    pull: null,
    footer: null,
    vertical: null,
  };

  if (archetype === "field") {
    const fieldC = flipX ? majorW : 0;
    const textC = flipX ? 0 : minorW;
    const text = stackText(textC, 0, majorW, rows, "quiet");
    return {
      ...empty,
      ...text,
      field: zone(fieldC, 0, minorW, rows, {
        tone: "accent",
        bleed: flipX ? ["right", "top", "bottom"] : ["left", "top", "bottom"],
      }),
      shape: placeShape(geom, fieldC, minorH, minorW, Math.max(1, rows - minorH)),
    };
  }

  if (archetype === "monument") {
    const headH = Math.max(2, majorH);
    const lower = rows - headH;
    const shapeW = Math.min(minorW, Math.max(2, columns - 3));
    const textW = lower > 1 ? columns - shapeW : columns;
    return {
      ...empty,
      kicker: zone(0, 0, columns, 1),
      headline: zone(0, 1, columns, Math.max(1, headH - 1)),
      shape: lower > 1 ? placeShape(geom, textW, headH, shapeW, lower - 1) : null,
      sections: zone(0, headH, textW, Math.max(0, lower - 1)),
      footer: zone(0, rows - 1, columns, 1),
    };
  }

  if (archetype === "column") {
    const w = Math.max(2, minorW);
    const c = flipX ? columns - w : 0;
    const openC = flipX ? 0 : w;
    const openW = columns - w;
    return {
      ...empty,
      ...stackText(c, 0, w, rows, "quiet"),
      shape: placeShape(geom, openC, 1, openW, Math.max(1, rows - 2)),
    };
  }

  if (archetype === "measure") {
    const w = Math.max(3, majorW);
    const c = flipX ? columns - w : 0;
    const openC = flipX ? 0 : w;
    const openW = columns - w;
    const span = goldenSpan(geom, Math.max(1, openW), Math.max(2, minorH));
    return {
      ...empty,
      ...stackText(c, 0, w, rows, "quiet"),
      shape: openW > 0 ? zone(openC, minorH, Math.min(span.w, openW), Math.min(span.h, rows - minorH - 1)) : null,
    };
  }

  if (archetype === "bands") {
    const shapeW = Math.max(2, minorW);
    const textW = columns - shapeW;
    const shapeC = flipX ? 0 : textW;
    const textC = flipX ? shapeW : 0;
    const headH = Math.max(2, Math.min(majorH, rows - 3));
    const after = headH + 1;
    const foot = 1;
    const deckH = rows - after - foot > 3 ? 1 : 0;
    const sectionR = after + deckH;
    const sectionH = rows - sectionR - foot;
    return {
      ...empty,
      kicker: zone(0, 0, columns, 1),
      headline: zone(textC, 1, textW, headH, { tone: "accent" }),
      shape: placeShape(geom, shapeC, 1, shapeW, headH),
      deck: deckH ? zone(0, after, columns, deckH) : null,
      sections: zone(0, sectionR, columns, sectionH),
      footer: zone(0, rows - 1, columns, 1),
    };
  }

  if (archetype === "modules") {
    const headH = Math.max(2, Math.min(4, majorH - 1));
    const gap = 1;
    let cursor = 1 + headH + gap;
    const blockH = 2;
    const blocks: Zone[] = [];
    const count = Math.min(3, Math.floor((rows - 2 - cursor) / (blockH + gap)) + 1);
    for (let index = 0; index < count && cursor + blockH < rows - 1; index += 1) {
      const width = index % 2 === 0 ? majorW : Math.max(2, minorW);
      const start = index % 2 === 0 ? 0 : Math.max(0, columns - width);
      const block = zone(start, cursor, width, blockH, {
        tone: index % 2 === 0 ? "paper" : "accent",
      });
      if (block) blocks.push(block);
      cursor += blockH + gap;
    }
    return {
      ...empty,
      kicker: zone(0, 0, majorW, 1),
      headline: zone(0, 1, majorW, headH),
      shape: placeShape(geom, majorW, 1, minorW, headH),
      sections: blocks.length ? zone(0, blocks[0].r, columns, rows - 2 - blocks[0].r) : null,
      footer: zone(0, rows - 1, columns, 1),
    };
  }

  if (archetype === "vertical") {
    const vw = geom.colW >= 42 ? 1 : Math.min(2, columns - 2);
    const c = flipX ? 0 : columns - vw;
    const textC = flipX ? vw : 0;
    const textW = columns - vw;
    return {
      ...empty,
      vertical: zone(c, 0, vw, rows, { tone: "accent", bleed: flipX ? ["left", "top", "bottom"] : ["right", "top", "bottom"] }),
      ...stackText(textC, 0, textW, rows, "quiet"),
      headline: null,
    };
  }

  if (archetype === "word") {
    const headH = Math.max(3, majorH);
    const lower = rows - headH;
    const capW = Math.max(2, minorW);
    return {
      ...empty,
      headline: zone(0, 0, columns, headH),
      shape: lower > 1 ? placeShape(geom, flipX ? 0 : columns - capW, headH, capW, lower - 1) : null,
      pull: lower > 1 ? zone(flipX ? capW : 0, headH, columns - capW, Math.max(1, lower - 1)) : null,
      footer: zone(0, rows - 1, columns, 1),
    };
  }

  const span = goldenSpan(geom, Math.max(2, majorW), Math.max(2, rows - 3));
  const shapeC = flipX ? columns - span.w : 0;
  const textC = flipX ? 0 : span.w;
  const textW = Math.max(1, columns - span.w);
  const titleH = Math.max(2, Math.min(4, rows - span.h - 2));
  const captionR = 1 + span.h;
  const captionH = Math.min(2, rows - 1 - captionR);
  return {
    ...empty,
    kicker: zone(textC, 0, textW, 1),
    headline: zone(textC, 1, textW, titleH),
    shape: zone(shapeC, 1, span.w, span.h),
    deck: captionH > 0 ? zone(shapeC, captionR, span.w, captionH) : null,
    sections: zone(textC, 1 + titleH, textW, Math.max(1, rows - 1 - (1 + titleH))),
    footer: zone(0, rows - 1, columns, 1),
  };
}

const TEXT_KEYS = ["kicker", "headline", "deck", "sections", "pull", "footer", "vertical"] as const;

export function textZones(zones: Zones): Zone[] {
  return TEXT_KEYS.map((key) => zones[key]).filter((item): item is Zone => item !== null && item.w > 0 && item.h > 0);
}

export function separateText(zones: Zones): Zones {
  const next: Zones = { ...zones };
  const placed: Zone[] = [];
  for (const key of TEXT_KEYS) {
    const current = next[key];
    if (!current) continue;
    let box = { ...current };
    for (const other of placed) {
      if (!overlaps(box, other)) continue;
      if (box.r < other.r + other.h && box.r + box.h > other.r) {
        const below = other.r + other.h;
        if (below < box.r + box.h) {
          box = { ...box, r: below, h: box.r + box.h - below };
        } else {
          box = { ...box, h: 0 };
        }
      }
    }
    if (box.h < 1 || box.w < 1) {
      next[key] = null;
      continue;
    }
    next[key] = box;
    placed.push(box);
  }
  if (next.shape && textZones(next).some((item) => overlaps(item, next.shape as Zone))) {
    next.shape = null;
  }
  return next;
}

export function buildComposition(
  archetype: Archetype,
  treatment: Treatment,
  division: Division,
  flipX: boolean,
  spec: GridSpec,
): Composition {
  const geom = gridGeometry(spec);
  const zones = separateText(layoutZones(archetype, geom, division.fraction, flipX));
  return {
    archetype,
    treatment,
    division,
    flipX,
    spec: geom.spec,
    geom,
    zones,
    label: gridLabel(geom),
  };
}

export function randomSpec(rand: () => number, format: GridSpec["format"] = "portrait"): GridSpec {
  const columns = [4, 6, 8, 12][Math.floor(rand() * 4)] ?? 8;
  const scheme = MARGIN_SCHEMES_FOR_ROLL[Math.floor(rand() * MARGIN_SCHEMES_FOR_ROLL.length)] ?? "classic";
  const gutterRatio = GUTTER_RATIOS[Math.floor(rand() * GUTTER_RATIOS.length)] ?? 1 / 4;
  const moduleShape = MODULES[Math.floor(rand() * MODULES.length)] ?? "square";
  return specFromRatios(columns, scheme, gutterRatio, moduleShape, format ?? "portrait");
}

export const ARCHETYPE_NAME: Record<Archetype, string> = {
  field: "Color field",
  monument: "Monument",
  column: "Narrow measure",
  bands: "Band",
  modules: "Loose modules",
  vertical: "Vertical type",
  word: "Word",
  measure: "Wide measure",
  figure: "Figure",
};
