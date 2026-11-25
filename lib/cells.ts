import type { TypePlay } from "./design";
import type { Zone } from "./engine";
import type { GridGeom } from "./grid";
import { TYPE_ROLES, lineUnit, type TypeRole } from "./type";

/**
 * No inset. A capital's top and the left stem sit on the grid line.
 * The line box still has empty space above the cap; callers pull the glyphs up by CAP_GAP.
 */
export const CELL_PAD = 0;

/** Cap top, below the top of a line-height:1 box, as a fraction of the em. Measured on Inter and Inter Tight. */
export const CAP_GAP = 0.13;

/** Distance from the layout origin to the left edge of a capital, as a fraction of the em. */
export function stemInset(tight: boolean): number {
  return tight ? 0.05 : 0.08;
}

/** How far to lift a line so its cap height meets the top of the block. */
export function capLift(font: number, linePx: number): number {
  return Math.max(0, (linePx - font) / 2) + CAP_GAP * font;
}

/**
 * Advance width of Inter Tight at 600, with a little room so a line wraps
 * before the column rule. Measured on the roman, not the cap line.
 */
const WIDTH = 0.58;

export type TextBlock = {
  left: number;
  top: number;
  width: number;
  height: number;
  text: string;
  font: number;
  weight: number;
  leading: number;
  /** Huge type. The block runs to the page edge; the sheet crops it. */
  crop?: boolean;
  /** A paragraph. It keeps its own leading and is not cut off at the row. */
  flow?: boolean;
};

function ladder(role: TypeRole): number[] {
  return [TYPE_ROLES[role][0]];
}

function leadingFor(role: TypeRole): number {
  return lineUnit(role) / TYPE_ROLES[role][0];
}

/** Break a paragraph into lines the way the poster paints them. */
export function wrapLines(text: string, font: number, innerWidth: number): string[] {
  const perLine = Math.max(1, Math.floor(innerWidth / Math.max(1, font * WIDTH)));
  const lines: string[] = [];
  for (const part of text.split("\n")) {
    const words = part.split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (current && Array.from(next).length > perLine) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export function lineBox(font: number, leading: number): number {
  return Math.max(1, Math.round(font * leading));
}

/** A reading line of about nine words. Longer text stays inside this measure. */
export function readingMeasure(font: number): number {
  return Math.round(9 * 6 * font * WIDTH);
}

/** Lines that start above `clipY`. The rest has to live somewhere else. */
export function visibleLines(block: TextBlock, clipY?: number): string[] {
  const lines = wrapLines(block.text, block.font, Math.max(1, block.width - CELL_PAD * 2));
  if (clipY == null) return lines;
  const linePx = block.flow ? lineBox(block.font, block.leading) : block.font * block.leading;
  const capacity = Math.max(0, Math.floor((clipY - block.top - CELL_PAD) / linePx));
  return lines.slice(0, capacity);
}

export function flowHeight(block: TextBlock, clipY?: number): number {
  const lines = visibleLines(block, clipY);
  if (!lines.length) return 0;
  return CELL_PAD * 2 + lines.length * lineBox(block.font, block.leading);
}

/** Pixel size of the glyphs as the poster paints them, including a word wider than its column. */
export function measureInk(block: TextBlock, pageWidth: number, clipY?: number): { width: number; height: number } {
  const measure = block.crop ? Math.max(block.width, pageWidth - block.left) : block.width;
  const probe = { ...block, width: measure };
  const lines = visibleLines(probe, clipY);
  if (!lines.length) return { width: 0, height: 0 };
  const linePx = block.flow ? lineBox(block.font, block.leading) : block.font * block.leading;
  const longest = lines.reduce((max, line) => Math.max(max, Array.from(line).length), 1);
  return {
    width: Math.min(Math.max(0, pageWidth - block.left), longest * block.font * WIDTH),
    height: lines.length * linePx,
  };
}

/**
 * Fit as much of `text` as possible into a pixel box.
 * Prefers showing every line, then a larger size.
 */
export function splitToFit(
  text: string,
  role: TypeRole,
  width: number,
  maxHeight: number,
): { font: number; keep: string; rest: string } | null {
  const leading = leadingFor(role);
  const inner = Math.max(1, width - CELL_PAD * 2);
  let best: { font: number; keep: string; rest: string; kept: number } | null = null;
  for (const font of ladder(role)) {
    const lines = wrapLines(text, font, inner);
    if (!lines.length) continue;
    const capacity = Math.floor((maxHeight - CELL_PAD * 2) / lineBox(font, leading));
    if (capacity < 1) continue;
    const keep = lines.slice(0, capacity);
    const rest = lines.slice(capacity);
    const kept = keep.join(" ").length;
    const complete = rest.length === 0;
    const better =
      !best ||
      (complete && best.rest.length > 0) ||
      (complete && best.rest.length === 0 && font > best.font) ||
      (!complete && best.rest.length > 0 && (kept > best.kept || (kept === best.kept && font > best.font)));
    if (better) best = { font, keep: keep.join("\n"), rest: rest.join("\n"), kept };
  }
  if (!best?.keep.trim()) return null;
  return { font: best.font, keep: best.keep, rest: best.rest };
}

/** Largest role size whose lines fit in `maxHeight`, or null when none do. */
export function fontToFit(text: string, role: TypeRole, width: number, maxHeight: number): number | null {
  const leading = leadingFor(role);
  const innerW = Math.max(1, width - CELL_PAD * 2);
  for (const font of ladder(role)) {
    const lines = wrapLines(text, font, innerW);
    const paint = CELL_PAD * 2 + Math.max(1, lines.length || 1) * lineBox(font, leading);
    if (paint <= maxHeight) return font;
  }
  return null;
}

function chooseFont(role: TypeRole): number {
  return TYPE_ROLES[role][0];
}

function boxOf(zone: Zone, geom: GridGeom, rowStart: number, rowCount: number): Pick<TextBlock, "left" | "top" | "width" | "height"> {
  const top = geom.rowY[zone.r + rowStart] ?? 0;
  const last = zone.r + rowStart + rowCount - 1;
  const bottom = (geom.rowY[last] ?? top) + geom.rowH;
  return {
    left: geom.colX[zone.c] ?? 0,
    top,
    width: geom.spanW(zone.c, zone.w),
    height: Math.max(geom.rowH, bottom - top),
  };
}

function makeBlock(
  zone: Zone,
  geom: GridGeom,
  rowStart: number,
  rowCount: number,
  text: string,
  role: TypeRole,
  weight: number,
): TextBlock | null {
  const clean = text.trim();
  if (!clean || rowCount < 1) return null;
  const box = boxOf(zone, geom, rowStart, rowCount);
  const innerW = box.width - CELL_PAD * 2;
  const innerH = box.height - CELL_PAD * 2;
  if (innerW < 8 || innerH < 8) return null;
  const inset = zone.tone === "accent" || zone.tone === "ink" ? 8 : 0;
  if (inset && box.width > inset * 2 + 24) {
    box.left += inset;
    box.width -= inset * 2;
  }
  if ((role === "text" || role === "note") && box.width > readingMeasure(chooseFont(role))) {
    box.width = readingMeasure(chooseFont(role));
  }
  const leading = leadingFor(role);
  const flow = role === "text" || role === "note";
  return {
    ...box,
    text: clean,
    font: chooseFont(role),
    weight,
    leading,
    flow,
  };
}

function shareRows(total: number, count: number): number[] {
  const safe = Math.max(1, Math.min(count, total));
  const base = Math.floor(total / safe);
  let extra = total - base * safe;
  return Array.from({ length: safe }, () => {
    const rows = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra -= 1;
    return Math.max(1, rows);
  });
}

function groupsFor(words: string[], play: TypePlay): { text: string; role: TypeRole; weight: number }[] {
  if (play === "scale" && words.length > 1) {
    return [
      { text: words[0], role: "display", weight: 600 },
      { text: words.slice(1).join(" "), role: "text", weight: 400 },
    ];
  }
  if (play === "stack" && words.length > 1) {
    const count = words.length > 9 ? 4 : words.length > 4 ? 3 : 2;
    const shares = shareRows(words.length, count);
    const groups: { text: string; role: TypeRole; weight: number }[] = [];
    let index = 0;
    shares.forEach((take, group) => {
      groups.push({
        text: words.slice(index, index + take).join(" "),
        role: group === 0 ? "display" : "text",
        weight: group === 0 ? 600 : 400,
      });
      index += take;
    });
    return groups.filter((group) => group.text);
  }
  return [];
}

/**
 * Grid-aligned blocks. A paragraph is one block: its edges sit on the grid,
 * and the words inside follow that block's own leading.
 */
export function alignText(
  zone: Zone,
  geom: GridGeom,
  text: string,
  role: TypeRole,
  play: TypePlay = "solid",
  cropLead = false,
): TextBlock[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length || zone.h < 1 || zone.w < 1) return [];
  const groups = groupsFor(words, play);
  if (groups.length < 2 || zone.h < 2) {
    const block = makeBlock(zone, geom, 0, zone.h, words.join(" "), role, role === "display" || role === "title" ? 600 : 400);
    if (block && cropLead && (role === "display" || play === "scale")) enlarge(block, geom.width);
    return block ? [block] : [];
  }
  const rows = shareRows(zone.h, groups.length);
  const blocks: TextBlock[] = [];
  let cursor = 0;
  groups.forEach((group, index) => {
    const block = makeBlock(zone, geom, cursor, rows[index] ?? 1, group.text, group.role, group.weight);
    if (block && cropLead && index === 0) enlarge(block, geom.width);
    if (block) blocks.push(block);
    cursor += rows[index] ?? 1;
  });
  const lead = blocks[0];
  if (lead?.crop) {
    const rest = blocks
      .slice(1)
      .map((block) => block.text)
      .join(" ")
      .trim();
    const row = rowBelowInk(lead, geom, zone);
    if (!rest || row == null) return clearStack([lead], geom);
    const following = makeBlock({ ...zone, r: row, h: 1 }, geom, 0, 1, rest, "text", 400);
    return clearStack(following ? [lead, following] : [lead], geom);
  }
  return clearStack(blocks, geom);
}

/** Keep a later line off the glyphs of the line above it. */
function clearStack(blocks: TextBlock[], geom: GridGeom): TextBlock[] {
  const next: TextBlock[] = [];
  let floor = Number.NEGATIVE_INFINITY;
  for (const block of blocks) {
    const copy = { ...block };
    if (copy.top < floor - 1) {
      const row = rowTopAfter(geom, floor);
      if (row == null) break;
      copy.top = row;
    }
    next.push(copy);
    floor = copy.top + measureInk(copy, geom.width).height;
  }
  return next;
}

function rowTopAfter(geom: GridGeom, y: number): number | null {
  for (let row = 0; row < geom.spec.rows; row += 1) {
    const top = geom.rowY[row] ?? 0;
    if (top >= y - 1) return top;
  }
  return null;
}

/** First grid row whose top is clear of the cropped word. */
function rowBelowInk(lead: TextBlock, geom: GridGeom, zone: Zone): number | null {
  const inkBottom = lead.top + lead.font * 0.75;
  for (let row = zone.r; row < zone.r + zone.h && row < geom.spec.rows; row += 1) {
    if ((geom.rowY[row] ?? 0) >= inkBottom - 1) return row;
  }
  return null;
}

/** A lead word big enough to run off the page. The sheet edge crops it, not the grid. */
function enlarge(block: TextBlock, pageWidth: number) {
  block.crop = true;
  block.width = Math.max(block.width, pageWidth - block.left);
}
