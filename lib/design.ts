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
import { normalizeSpec, type GridSpec } from "./grid";
import { jobCode, mulberry32 } from "./prng";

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

export type Palette = {
  name: string;
  paper: string;
  ink: string;
  accent: string;
  second: string;
  mute: string;
  onAccent: string;
  onInk: string;
};

export const PALETTES: Palette[] = [
  {
    name: "Signal",
    paper: "#F3F0E7",
    ink: "#161616",
    accent: "#E30613",
    second: "#161616",
    mute: "#3A3834",
    onAccent: "#FFF8F2",
    onInk: "#F3F0E7",
  },
  {
    name: "Night",
    paper: "#141414",
    ink: "#F4F1EA",
    accent: "#E30613",
    second: "#F4F1EA",
    mute: "#D4CBBA",
    onAccent: "#FFF8F2",
    onInk: "#141414",
  },
  {
    name: "Cobalt",
    paper: "#F4F1E8",
    ink: "#10224F",
    accent: "#18357A",
    second: "#E30613",
    mute: "#24365F",
    onAccent: "#F4F1E8",
    onInk: "#F4F1E8",
  },
  {
    name: "Gelb",
    paper: "#FFD000",
    ink: "#1A1A1A",
    accent: "#E30613",
    second: "#1A1A1A",
    mute: "#2C2412",
    onAccent: "#FFF8F2",
    onInk: "#FFD000",
  },
  {
    name: "Ultramarine",
    paper: "#173E86",
    ink: "#F6F3EA",
    accent: "#FFD000",
    second: "#F6F3EA",
    mute: "#E7E0D2",
    onAccent: "#1A1A1A",
    onInk: "#173E86",
  },
  {
    name: "Burgundy",
    paper: "#6E1220",
    ink: "#F8F3EA",
    accent: "#F8F3EA",
    second: "#FFD000",
    mute: "#F0E2D2",
    onAccent: "#6E1220",
    onInk: "#6E1220",
  },
  {
    name: "Proof",
    paper: "#F7F7F4",
    ink: "#111111",
    accent: "#111111",
    second: "#E30613",
    mute: "#33332F",
    onAccent: "#F7F7F4",
    onInk: "#F7F7F4",
  },
  {
    name: "Triad",
    paper: "#EFEAE1",
    ink: "#161616",
    accent: "#E30613",
    second: "#1D4E89",
    mute: "#3A342C",
    onAccent: "#FFF8F2",
    onInk: "#EFEAE1",
  },
];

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

export function composeDesign(seed: number, override?: Partial<GridSpec>): Design {
  const rand = mulberry32(seed);
  const palette = PALETTES[Math.floor(rand() * PALETTES.length)];
  const layout = ARCHETYPES[Math.floor(rand() * ARCHETYPES.length)];
  const treatment = TREATMENTS[Math.floor(rand() * TREATMENTS.length)];
  const division = DIVISIONS[Math.floor(rand() * DIVISIONS.length)];
  const flipX = rand() > 0.5;
  const shape = SHAPES[Math.floor(rand() * SHAPES.length)];
  const textures: Texture[] = ["fiber", "halftone", "fiber", "none"];
  const texture = textures[Math.floor(rand() * textures.length)];
  const mark = String(1 + Math.floor(rand() * 16)).padStart(2, "0");
  const spec = normalizeSpec({ ...randomSpec(mulberry32(seed + 97)), ...override });
  const composition = buildComposition(layout, treatment, division, flipX, spec);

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
    mark,
    job: jobCode(seed),
    darkPaper: isDark(palette.paper),
  };
}
