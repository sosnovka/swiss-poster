import type { TypePlay } from "./design";
import type { Zone } from "./engine";
import type { GridGeom } from "./grid";
import { TYPE_ROLES, type TypeRole } from "./type";

/** Inset so a glyph stays off the rule at the edge of the block. */
export const CELL_PAD = 6;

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

function chooseFont(role: TypeRole, width: number, height: number, text: string, leading: number, flow: boolean): number {
  const chars = Math.max(1, Array.from(text.replace(/\n/g, "")).length);
  const explicit = text.split("\n").length;
  for (const font of ladder(role)) {
    const line = Math.max(1, Math.floor(font * leading));
    if (!flow && line > height) continue;
    const perLine = Math.max(1, Math.floor(width / (font * WIDTH)));
    if (perLine < 1) continue;
    const needed = Math.max(explicit, Math.ceil(chars / perLine));
    if (flow || needed <= Math.max(1, Math.floor(height / line))) return font;
  }
  return ladder(role).at(-1) ?? 13;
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
  const leading = leadingFor(role);
  const flow = role === "text" || role === "note";
  return {
    ...box,
    text: clean,
    font: chooseFont(role, innerW, innerH, clean, leading, flow),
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
  return blocks;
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
