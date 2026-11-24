import { CELL_PAD, alignText, fontToFit, measureInk, visibleLines, wrapLines } from "./cells";
import type { Design, TypePlay } from "./design";
import { overlaps, type Treatment, type Zone } from "./engine";
import type { GridGeom } from "./grid";
import type { Hierarchy, Section } from "./summarize";
import type { TypeRole } from "./type";

/**
 * A paragraph keeps its own leading, so it can run past the row it was given.
 * When that paint would land on another text block, the later block moves.
 * Display and title do the same: their wrapped letters claim the rows they
 * actually cover, and the type underneath moves clear.
 */
export type Placement = {
  id: string;
  group: string;
  zone: Zone;
  text: string;
  role: TypeRole;
  play: TypePlay;
  down: boolean;
  crop: boolean;
  face: "display" | "sans";
  anchor: boolean;
  /** Stop painting this block at the top of this row. */
  clipRow?: number;
  /** Largest size to try. Set when the block has to sit in a shorter field. */
  maxFont?: number;
};

export function composePlacements(design: Design, copy: Hierarchy): Placement[] {
  const { zones } = design.composition;
  const items: Placement[] = [];
  const put = (item: Omit<Placement, "group"> & { group?: string }) => {
    if (!item.text.trim() || !item.zone) return;
    items.push({ ...item, group: item.group ?? item.id });
  };
  if (zones.kicker) {
    put({ id: "kicker", zone: zones.kicker, text: copy.kicker, role: "note", play: "solid", down: false, crop: false, face: "sans", anchor: false });
  }
  if (zones.vertical) {
    put({
      id: "vertical",
      zone: zones.vertical,
      text: copy.headline,
      role: "display",
      play: "solid",
      down: true,
      crop: design.contrast === "type",
      face: "display",
      anchor: true,
    });
  }
  if (zones.headline) {
    put({
      id: "headline",
      zone: zones.headline,
      text: copy.headline,
      role: "display",
      play: design.typePlay,
      down: false,
      crop: design.contrast === "type",
      face: "display",
      anchor: true,
    });
  }
  if (zones.deck) {
    put({ id: "deck", zone: zones.deck, text: copy.deck, role: "text", play: "solid", down: false, crop: false, face: "sans", anchor: false });
  }
  if (zones.sections) items.push(...sectionPlacements(zones.sections, copy, design));
  if (zones.pull) {
    put({ id: "pull", zone: zones.pull, text: copy.pull, role: "title", play: "solid", down: false, crop: false, face: "display", anchor: false });
  }
  return items;
}

export function settlePlacements(items: Placement[], geom: GridGeom): Placement[] {
  const next = items.map(clonePlacement);
  for (let pass = 0; pass < 8; pass += 1) {
    let changed = false;
    const flows = next
      .filter((item) => overflows(item, geom))
      .sort((a, b) => a.zone.r - b.zone.r || a.zone.c - b.zone.c);
    for (const item of flows) {
      if (resolve(item, next, geom)) changed = true;
    }
    if (!changed) break;
  }
  for (let pass = 0; pass < 4; pass += 1) {
    let changed = false;
    for (const item of next) {
      const claim = claimOf(item, geom);
      if (!claim) continue;
      const hits = next.filter((other) => other !== item && overlaps(paintedZone(other, geom), claim));
      if (!hits.length) continue;
      const prefer = claim.r + claim.h;
      if (item.anchor || item.role === "display") {
        const movable = hits.filter((other) => !other.anchor && other.role !== "display");
        if (movable.length && (relocateGroups(movable, next, geom, prefer) || relocateMembers(movable, next, geom, prefer))) {
          changed = true;
          continue;
        }
        const stop = Math.min(...hits.map((hit) => hit.zone.r));
        if (stop > item.zone.r) {
          item.clipRow = Math.min(item.clipRow ?? stop, stop);
          changed = true;
        }
        continue;
      }
      const pinned = hits.filter((other) => other.anchor || other.role === "display");
      if (pinned.length) {
        const floor = Math.max(...pinned.map((other) => paintedZone(other, geom).r + paintedZone(other, geom).h));
        if (relocateGroups([item], next, geom, floor) || relocateMembers([item], next, geom, floor)) {
          changed = true;
          continue;
        }
      }
      const stop = Math.min(...hits.map((hit) => hit.zone.r));
      if (fitBefore(item, stop, next, geom)) {
        changed = true;
        continue;
      }
      if (spill(item, stop, next, geom)) changed = true;
      const again = claimOf(item, geom);
      if (!again || !next.some((other) => other !== item && overlaps(paintedZone(other, geom), again))) continue;
      item.clipRow = Math.min(item.clipRow ?? stop, stop);
      changed = true;
    }
    if (!changed) break;
  }
  return next.filter((item) => item.text.trim());
}

/** Rows and columns the glyphs actually cover, including type that wraps past its zone. */
export function paintedZone(item: Placement, geom: GridGeom): Zone {
  if (item.down || !item.text.trim()) return item.zone;
  const blocks = alignText(item.zone, geom, item.text, item.role, item.play, item.crop);
  const clipY = item.clipRow != null ? geom.rowY[item.clipRow] : undefined;
  const originTop = geom.rowY[item.zone.r] ?? 0;
  const originLeft = geom.colX[item.zone.c] ?? 0;
  let bottom = originTop + geom.spanH(item.zone.r, item.zone.h);
  let right = originLeft + geom.spanW(item.zone.c, item.zone.w);
  for (const block of blocks) {
    const ink = measureInk(block, geom.width, clipY);
    if (ink.height <= 0) continue;
    const inkBottom = block.flow || block.crop ? block.top + ink.height : Math.min(block.top + ink.height, block.top + block.height);
    bottom = Math.max(bottom, Math.min(clipY ?? geom.height, inkBottom));
    const inkRight = block.crop ? block.left + ink.width : Math.min(block.left + ink.width, block.left + block.width);
    right = Math.max(right, Math.min(geom.width, inkRight));
  }
  const endRow = Math.min(geom.spec.rows, Math.max(item.zone.r + item.zone.h, rowAfter(geom, bottom)));
  const endCol = Math.min(geom.spec.columns, Math.max(item.zone.c + item.zone.w, columnAfter(geom, right)));
  return {
    ...item.zone,
    w: Math.max(1, endCol - item.zone.c),
    h: Math.max(1, endRow - item.zone.r),
  };
}

function resolve(item: Placement, items: Placement[], geom: GridGeom): boolean {
  const grew = growUp(item, items, geom);
  const claim = claimOf(item, geom);
  if (!claim) return grew;
  const blocking = () =>
    items.filter(
      (other) => other !== item && overlaps(paintedZone(other, geom), claim) && other.zone.r >= item.zone.r,
    );
  let obstacles = blocking();
  if (!obstacles.length) return grew;
  const prefer = claim.r + claim.h;
  const movable = () => blocking().filter((other) => !other.anchor);
  if (movable().length && slideStack(item, claim, items, geom) && !blocking().length) return true;
  if (movable().length && relocateGroups(movable(), items, geom, prefer) && !blocking().length) return true;
  if (movable().length && relocateMembers(movable(), items, geom, prefer) && !blocking().length) return true;
  obstacles = blocking();
  if (!obstacles.length) return true;
  if (item.role !== "display" && obstacles.every((other) => other.anchor || other.role === "display")) {
    const floor = Math.max(...obstacles.map((other) => paintedZone(other, geom).r + paintedZone(other, geom).h));
    if (relocateGroups([item], items, geom, floor) || relocateMembers([item], items, geom, floor)) return true;
  }
  const stop = Math.min(...obstacles.map((other) => other.zone.r));
  if (fitBefore(item, stop, items, geom)) return true;
  return spill(item, stop, items, geom) || grew;
}

/** Use the empty rows directly above the paragraph before covering the text below it. */
function growUp(item: Placement, items: Placement[], geom: GridGeom): boolean {
  if (item.anchor || item.down) return false;
  const claim = claimOf(item, geom);
  if (!claim) return false;
  let gap = 0;
  while (item.zone.r - gap > 0) {
    const probe: Zone = { c: item.zone.c, r: item.zone.r - gap - 1, w: item.zone.w, h: 1 };
    if (items.some((other) => other !== item && overlaps(paintedZone(other, geom), probe))) break;
    gap += 1;
  }
  if (gap < 1) return false;
  const take = Math.min(gap, claim.h);
  item.zone = { ...item.zone, r: item.zone.r - take, h: item.zone.h + take };
  return true;
}

/** Shrink the paragraph until it stops at the next block. */
function fitBefore(item: Placement, stopRow: number, items: Placement[], geom: GridGeom): boolean {
  if (item.down || (item.role !== "text" && item.role !== "note")) return false;
  const top = geom.rowY[item.zone.r] ?? 0;
  const limit = geom.rowY[stopRow] ?? geom.height;
  if (limit - top < 8) return false;
  const font = fontToFit(item.text, item.role, geom.spanW(item.zone.c, item.zone.w), limit - top);
  if (font == null) return false;
  item.maxFont = font;
  item.clipRow = undefined;
  const claim = claimOf(item, geom);
  if (claim && items.some((other) => other !== item && overlaps(other.zone, claim))) return false;
  return true;
}

function slideStack(flow: Placement, claim: Zone, items: Placement[], geom: GridGeom): boolean {
  const hits = items.filter((other) => other !== flow && !other.anchor && overlaps(other.zone, claim));
  if (!hits.length) return false;
  const firstR = Math.min(...hits.map((other) => other.zone.r));
  const delta = claim.r + claim.h - firstR;
  if (delta < 1) return false;
  const moving = items.filter(
    (other) => other !== flow && !other.anchor && columnsOverlap(other.zone, flow.zone) && other.zone.r >= firstR,
  );
  if (!moving.length) return false;
  const anchors = items.filter((other) => other.anchor);
  const still = items.filter((other) => other !== flow && !moving.includes(other));
  const rows = geom.spec.rows;
  const shifted = moving.map((other) => ({ ...other.zone, r: other.zone.r + delta }));
  if (shifted.some((zone) => zone.r < 0 || zone.r + zone.h > rows)) return false;
  if (shifted.some((zone) => anchors.some((anchor) => overlaps(zone, paintedZone(anchor, geom))))) return false;
  if (shifted.some((zone) => still.some((other) => overlaps(zone, paintedZone(other, geom))))) return false;
  moving.forEach((other, index) => {
    other.zone = shifted[index];
  });
  return true;
}

function relocateGroups(movable: Placement[], items: Placement[], geom: GridGeom, preferRow: number): boolean {
  const ids = [...new Set(movable.map((item) => item.group))].sort((a, b) => {
    const ar = Math.min(...items.filter((item) => item.group === a).map((item) => item.zone.r));
    const br = Math.min(...items.filter((item) => item.group === b).map((item) => item.zone.r));
    return br - ar;
  });
  let moved = false;
  for (const id of ids) {
    const members = items.filter((item) => item.group === id && !item.anchor);
    if (!members.length) continue;
    const blockers = items.filter((item) => item.group !== id).map((item) => paintedZone(item, geom));
    if (relocateGroup(members, blockers, geom, preferRow)) moved = true;
  }
  return moved;
}

function relocateGroup(members: Placement[], blockers: Zone[], geom: GridGeom, preferRow: number): boolean {
  const bounds = boundsOf(members);
  const home = findHome(bounds, blockers, geom, preferRow, true);
  if (!home) return false;
  const dc = home.c - bounds.c;
  const dr = home.r - bounds.r;
  if (dc === 0 && dr === 0) return false;
  const shifted = members.map((member) => ({ ...member.zone, c: member.zone.c + dc, r: member.zone.r + dr }));
  const { columns, rows } = geom.spec;
  if (shifted.some((zone) => zone.c < 0 || zone.r < 0 || zone.c + zone.w > columns || zone.r + zone.h > rows)) return false;
  if (shifted.some((zone) => hits(zone, blockers))) return false;
  members.forEach((member, index) => {
    member.zone = shifted[index];
  });
  return true;
}

function relocateMembers(movable: Placement[], items: Placement[], geom: GridGeom, preferRow: number): boolean {
  const ordered = [...movable].sort((a, b) => b.zone.r - a.zone.r || b.zone.c - a.zone.c);
  let moved = false;
  for (const item of ordered) {
    const blockers = items.filter((other) => other !== item).map((other) => paintedZone(other, geom));
    const home = findHome(item.zone, blockers, geom, preferRow, false);
    if (!home || (home.c === item.zone.c && home.r === item.zone.r && home.w === item.zone.w && home.h === item.zone.h)) continue;
    item.zone = home;
    moved = true;
  }
  return moved;
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function spill(item: Placement, stopRow: number, items: Placement[], geom: GridGeom): boolean {
  if (item.role === "display" || item.role === "title" || item.down) return false;
  if (item.anchor || (item.role !== "text" && item.role !== "note")) {
    item.clipRow = Math.min(item.clipRow ?? stopRow, stopRow);
    return true;
  }
  const blocks = alignText(item.zone, geom, item.text, item.role, item.play, item.crop);
  const block = [...blocks].reverse().find((entry) => entry.flow);
  if (!block) {
    item.clipRow = Math.min(item.clipRow ?? stopRow, stopRow);
    return true;
  }
  const limit = geom.rowY[stopRow] ?? geom.height;
  const wrapped = wrapLines(block.text, block.font, Math.max(1, block.width - CELL_PAD * 2));
  const keep = visibleLines(block, limit);
  const rest = wrapped.slice(keep.length);
  if (!rest.length) return false;
  if (blocks.length === 1) item.text = keep.join("\n");
  else item.clipRow = Math.min(item.clipRow ?? stopRow, stopRow);
  if (!rest.length) return true;
  const restText = rest.join("\n");
  if (items.some((other) => other.id.startsWith(`${item.id}-more`) && other.text === restText)) return true;
  const blockers = items.filter((other) => other !== item).map((other) => paintedZone(other, geom));
  blockers.push({ c: item.zone.c, r: item.zone.r, w: item.zone.w, h: Math.max(1, stopRow - item.zone.r) });
  if (wordCount(restText) < 6) {
    if (blocks.length === 1) item.text = [...keep, ...rest].join(" ");
    item.clipRow = undefined;
    return true;
  }
  const unpacked = park(item, restText, items, geom, blockers, stopRow);
  if (unpacked.trim() && blocks.length === 1) {
    item.text = [...keep, ...unpacked.split("\n")].join(" ");
    item.clipRow = undefined;
  }
  return true;
}

function park(
  item: Placement,
  restText: string,
  items: Placement[],
  geom: GridGeom,
  blockers: Zone[],
  preferRow: number,
): string {
  if (wordCount(restText) < 6 || items.length >= 28) return restText;
  const whole = placeRest(restText, item.role, item.zone, geom, blockers, preferRow);
  if (!whole) return restText;
  items.push(morePlacement(item, items.length, whole.zone, restText, whole.font));
  return "";
}

function morePlacement(item: Placement, index: number, zone: Zone, text: string, font: number): Placement {
  return {
    ...clonePlacement(item),
    id: `${item.id}-more-${index}`,
    group: `${item.group}-more`,
    zone,
    text,
    play: "solid",
    crop: false,
    down: false,
    anchor: false,
    clipRow: undefined,
    maxFont: font,
  };
}

function placeRest(
  text: string,
  role: TypeRole,
  prefer: Zone,
  geom: GridGeom,
  blockers: Zone[],
  preferRow: number,
): { zone: Zone; font: number } | null {
  const widest = Math.max(1, Math.min(prefer.w, geom.spec.columns));
  const widths = Array.from({ length: widest }, (_, index) => widest - index);
  let best: { zone: Zone; font: number; score: number } | null = null;
  for (const w of widths) {
    const widthPx = geom.spanW(0, w);
    for (let h = 1; h <= geom.spec.rows; h += 1) {
      const font = fontToFit(text, role, widthPx, geom.spanH(0, h));
      if (font == null) continue;
      const home = findHome({ ...prefer, c: prefer.c, r: preferRow, w, h }, blockers, geom, preferRow, true);
      if (!home) continue;
      const score = Math.abs(home.r - preferRow) * 6 + Math.abs(home.c - prefer.c) * 2 + (36 - font) * 2 + h;
      if (!best || score < best.score) best = { zone: home, font, score };
    }
  }
  return best ? { zone: best.zone, font: best.font } : null;
}

function findHome(target: Zone, blockers: Zone[], geom: GridGeom, preferRow: number, exact: boolean): Zone | null {
  const { columns, rows } = geom.spec;
  const minW = exact ? target.w : 1;
  const minH = exact ? target.h : 1;
  let best: { zone: Zone; score: number } | null = null;
  for (let w = Math.min(target.w, columns); w >= minW; w -= 1) {
    for (let h = Math.min(target.h, rows); h >= minH; h -= 1) {
      for (let r = 0; r <= rows - h; r += 1) {
        for (let c = 0; c <= columns - w; c += 1) {
          const zone: Zone = { ...target, c, r, w, h };
          if (hits(zone, blockers)) continue;
          const wantedH = Math.min(target.h, 3);
          const score =
            Math.max(0, target.w - w) * 14 +
            Math.max(0, wantedH - h) * 10 +
            Math.abs(c - target.c) * 2 +
            Math.abs(r - preferRow) * 6;
          if (!best || score < best.score) best = { zone, score };
        }
      }
    }
  }
  return best?.zone ?? null;
}

function overflows(item: Placement, geom: GridGeom): boolean {
  const claim = claimOf(item, geom);
  return claim != null && claim.h > 0;
}

function claimOf(item: Placement, geom: GridGeom): Zone | null {
  const cover = paintedZone(item, geom);
  const extraH = cover.r + cover.h - (item.zone.r + item.zone.h);
  const extraW = cover.c + cover.w - (item.zone.c + item.zone.w);
  if (extraH < 1 && extraW < 1) return null;
  if (extraW < 1) return { c: cover.c, r: item.zone.r + item.zone.h, w: cover.w, h: extraH };
  return cover;
}

function columnAfter(geom: GridGeom, x: number): number {
  const columns = geom.spec.columns;
  for (let column = 0; column < columns; column += 1) {
    if (x <= (geom.colX[column] ?? 0) + 1) return column;
  }
  return columns;
}

function rowAfter(geom: GridGeom, y: number): number {
  const rows = geom.spec.rows;
  for (let r = 0; r < rows; r += 1) {
    if (y <= (geom.rowY[r] ?? 0) + 1) return r;
  }
  return rows;
}

function columnsOverlap(a: Zone, b: Zone): boolean {
  return a.c < b.c + b.w && a.c + a.w > b.c;
}

function hits(zone: Zone, blockers: Zone[]): boolean {
  return blockers.some((blocker) => overlaps(zone, blocker));
}

function boundsOf(members: Placement[]): Zone {
  const c = Math.min(...members.map((member) => member.zone.c));
  const r = Math.min(...members.map((member) => member.zone.r));
  const right = Math.max(...members.map((member) => member.zone.c + member.zone.w));
  const bottom = Math.max(...members.map((member) => member.zone.r + member.zone.h));
  return { c, r, w: right - c, h: bottom - r, tone: members[0]?.zone.tone };
}

function clonePlacement(item: Placement): Placement {
  return { ...item, zone: { ...item.zone } };
}

function sectionPlacements(zone: Zone, copy: Hierarchy, design: Design): Placement[] {
  const parts = copy.sections.slice(0, 4);
  if (!parts.length) return [];
  const treatment = usableTreatment(design.treatment, zone, parts.length);
  if (treatment === "prose" || treatment === "captions") {
    const text = parts.map((section) => `${section.heading}. ${section.body}`).join(treatment === "captions" ? " " : "\n");
    return [
      {
        id: "sections",
        group: "sections",
        zone,
        text,
        role: treatment === "captions" ? "note" : "text",
        play: "solid",
        down: false,
        crop: false,
        face: "sans",
        anchor: false,
      },
    ];
  }
  if (treatment === "columns" || treatment === "blocks") {
    return splitAcross(zone, parts.length).flatMap((piece, index) =>
      piecePlacements(
        { ...piece, tone: treatment === "blocks" && index % 2 === 1 ? "accent" : zone.tone },
        parts[index],
        `col-${index}`,
      ),
    );
  }
  if (treatment === "lead") {
    const [first, ...rest] = parts;
    const leadH = Math.max(1, zone.h - (rest.length > 0 ? 1 : 0));
    const lead = piecePlacements({ ...zone, h: leadH }, first, "lead");
    const tail =
      rest.length > 0
        ? splitAcross({ ...zone, r: zone.r + leadH, h: 1 }, rest.length).flatMap((piece, index) =>
            piecePlacements(piece, rest[index], `tail-${index}`, true),
          )
        : [];
    return [...lead, ...tail];
  }
  if (treatment === "marginal") {
    const labelW = zone.w > 2 ? 1 : 0;
    return splitDown({ ...zone, c: zone.c + labelW, w: Math.max(1, zone.w - labelW) }, parts.length).flatMap((piece, index) => {
      const body = piecePlacements(piece, parts[index], `row-${index}`);
      if (labelW < 1) return body;
      const label: Placement = {
        id: `sections-${parts[index].n}-n`,
        group: "sections",
        zone: { c: zone.c, r: piece.r, w: 1, h: 1, tone: zone.tone },
        text: parts[index].n,
        role: "note",
        play: "solid",
        down: false,
        crop: false,
        face: "sans",
        anchor: false,
      };
      return [label, ...body];
    });
  }
  return splitDown(zone, parts.length).flatMap((piece, index) => {
    const section = parts[index];
    if (!section) return [];
    if (piece.w < 3) return piecePlacements({ ...piece, tone: zone.tone }, section, `row-${index}`);
    const body = piecePlacements({ ...piece, c: piece.c + 1, w: piece.w - 1, tone: zone.tone }, section, `row-${index}`);
    const label: Placement = {
      id: `sections-${section.n}-n`,
      group: "sections",
      zone: { c: piece.c, r: piece.r, w: 1, h: 1, tone: zone.tone },
      text: section.n,
      role: "note",
      play: "solid",
      down: false,
      crop: false,
      face: "sans",
      anchor: false,
    };
    return [label, ...body];
  });
}

function piecePlacements(zone: Zone, section: Section, suffix: string, compact = false): Placement[] {
  const head = (partial: Zone, text: string): Placement => ({
    id: `sections-${section.n}-${suffix}`,
    group: "sections",
    zone: partial,
    text,
    role: "title",
    play: "solid",
    down: false,
    crop: false,
    face: "sans",
    anchor: false,
  });
  if (compact || !section.body || zone.h < 2) return [head(zone, section.heading)];
  const headH = Math.max(1, Math.round(zone.h * 0.4));
  return [
    head({ ...zone, h: headH }, section.heading),
    {
      id: `sections-${section.n}-${suffix}-body`,
      group: "sections",
      zone: { ...zone, r: zone.r + headH, h: Math.max(1, zone.h - headH) },
      text: section.body,
      role: "text",
      play: "solid",
      down: false,
      crop: false,
      face: "sans",
      anchor: false,
    },
  ];
}

function splitAcross(zone: Zone, count: number): Zone[] {
  const width = Math.max(1, Math.floor(zone.w / count));
  return Array.from({ length: count }, (_, index) => {
    const c = zone.c + index * width;
    const w = index === count - 1 ? zone.c + zone.w - c : width;
    return { c, r: zone.r, w: Math.max(1, w), h: zone.h, tone: zone.tone };
  });
}

function splitDown(zone: Zone, count: number): Zone[] {
  const gap = zone.h >= count * 2 + (count - 1) ? 1 : 0;
  const usable = zone.h - gap * Math.max(0, count - 1);
  const height = Math.max(1, Math.floor(usable / count));
  const pieces: Zone[] = [];
  let cursor = zone.r;
  for (let index = 0; index < count; index += 1) {
    const h = index === count - 1 ? zone.r + zone.h - cursor : height;
    if (h < 1 || cursor >= zone.r + zone.h) break;
    pieces.push({ c: zone.c, r: cursor, w: zone.w, h, tone: zone.tone });
    cursor += h + gap;
  }
  return pieces;
}

function usableTreatment(treatment: Treatment, zone: Zone, count: number): Treatment {
  if (treatment === "vertical") return "stack";
  if (treatment === "columns" && zone.w < count * 2) return "stack";
  if (treatment === "blocks" && zone.w < count * 2) return "stack";
  if (treatment === "marginal" && zone.w < 3) return "stack";
  if ((treatment === "stack" || treatment === "lead") && zone.h < count) return "prose";
  return treatment;
}
