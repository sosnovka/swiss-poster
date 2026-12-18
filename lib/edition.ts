import { FAMILIES, type Print } from "./prints";
import { mulberry32 } from "./prng";
import { contrast } from "./color";
import type { Palette } from "./palette";

export const LAYOUT_NAMES = [
  "Overture",
  "Masthead",
  "Spine",
  "Column",
  "Interval",
  "Footnote",
  "Diptych",
  "Banner",
  "Broadside",
  "Inset",
  "Counterpoint",
  "Index",
  "Echo",
  "Bleed",
] as const;
export const STYLES = [
  "Grotesk",
  "Light",
  "Stacked",
  "Capitals",
  "Two inks",
] as const;
export type Edition = Print & {
  layout: (typeof LAYOUT_NAMES)[number];
  style: (typeof STYLES)[number];
  zoom: number;
};
export function edition(seed: number): Edition {
  const rand = mulberry32(seed + 193);
  const pick = <T>(items: readonly T[]) =>
    items[Math.floor(rand() * items.length)];
  if (seed === 42)
    return {
      family: "Phase",
      density: 18,
      rotation: 0,
      variant: 42,
      zoom: 112,
      layout: "Overture",
      style: "Grotesk",
    };
  return {
    family: pick(FAMILIES),
    density: 6 + Math.floor(rand() * 17),
    rotation: pick([0, 0, 0, 45, 90, 135, 180]),
    variant: seed,
    zoom: pick([100, 100, 116, 138]),
    layout: pick(LAYOUT_NAMES),
    style: pick(STYLES),
  };
}

export const STOCKS = [
  ["Swiss red", "#f5f1e6", "#f02c16", "#151512", "#efac21", "#234db7"],
  ["Klein", "#efeee6", "#1539d5", "#101018", "#ff5628", "#689ded"],
  ["Dandelion", "#ffce23", "#e23413", "#161512", "#f5f1df", "#2358bf"],
  ["Carbon", "#141416", "#ff4724", "#f3f0e6", "#777676", "#f3be29"],
  ["Carmine", "#c62a15", "#10100e", "#faf0db", "#702032", "#fcac23"],
  ["Pine", "#eae9d9", "#007955", "#131b17", "#efa61d", "#849f84"],
  ["Ultramarine", "#202bb4", "#ff703b", "#f6f3e9", "#93b3ff", "#121223"],
  ["Rose", "#f5c7d7", "#cf163b", "#18151a", "#6756ca", "#fff3e3"],
  ["Graphite", "#d3d3ce", "#57575a", "#121213", "#fafafa", "#929292"],
  ["Ice", "#c3e3f4", "#104bd5", "#121623", "#ef452c", "#95acca"],
] as const;
export function stock(index: number): Palette {
  const [name, paper, accent, ink, second, third] = STOCKS[index];
  const onAccent =
    contrast("#000000", accent) > contrast("#ffffff", accent)
      ? "#000000"
      : "#ffffff";
  return {
    name,
    paper,
    accent,
    ink,
    second,
    third,
    onAccent,
    onInk: paper,
    mute: ink,
    swatches: [paper, accent, ink, second, third],
  };
}
