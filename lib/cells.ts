import type { TypePlay } from "./design";
import type { Zone } from "./engine";
import type { GridGeom } from "./grid";
import { TYPE_ROLES, type TypeRole } from "./type";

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

/** Wider than a Latin average, so a line wraps before the right-hand rule. */
const WIDTH = 0.85;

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

function leadingFor(role: TypeRole): number {
  if (role === "display") return 1.1;
  if (role === "title") return 1.2;
  if (role === "note") return 1.3;
  return 1.35;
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
  return Math.max(1, Math.floor(font * leading));
}

/** Lines that start above `clipY`. The rest has to live somewhere else. */
export function visibleLines(block: TextBlock, clipY?: number): string[] {
  const lines = wrapLines(block.text, block.font, Math.max(1, block.width - CELL_PAD * 2));
  if (clipY == null) return lines;
  const capacity = Math.max(0, Math.floor((clipY - block.top - CELL_PAD) / lineBox(block.font, block.leading)));
  return lines.slice(0, capacity);
}

export function flowHeight(block: TextBlock, clipY?: number): number {
  const lines = visibleLines(block, clipY);
  if (!lines.length) return 0;
  return CELL_PAD * 2 + lines.length * lineBox(block.font, block.leading);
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

function chooseFont(role: TypeRole, width: number, height: number, text: string, leading: number, flow: boolean, maxFont?: number): number {
  const chars = Math.max(1, Array.from(text.replace(/\n/g, "")).length);
  const explicit = text.split("\n").length;
  const sizes = ladder(role).filter((size) => maxFont == null || size <= maxFont);
  for (const font of sizes.length ? sizes : [maxFont ?? 13]) {
    const line = Math.max(1, Math.floor(font * leading));
    if (!flow && line > height) continue;
    const perLine = Math.max(1, Math.floor(width / (font * WIDTH)));
    if (perLine < 1) continue;
    const needed = Math.max(explicit, Math.ceil(chars / perLine));
    if (flow || needed <= Math.max(1, Math.floor(height / line))) return font;
  }
  return sizes.at(-1) ?? maxFont ?? ladder(role).at(-1) ?? 13;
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
  maxFont?: number,
): TextBlock | null {
  const clean = text.trim();
  if (!clean || rowCount < 1) return null;
  const box = boxOf(zone, geom, rowStart, rowCount);
  const innerW = box.width - CELL_PAD * 2;
  const innerH = box.height - CELL_PAD * 2;
  if (innerW < 8 || innerH < 8) return null;
  const leading = leadingFor(role);
  const flow = role === "text" || role === "note";
  return {
    ...box,
    text: clean,
    font: chooseFont(role, innerW, innerH, clean, leading, flow, maxFont),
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
  maxFont?: number,
): TextBlock[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length || zone.h < 1 || zone.w < 1) return [];
  const groups = groupsFor(words, play);
  if (groups.length < 2 || zone.h < 2) {
    const block = makeBlock(zone, geom, 0, zone.h, words.join(" "), role, role === "display" || role === "title" ? 600 : 400, maxFont);
    if (block && cropLead && (role === "display" || play === "scale")) enlarge(block, geom.width);
    return block ? [block] : [];
  }
  const rows = shareRows(zone.h, groups.length);
  const blocks: TextBlock[] = [];
  let cursor = 0;
  groups.forEach((group, index) => {
    const block = makeBlock(zone, geom, cursor, rows[index] ?? 1, group.text, group.role, group.weight, maxFont);
    if (block && cropLead && index === 0) enlarge(block, geom.width);
    if (block) blocks.push(block);
    cursor += rows[index] ?? 1;
  });
  const lead = blocks[0];
  if (!lead?.crop) return blocks;
  const rest = blocks
    .slice(1)
    .map((block) => block.text)
    .join(" ")
    .trim();
  const row = rowBelowInk(lead, geom, zone);
  if (!rest || row == null) return [lead];
  const following = makeBlock({ ...zone, r: row, h: 1 }, geom, 0, 1, rest, "text", 400, maxFont);
  return following ? [lead, following] : [lead];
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
  const word = block.text.split(/\s+/)[0] ?? block.text;
  const chars = Math.max(1, Array.from(word).length);
  const distance = Math.max(block.width, pageWidth - block.left);
  block.font = Math.max(block.font, Math.round(distance / (chars * 0.48)));
  block.leading = 0.92;
  block.crop = true;
  block.width = Math.max(block.width, pageWidth - block.left);
}
