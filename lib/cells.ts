import type { TypePlay } from "./design";
import type { Zone } from "./engine";
import type { GridGeom } from "./grid";
import { TYPE_ROLES, type TypeRole } from "./type";

/** Inset so a glyph stays off the rule at the edge of its row. */
export const CELL_PAD = 4;

/**
 * Wider than a Latin average, so a line wraps before it crosses the right-hand rule.
 * Cyrillic capitals are the wide case.
 */
const WIDTH = 0.78;

export type AlignedLine = {
  left: number;
  top: number;
  width: number;
  height: number;
  text: string;
  font: number;
  weight: number;
};

const ROLE_ORDER: TypeRole[] = ["display", "title", "text", "note"];

function ladder(role: TypeRole): number[] {
  const start = Math.max(0, ROLE_ORDER.indexOf(role));
  const sizes: number[] = [];
  for (const name of ROLE_ORDER.slice(start)) {
    for (const size of [...TYPE_ROLES[name]].sort((left, right) => right - left)) {
      if (!sizes.includes(size)) sizes.push(size);
    }
  }
  return sizes.length ? sizes : [13];
}

function widthOf(text: string, font: number): number {
  return Array.from(text).length * font * WIDTH;
}

/** Largest step of the role whose line box fits the row and whose longest word fits the measure. */
export function fontForRow(role: TypeRole, rowInner: number, measure: number, sample: string): number {
  const word = sample.trim() || "M";
  const cap = Math.floor(rowInner / 1.15);
  for (const font of ladder(role)) {
    if (font > cap) continue;
    if (widthOf(word, font) > measure) continue;
    return font;
  }
  const byWord = Math.floor(measure / Math.max(1, Array.from(word).length * WIDTH));
  return Math.max(8, Math.min(cap, byWord));
}

function wrap(words: string[], font: number, measure: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && widthOf(next, font) > measure) {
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

function paragraphsOf(text: string): string[][] {
  return text
    .split(/\n+/)
    .map((part) => part.split(/\s+/).filter(Boolean))
    .filter((part) => part.length);
}

function stackGroups(words: string[]): string[][] {
  if (words.length <= 4) return [words.slice(0, 1), words.slice(1)].filter((group) => group.length);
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
 * Flowing lines across the whole zone.
 * Each line occupies one row, so a horizontal rule falls between lines.
 * The left and right edges are the outer columns of the zone.
 */
export function alignText(
  zone: Zone,
  geom: GridGeom,
  text: string,
  role: TypeRole,
  play: TypePlay = "solid",
): AlignedLine[] {
  const left = (geom.colX[zone.c] ?? 0) + CELL_PAD;
  const measure = geom.spanW(zone.c, zone.w) - CELL_PAD * 2;
  const rowInner = geom.rowH - CELL_PAD * 2;
  const paragraphs = paragraphsOf(text);
  const words = paragraphs.flat();
  if (!words.length || zone.h < 1 || measure < 8 || rowInner < 8) return [];

  const logical: { text: string; font: number; weight: number }[] = [];
  if ((play === "scale" || play === "stack") && words.length > 1) {
    const groups = play === "scale" ? [[words[0]], words.slice(1)] : stackGroups(words);
    groups.forEach((group, index) => {
      const groupRole: TypeRole = index === 0 ? "display" : "title";
      const font = fontForRow(groupRole, rowInner, measure, longest(group));
      const weight = index === 0 ? 600 : 500;
      for (const line of wrap(group, font, measure)) logical.push({ text: line, font, weight });
    });
  } else {
    const font = fontForRow(role, rowInner, measure, longest(words));
    const weight = role === "display" || role === "title" ? 600 : 400;
    for (const para of paragraphs) {
      for (const line of wrap(para, font, measure)) logical.push({ text: line, font, weight });
    }
  }

  return logical.slice(0, zone.h).map((line, index) => ({
    left,
    top: (geom.rowY[zone.r + index] ?? 0) + CELL_PAD,
    width: measure,
    height: rowInner,
    text: line.text,
    font: line.font,
    weight: line.weight,
  }));
}
