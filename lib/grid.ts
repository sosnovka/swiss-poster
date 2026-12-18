import { sheetSize, type SheetFormat } from "./sheet";
import { TEXT_LINE } from "./type";

/** Golden section. Major divisions of the poster use 1/φ and 1/φ². */
export const PHI = (1 + Math.sqrt(5)) / 2;
export const PHI_MINOR = 1 / (PHI * PHI);
export const PHI_MAJOR = 1 / PHI;

export const COLUMN_OPTIONS = [3, 4, 6, 8, 12] as const;
export const ROW_OPTIONS = [6, 8, 10, 12, 14, 16] as const;
export const GUTTER_OPTIONS = [8, 12, 16, 24] as const;

/**
 * Four edges in a fixed proportion. Equal margins are the dull case in
 * Müller-Brockmann’s margin chapter; the others keep a heavier foot and,
 * except Optical, unequal sides. Trim lets one edge meet the sheet.
 * Parts are left, top, right, bottom.
 */
export const MARGIN_SCHEMES = {
  classic: { name: "Classic", left: 2, top: 3, right: 4, bottom: 6 },
  golden: { name: "Golden", left: 2, top: 3, right: 5, bottom: 8 },
  optical: { name: "Optical", left: 3, top: 2, right: 3, bottom: 5 },
  wide: { name: "Wide left", left: 4, top: 3, right: 2, bottom: 6 },
  trim: { name: "Trim", left: 0, top: 2, right: 3, bottom: 4 },
  even: { name: "Even", left: 1, top: 1, right: 1, bottom: 1 },
} as const;

export type MarginScheme = keyof typeof MARGIN_SCHEMES;

export type Margins = {
  scheme: MarginScheme;
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type GridSpec = {
  columns: number;
  rows: number;
  gutter: number;
  margins: Margins;
  format?: SheetFormat;
};

export type GridGeom = {
  spec: GridSpec;
  width: number;
  height: number;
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

/** Scale a margin recipe so the two sides together take about a sixth of the width. */
export function marginsFromScheme(
  scheme: MarginScheme,
  format: SheetFormat = "portrait",
): Margins {
  const parts = MARGIN_SCHEMES[scheme];
  const across = parts.left + parts.right || parts.top + parts.bottom || 1;
  const unit =
    (sheetSize(format).width * (scheme === "trim" ? 0.12 : 0.17)) / across;
  const edge = (part: number) => Math.round((part * unit) / 4) * 4;
  return {
    scheme,
    left: edge(parts.left),
    top: edge(parts.top),
    right: edge(parts.right),
    bottom: edge(parts.bottom),
  };
}

/**
 * The grid is built from the text line.
 * The gutter is one line. Each row is two lines. As many rows as fit are used,
 * and whatever is left becomes part of the foot.
 */
export function specFromRatios(
  columns: number,
  scheme: MarginScheme,
  gutterRatio: number,
  module: "square" | "golden" | "wide",
  format: SheetFormat = "portrait",
): GridSpec {
  void gutterRatio;
  void module;
  const margins = marginsFromScheme(scheme, format);
  const sheet = sheetSize(format);
  const innerW = sheet.width - margins.left - margins.right;
  const innerH = sheet.height - margins.top - margins.bottom;
  let gutter: number = TEXT_LINE;
  while (
    gutter > GUTTER_OPTIONS[0] &&
    (innerW - (columns - 1) * gutter) / columns < 36
  ) {
    const index = GUTTER_OPTIONS.indexOf(
      gutter as (typeof GUTTER_OPTIONS)[number],
    );
    gutter = GUTTER_OPTIONS[Math.max(0, index - 1)] ?? GUTTER_OPTIONS[0];
  }
  const rowH = TEXT_LINE * 2;
  const rows =
    [...ROW_OPTIONS]
      .reverse()
      .find((count) => count * rowH + (count - 1) * gutter <= innerH) ??
    ROW_OPTIONS[0];
  return normalizeSpec({ columns, rows, gutter, margins, format });
}

export function normalizeSpec(spec: GridSpec): GridSpec {
  const columns = nearest(spec.columns, COLUMN_OPTIONS);
  const rows = nearest(spec.rows, ROW_OPTIONS);
  let gutter = nearest(spec.gutter, GUTTER_OPTIONS);
  const format = spec.format ?? "portrait";
  const sheet = sheetSize(format);
  const margins = spec.margins ?? marginsFromScheme("classic", format);
  const minField = 28;
  const shrink = (value: number, options: readonly number[]) => {
    const index = options.indexOf(value);
    return index > 0 ? options[index - 1] : value;
  };
  while (
    (sheet.width - margins.left - margins.right - (columns - 1) * gutter) /
      columns <
      minField &&
    gutter !== GUTTER_OPTIONS[0]
  ) {
    const next = shrink(gutter, GUTTER_OPTIONS);
    if (next === gutter) break;
    gutter = next;
  }
  while (
    rows * TEXT_LINE + (rows - 1) * gutter >
      sheet.height - margins.top - margins.bottom &&
    gutter > 8
  )
    gutter = shrink(gutter, GUTTER_OPTIONS);
  return { columns, rows, gutter, margins, format };
}

export function gridGeometry(spec: GridSpec): GridGeom {
  const safe = normalizeSpec(spec);
  const { columns, rows, gutter, margins } = safe;
  const sheet = sheetSize(safe.format ?? "portrait");
  const innerW = sheet.width - margins.left - margins.right;
  const innerH = sheet.height - margins.top - margins.bottom;
  const colW = (innerW - (columns - 1) * gutter) / columns;
  const line = TEXT_LINE;
  let lines = Math.max(
    2,
    Math.floor((innerH - (rows - 1) * gutter) / (rows * line)),
  );
  while (
    lines > 1 &&
    rows * (lines * line) + (rows - 1) * gutter > innerH + 0.5
  )
    lines -= 1;
  const fitted = rows * (lines * line) + (rows - 1) * gutter;
  const rowH =
    fitted <= innerH + 0.5
      ? lines * line
      : (innerH - (rows - 1) * gutter) / rows;
  const colX = Array.from(
    { length: columns },
    (_, index) => margins.left + index * (colW + gutter),
  );
  const rowY = Array.from(
    { length: rows },
    (_, index) => margins.top + index * (rowH + gutter),
  );
  const spanW = (column: number, span: number) =>
    span * colW + Math.max(0, span - 1) * gutter;
  const spanH = (row: number, span: number) =>
    span * rowH + Math.max(0, span - 1) * gutter;
  return {
    spec: safe,
    width: sheet.width,
    height: sheet.height,
    colW,
    rowH,
    colX,
    rowY,
    innerW,
    innerH,
    spanW,
    spanH,
  };
}

export function gridLabel(geom: GridGeom): string {
  const { columns, rows, gutter, margins } = geom.spec;
  const lines = Math.max(1, Math.round(geom.rowH / TEXT_LINE));
  const frame = `${margins.left}/${margins.top}/${margins.right}/${margins.bottom}`;
  return `${columns} × ${rows} · ${lines} lines · gap ${gutter} · ${MARGIN_SCHEMES[margins.scheme].name} ${frame}`;
}

/** Integer span whose pixel box is as close as possible to a golden rectangle. */
export function goldenSpan(
  geom: GridGeom,
  maxW: number,
  maxH: number,
): { w: number; h: number } {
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
