import { SHEET_H, SHEET_W } from "./sheet";

/** Golden section. Major divisions of the poster use 1/φ and 1/φ². */
export const PHI = (1 + Math.sqrt(5)) / 2;
export const PHI_MINOR = 1 / (PHI * PHI);
export const PHI_MAJOR = 1 / PHI;

export const COLUMN_OPTIONS = [4, 6, 8, 12] as const;
export const ROW_OPTIONS = [8, 12, 16] as const;
export const GUTTER_OPTIONS = [8, 12, 16, 24] as const;
export const MARGIN_OPTIONS = [32, 48, 64, 80] as const;

export type GridSpec = {
  columns: number;
  rows: number;
  gutter: number;
  margin: number;
};

export type GridGeom = {
  spec: GridSpec;
  colW: number;
  rowH: number;
  colX: number[];
  rowY: number[];
  innerW: number;
  innerH: number;
  spanW: (column: number, span: number) => number;
  spanH: (row: number, span: number) => number;
};

export function nearest(value: number, options: readonly number[]): number {
  return options.reduce((best, option) =>
    Math.abs(option - value) < Math.abs(best - value) ? option : best,
  );
}

export function minorCount(total: number, fraction: number): number {
  if (total <= 1) return 1;
  const rounded = Math.round(total * fraction);
  return Math.max(1, Math.min(total - 1, rounded));
}

/**
 * Margin is a fraction of the page. The gap is a fraction of the column.
 * Row count is chosen so each module is nearly square, or a golden rectangle.
 */
export function specFromRatios(
  columns: number,
  marginRatio: number,
  gutterRatio: number,
  module: "square" | "golden" | "wide",
): GridSpec {
  const margin = nearest(SHEET_W * marginRatio, MARGIN_OPTIONS);
  const innerW = SHEET_W - margin * 2;
  const innerH = SHEET_H - margin * 2;
  const colW = innerW / (columns + (columns - 1) * gutterRatio);
  const gutter = nearest(colW * gutterRatio, GUTTER_OPTIONS);
  const fittedCol = (innerW - (columns - 1) * gutter) / columns;
  const target =
    module === "square" ? fittedCol : module === "golden" ? fittedCol / PHI : fittedCol * PHI;
  const rows = nearest((innerH + gutter) / (target + gutter), ROW_OPTIONS);
  return normalizeSpec({ columns, rows, gutter, margin });
}

export function normalizeSpec(spec: GridSpec): GridSpec {
  const columns = nearest(spec.columns, COLUMN_OPTIONS);
  const rows = nearest(spec.rows, ROW_OPTIONS);
  let gutter = nearest(spec.gutter, GUTTER_OPTIONS);
  let margin = nearest(spec.margin, MARGIN_OPTIONS);
  const minField = 28;
  const shrink = (value: number, options: readonly number[]) => {
    const index = options.indexOf(value);
    return index > 0 ? options[index - 1] : value;
  };
  while ((SHEET_W - margin * 2 - (columns - 1) * gutter) / columns < minField && gutter !== GUTTER_OPTIONS[0]) {
    const next = shrink(gutter, GUTTER_OPTIONS);
    if (next === gutter) break;
    gutter = next;
  }
  while ((SHEET_W - margin * 2 - (columns - 1) * gutter) / columns < minField && margin !== MARGIN_OPTIONS[0]) {
    const next = shrink(margin, MARGIN_OPTIONS);
    if (next === margin) break;
    margin = next;
  }
  return { columns, rows, gutter, margin };
}

export function gridGeometry(spec: GridSpec): GridGeom {
  const safe = normalizeSpec(spec);
  const { columns, rows, gutter, margin } = safe;
  const innerW = SHEET_W - margin * 2;
  const innerH = SHEET_H - margin * 2;
  const colW = (innerW - (columns - 1) * gutter) / columns;
  const rowH = (innerH - (rows - 1) * gutter) / rows;
  const colX = Array.from({ length: columns }, (_, index) => margin + index * (colW + gutter));
  const rowY = Array.from({ length: rows }, (_, index) => margin + index * (rowH + gutter));
  const spanW = (column: number, span: number) => span * colW + Math.max(0, span - 1) * gutter;
  const spanH = (row: number, span: number) => span * rowH + Math.max(0, span - 1) * gutter;
  return { spec: safe, colW, rowH, colX, rowY, innerW, innerH, spanW, spanH };
}

export function moduleKind(geom: GridGeom): "square" | "golden" | "free" {
  const ratio = geom.rowH / geom.colW;
  if (Math.abs(ratio - 1) < 0.1) return "square";
  if (Math.abs(ratio - 1 / PHI) < 0.1 || Math.abs(ratio - PHI) < 0.1) return "golden";
  return "free";
}

export function gridLabel(geom: GridGeom): string {
  const { columns, rows, gutter, margin } = geom.spec;
  const kind = moduleKind(geom);
  const moduleName = kind === "square" ? "square module" : kind === "golden" ? "golden module" : "module";
  return `${columns} × ${rows} · gap ${gutter} · margin ${margin} · ${moduleName}`;
}

/** Integer span whose pixel box is as close as possible to a golden rectangle. */
export function goldenSpan(geom: GridGeom, maxW: number, maxH: number): { w: number; h: number } {
  let best = { w: 1, h: 1, error: Number.POSITIVE_INFINITY };
  const widthLimit = Math.max(1, Math.min(maxW, geom.spec.columns));
  const heightLimit = Math.max(1, Math.min(maxH, geom.spec.rows));
  for (let w = 1; w <= widthLimit; w += 1) {
    for (let h = 1; h <= heightLimit; h += 1) {
      const ratio = geom.spanW(0, w) / geom.spanH(0, h);
      const error = Math.min(Math.abs(ratio - PHI), Math.abs(ratio - 1 / PHI));
      if (error < best.error) best = { w, h, error };
    }
  }
  return { w: best.w, h: best.h };
}
