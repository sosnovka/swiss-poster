import type { TypePlay } from "./design";
import type { Zone } from "./engine";
import type { GridGeom } from "./grid";
import { TYPE_ROLES, type TypeRole } from "./type";

/** Inset so a glyph stays off the rule around its cell. */
export const CELL_PAD = 4;

/** One em per letter, so a Cyrillic word is not wider than its cell. */
const WIDTH = 1;

export type PlacedLine = {
  c: number;
  r: number;
  text: string;
  font: number;
  weight: number;
};

const ROLE_ORDER: TypeRole[] = ["display", "title", "text", "note"];

function ladder(role: TypeRole): number[] {
  const start = ROLE_ORDER.indexOf(role);
  const sizes: number[] = [];
  for (const name of ROLE_ORDER.slice(start)) {
    for (const size of [...TYPE_ROLES[name]].sort((left, right) => right - left)) {
      if (!sizes.includes(size)) sizes.push(size);
    }
  }
  return sizes.length ? sizes : [13];
}

function fits(font: number, innerW: number, innerH: number, word: string): boolean {
  const line = Math.floor(font * 1.15);
  if (line > innerH) return false;
  return Math.max(1, Array.from(word).length) * font * WIDTH <= innerW;
}

export function fontForCell(role: TypeRole, innerW: number, innerH: number, sample: string): number {
  const word = sample.trim() || "M";
  const chars = Math.max(1, Array.from(word).length);
  const cap = Math.max(1, Math.min(Math.floor(innerW / (chars * WIDTH)), Math.floor(innerH / 1.15)));
  for (const font of ladder(role)) {
    if (font <= cap && fits(font, innerW, innerH, word)) return font;
  }
  return cap;
}

function cellsOf(zone: Zone, down: boolean): { c: number; r: number }[] {
  const cells: { c: number; r: number }[] = [];
  if (down) {
    for (let c = 0; c < zone.w; c += 1) {
      for (let r = 0; r < zone.h; r += 1) cells.push({ c: zone.c + c, r: zone.r + r });
    }
    return cells;
  }
  for (let r = 0; r < zone.h; r += 1) {
    for (let c = 0; c < zone.w; c += 1) cells.push({ c: zone.c + c, r: zone.r + r });
  }
  return cells;
}

function wrap(words: string[], font: number, innerW: number): string[] {
  const lines: string[] = [];
  let current = "";
  const widthOf = (value: string) => Array.from(value).length * font * WIDTH;
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && widthOf(next) > innerW) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function longest(words: string[]): string {
  return words.reduce((best, word) => (Array.from(word).length > Array.from(best).length ? word : best), "");
}

function stackGroups(words: string[]): string[][] {
  if (words.length <= 4) return words.map((word) => [word]);
  const count = words.length > 9 ? 4 : 3;
  const base = Math.floor(words.length / count);
  let extra = words.length % count;
  const groups: string[][] = [];
  let index = 0;
  for (let line = 0; line < count; line += 1) {
    const take = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra -= 1;
    groups.push(words.slice(index, index + take));
    index += take;
  }
  return groups.filter((group) => group.length);
}

/**
 * One line per cell. The line is sized to the cell, so it does not cross a grid rule.
 * `down` fills a column before the next one, for type that runs vertically.
 */
export function flowTextOnGrid(
  zone: Zone,
  geom: GridGeom,
  text: string,
  role: TypeRole,
  play: TypePlay = "solid",
  down = false,
): PlacedLine[] {
  const innerW = geom.colW - CELL_PAD * 2;
  const innerH = geom.rowH - CELL_PAD * 2;
  const cells = cellsOf(zone, down);
  const paragraphs = text
    .split(/\n+/)
    .map((part) => part.split(/\s+/).filter(Boolean))
    .filter((part) => part.length);
  const words = paragraphs.flat();
  if (!words.length || !cells.length || innerW < 8 || innerH < 8) return [];

  const lines: { text: string; font: number; weight: number }[] = [];
  if (down) {
    const font = fontForCell(role, innerW, innerH, longest(words));
    for (const word of words) lines.push({ text: word, font, weight: role === "display" ? 600 : 500 });
  } else if ((play === "scale" || play === "stack") && words.length > 1) {
    const groups = play === "scale" ? [[words[0]], words.slice(1)] : stackGroups(words);
    groups.forEach((group, index) => {
      const groupRole: TypeRole = index === 0 ? "display" : "title";
      const font = fontForCell(groupRole, innerW, innerH, longest(group));
      const weight = index === 0 ? 600 : 500;
      for (const line of wrap(group, font, innerW)) lines.push({ text: line, font, weight });
    });
  } else {
    const font = fontForCell(role, innerW, innerH, longest(words));
    const weight = role === "display" || role === "title" ? 600 : 400;
    for (const para of paragraphs) {
      for (const line of wrap(para, font, innerW)) lines.push({ text: line, font, weight });
    }
  }

  return lines.slice(0, cells.length).map((line, index) => ({
    c: cells[index].c,
    r: cells[index].r,
    text: line.text,
    font: line.font,
    weight: line.weight,
  }));
}
