export const FORMATS = {
  portrait: { name: "Portrait", width: 720, height: 1018 },
  square: { name: "Square", width: 720, height: 720 },
  landscape: { name: "Landscape", width: 1018, height: 720 },
} as const;

export type SheetFormat = keyof typeof FORMATS;

export const FORMAT_IDS = Object.keys(FORMATS) as SheetFormat[];

/** Portrait sheet. Other formats read their size from FORMATS. */
export const SHEET_W = FORMATS.portrait.width;
export const SHEET_H = FORMATS.portrait.height;

export function sheetSize(format: SheetFormat = "portrait"): { width: number; height: number } {
  const size = FORMATS[format];
  return { width: size.width, height: size.height };
}

export function isSheetFormat(value: string): value is SheetFormat {
  return value === "portrait" || value === "square" || value === "landscape";
}
