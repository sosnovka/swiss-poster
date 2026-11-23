import { isDark } from "./color";
import {
  ARCHETYPE_NAME,
  ARCHETYPES,
  DIVISIONS,
  TREATMENTS,
  buildComposition,
  randomSpec,
  type Archetype,
  type Composition,
} from "./engine";
import { marginsFromScheme, normalizeSpec, type GridSpec } from "./grid";
import { generateGraphics, type Graphic } from "./marks";
import { generatePalette, type Palette } from "./palette";
import { jobCode, mulberry32 } from "./prng";
import type { SheetFormat } from "./sheet";

export type { Palette };

export const DEFAULT_SEED = 42;

export const LAYOUTS = ARCHETYPES;
export type LayoutId = Archetype;

export const SHAPES = [
  "circle",
  "ring",
  "concentric",
  "quarter",
  "arc",
  "square",
  "bar",
  "dots",
  "plus",
] as const;

export type ShapeKind = (typeof SHAPES)[number];

export type Texture = "fiber" | "halftone" | "none";

export const TYPE_PLAYS = ["solid", "stack", "spot", "scale"] as const;
export type TypePlay = (typeof TYPE_PLAYS)[number];

/** What is allowed to dominate the sheet. */
export const CONTRASTS = ["type", "shape", "poster"] as const;
export type Contrast = (typeof CONTRASTS)[number];

export function typePlayName(play: TypePlay): string {
  if (play === "stack") return "Stacked words";
  if (play === "spot") return "Spot color";
  if (play === "scale") return "Two scales";
  return "One size";
}

export type Design = {
  seed: number;
  layout: LayoutId;
  layoutName: string;
  treatment: Composition["treatment"];
  division: string;
  grid: string;
  spec: GridSpec;
  composition: Composition;
  palette: Palette;
  texture: Texture;
  shape: ShapeKind;
  graphics: Graphic[];
  typePlay: TypePlay;
  contrast: Contrast;
  mark: string;
  job: string;
  darkPaper: boolean;
};

export function shapeName(kind: ShapeKind): string {
  switch (kind) {
    case "circle":
      return "Circle";
    case "ring":
      return "Ring";
    case "concentric":
      return "Concentric";
    case "quarter":
      return "Quarter";
    case "arc":
      return "Arc";
    case "square":
      return "Square";
    case "bar":
      return "Bar";
    case "dots":
      return "Halftone";
    case "plus":
      return "Register";
  }
}

export function textureName(texture: Texture): string {
  if (texture === "fiber") return "Fiber";
  if (texture === "halftone") return "Halftone";
  return "Flat";
}

export function composeDesign(
  seed: number,
  override?: Partial<GridSpec>,
  paletteSalt = 0,
  format: SheetFormat = "portrait",
): Design {
  const rand = mulberry32(seed);
  const palette = generatePalette(seed + paletteSalt * 9973 + 0x51e);
  const layout = ARCHETYPES[Math.floor(rand() * ARCHETYPES.length)];
  const treatment = TREATMENTS[Math.floor(rand() * TREATMENTS.length)];
  const division = DIVISIONS[Math.floor(rand() * DIVISIONS.length)];
  const flipX = rand() > 0.5;
  const shape = SHAPES[Math.floor(rand() * SHAPES.length)];
  const textures: Texture[] = ["fiber", "halftone", "fiber", "none"];
  const texture = textures[Math.floor(rand() * textures.length)];
  const mark = String(1 + Math.floor(rand() * 16)).padStart(2, "0");
  const typeRoll = TYPE_PLAYS[Math.floor(mulberry32(seed + 29)() * TYPE_PLAYS.length)] ?? "solid";
  const contrast = CONTRASTS[Math.floor(mulberry32(seed + 53)() * CONTRASTS.length)] ?? "type";
  let typePlay = typeRoll;
  if (contrast === "type" && typePlay === "solid") typePlay = "scale";
  if (contrast === "shape" || contrast === "poster") typePlay = "solid";
  const rolled = randomSpec(mulberry32(seed + 97), format);
  const scheme = override?.margins?.scheme ?? rolled.margins.scheme;
  const spec = normalizeSpec({
    ...rolled,
    ...override,
    format,
    margins: marginsFromScheme(scheme, format),
  });
  let composition = buildComposition(layout, treatment, division, flipX, spec);
  const { columns, rows } = spec;
  if (contrast === "poster") {
    composition = {
      ...composition,
      zones: {
        ...composition.zones,
        field: null,
        kicker: null,
        headline: null,
        deck: null,
        sections: null,
        pull: null,
        footer: null,
        vertical: null,
        shape: { c: 0, r: 0, w: columns, h: rows, bleed: ["left", "right", "top", "bottom"] },
      },
    };
  } else if (contrast === "shape" && layout !== "figure") {
    const shapeH = Math.max(2, rows - 3);
    composition = {
      ...composition,
      zones: {
        ...composition.zones,
        field: null,
        kicker: null,
        deck: null,
        sections: null,
        pull: null,
        vertical: null,
        headline: { c: 0, r: shapeH, w: Math.max(2, Math.ceil(columns / 2)), h: Math.max(1, rows - shapeH - 1) },
        shape: { c: 0, r: 0, w: columns, h: shapeH, bleed: ["left", "right", "top"] },
      },
    };
  }
  const graphics = generateGraphics(seed, composition, contrast !== "type");

  return {
    seed,
    layout,
    layoutName: ARCHETYPE_NAME[layout],
    treatment,
    division: division.name,
    grid: composition.label,
    spec: composition.spec,
    composition,
    palette,
    texture,
    shape,
    graphics,
    typePlay,
    contrast,
    mark,
    job: jobCode(seed),
    darkPaper: isDark(palette.paper),
  };
}
