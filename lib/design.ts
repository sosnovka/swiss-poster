import { isDark } from "./color";
import { jobCode, mulberry32 } from "./prng";

export const DEFAULT_SEED = 42;

export const LAYOUTS = [
  "arc",
  "monument",
  "field",
  "index",
  "modules",
  "bands",
  "numeral",
  "cross",
  "primary",
] as const;

export type LayoutId = (typeof LAYOUTS)[number];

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

export type Anchor = "top" | "side";

export type TitleCase = "upper" | "as-written";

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

const LAYOUT_NAME: Record<LayoutId, string> = {
  arc: "Arc system",
  monument: "Monument",
  field: "Color field",
  index: "Index",
  modules: "Modules",
  bands: "Score",
  numeral: "Numeral",
  cross: "Cross axis",
  primary: "Primary forms",
};

const GRID_LABEL: Record<LayoutId, string> = {
  arc: "8 × 12",
  monument: "8 × 12",
  field: "6 × 10",
  index: "12 × 16",
  modules: "4 × 6",
  bands: "1 × 6",
  numeral: "2 × 8",
  cross: "2 × 2",
  primary: "6 × 8",
};

const SHAPE_BY_LAYOUT: Record<LayoutId, ShapeKind[]> = {
  arc: ["circle", "concentric", "arc", "ring", "dots"],
  monument: ["bar", "square", "circle", "plus"],
  field: ["circle", "quarter", "square", "ring"],
  index: ["square", "bar", "plus", "circle"],
  modules: ["circle", "square", "dots", "ring", "concentric"],
  bands: ["circle", "concentric", "ring", "dots"],
  numeral: ["circle", "quarter", "arc", "square"],
  cross: ["quarter", "circle", "arc", "square"],
  primary: ["circle", "ring", "concentric", "square"],
};

export type Design = {
  seed: number;
  layout: LayoutId;
  layoutName: string;
  grid: string;
  palette: Palette;
  texture: Texture;
  shape: ShapeKind;
  anchor: Anchor;
  titleCase: TitleCase;
  filled: boolean;
  mark: string;
  job: string;
  nudge: number;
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

export function composeDesign(seed: number): Design {
  const rand = mulberry32(seed);
  const palette = PALETTES[Math.floor(rand() * PALETTES.length)];
  const layout = LAYOUTS[Math.floor(rand() * LAYOUTS.length)];
  const shapes = SHAPE_BY_LAYOUT[layout];
  const shape = shapes[Math.floor(rand() * shapes.length)];
  const textures: Texture[] = ["fiber", "halftone", "fiber", "none"];
  const texture = textures[Math.floor(rand() * textures.length)];
  const anchor: Anchor = rand() > 0.46 ? "top" : "side";
  const titleCase: TitleCase = rand() > 0.4 ? "upper" : "as-written";
  const filled = rand() > 0.38;
  const mark = String(1 + Math.floor(rand() * 16)).padStart(2, "0");
  const nudge = Math.floor(rand() * 3);

  return {
    seed,
    layout,
    layoutName: LAYOUT_NAME[layout],
    grid: GRID_LABEL[layout],
    palette,
    texture,
    shape,
    anchor,
    titleCase,
    filled,
    mark,
    job: jobCode(seed),
    nudge,
    darkPaper: isDark(palette.paper),
  };
}
