import { contrast } from "./color";
import type { Design, Palette, TypePlay } from "./design";
import type { Treatment, Zone } from "./engine";
import type { GridGeom } from "./grid";
import type { Graphic } from "./marks";
import type { Hierarchy, Section } from "./summarize";
import { chooseTypeSize, type TypeRole } from "./type";

type Box = { left: number; top: number; width: number; height: number };

type Ink = { background: string; color: string };

const FONT = "Inter, Helvetica, Arial, sans-serif";

function xml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function frameOf(zone: Zone, geom: GridGeom): Box {
  let left = geom.colX[zone.c] ?? 0;
  let top = geom.rowY[zone.r] ?? 0;
  let width = geom.spanW(zone.c, zone.w);
  let height = geom.spanH(zone.r, zone.h);
  const bleed = zone.bleed ?? [];
  if (bleed.includes("left") && zone.c === 0) {
    width += left;
    left = 0;
  }
  if (bleed.includes("right") && zone.c + zone.w >= geom.spec.columns) width = geom.width - left;
  if (bleed.includes("top") && zone.r === 0) {
    height += top;
    top = 0;
  }
  if (bleed.includes("bottom") && zone.r + zone.h >= geom.spec.rows) height = geom.height - top;
  return { left, top, width, height };
}

function colorsFor(tone: Zone["tone"], palette: Palette): Ink {
  if (tone === "accent") return { background: palette.accent, color: palette.onAccent };
  if (tone === "ink") return { background: palette.ink, color: palette.onInk };
  return { background: palette.paper, color: palette.ink };
}

function num(value: number): string {
  return String(Math.round(value * 100) / 100);
}

function rect(box: Box, fill: string): string {
  return `<rect x="${num(box.left)}" y="${num(box.top)}" width="${num(box.width)}" height="${num(box.height)}" fill="${xml(fill)}" />`;
}

function motif(graphic: Graphic, box: Box, palette: Palette): string {
  const fill = palette[graphic.fill];
  const second = palette.second;
  if (graphic.kind === "square" || graphic.kind === "bar") return rect(box, fill);
  const size = Math.min(box.width, box.height);
  const x = box.left + (box.width - size) / 2;
  const y = box.top + (box.height - size) / 2;
  const scale = size / 100;
  const corner = graphic.corner ?? "bl";
  const quarter = {
    tl: "M0,0 H100 A100,100 0 0 1 0,100 Z",
    tr: "M100,0 H0 A100,100 0 0 0 100,100 Z",
    bl: "M0,100 H100 A100,100 0 0 0 0,0 Z",
    br: "M100,100 H0 A100,100 0 0 1 100,0 Z",
  }[corner];
  const body =
    graphic.kind === "circle"
      ? `<circle cx="50" cy="50" r="50" fill="${xml(fill)}" />`
      : graphic.kind === "ring"
        ? `<circle cx="50" cy="50" r="36" fill="none" stroke="${xml(fill)}" stroke-width="14" />`
        : graphic.kind === "quarter"
          ? `<path d="${quarter}" fill="${xml(fill)}" />`
          : `<path d="M14,86 A68,68 0 0 1 86,14" fill="none" stroke="${xml(fill)}" stroke-width="12" />
             <path d="M30,86 A52,52 0 0 1 86,30" fill="none" stroke="${xml(second)}" stroke-width="3" />`;
  return `<g transform="translate(${num(x)} ${num(y)}) scale(${num(scale)})">${body}</g>`;
}

function wrapLines(text: string, perLine: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (current && next.length > perLine) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines.length ? lines : [""];
}

function textBlock(
  box: Box,
  text: string,
  role: TypeRole,
  leading: number,
  weight: number,
  ink: Ink,
  spot?: { index: number; color: string },
): string {
  if (!text || box.width < 8 || box.height < 8) return "";
  const pad = 6;
  const width = box.width - pad * 2;
  const height = box.height - pad * 2;
  const font = chooseTypeSize(role, width, height, text, leading);
  const line = Math.max(1, Math.floor(font * leading));
  const fit = Math.max(1, Math.floor(height / line));
  const perLine = Math.max(1, Math.floor(width / (font * 0.62)));
  const lines = wrapLines(text, perLine).slice(0, fit);
  const x = box.left + pad;
  const y = box.top + pad + font * 0.8;
  const cursor = { word: 0 };
  const tspans = lines
    .map((content, index) => {
      const shift = index === 0 ? ` y="${num(y)}"` : ` dy="${line}"`;
      return `<tspan x="${num(x)}"${shift}>${spotLine(content, cursor, spot)}</tspan>`;
    })
    .join("");
  return `${rect(box, ink.background)}<text font-family="${FONT}" font-size="${font}" font-weight="${weight}" fill="${xml(ink.color)}">${tspans}</text>`;
}

function spotLine(line: string, cursor: { word: number }, spot?: { index: number; color: string }): string {
  const words = line.split(/(\s+)/);
  return words
    .map((word) => {
      if (!word.trim()) return xml(word);
      const colored = spot && cursor.word === spot.index;
      cursor.word += 1;
      return colored ? `<tspan fill="${xml(spot.color)}">${xml(word)}</tspan>` : xml(word);
    })
    .join("");
}

function spotIndex(words: string[], seed: number): number {
  const candidates = words
    .map((word, index) => ({ index, letters: word.replace(/[^\p{L}\p{N}]/gu, "").length }))
    .filter((item) => item.index > 0 && item.letters >= 4)
    .sort((left, right) => right.letters - left.letters || left.index - right.index);
  if (!candidates.length) return Math.max(0, words.length - 1);
  const pool = candidates.slice(0, Math.max(1, Math.ceil(candidates.length / 2)));
  return pool[seed % pool.length]?.index ?? words.length - 1;
}

function spotColor(background: string, palette: Palette, base: string): string {
  for (const candidate of [palette.accent, palette.second, palette.third, palette.ink, palette.paper]) {
    if (candidate.toUpperCase() === base.toUpperCase()) continue;
    if (contrast(candidate, background) >= 4.5) return candidate;
  }
  return base;
}

function stackLines(words: string[]): string[] {
  if (words.length <= 4) return words;
  const count = words.length > 9 ? 4 : 3;
  const base = Math.floor(words.length / count);
  let extra = words.length % count;
  const lines: string[] = [];
  let index = 0;
  for (let line = 0; line < count; line += 1) {
    const take = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra -= 1;
    lines.push(words.slice(index, index + take).join(" "));
    index += take;
  }
  return lines.filter(Boolean);
}

function lineFits(role: TypeRole, width: number, height: number, text: string): boolean {
  if (!text || width < 8 || height < 8) return false;
  const font = chooseTypeSize(role, width, height, text, 1.15);
  const line = Math.floor(font * 1.15);
  if (line > height) return false;
  const perLine = Math.max(1, Math.floor(width / (font * 0.62)));
  return Math.ceil(Array.from(text).length / perLine) <= Math.floor(height / line);
}

function roleThatFits(width: number, height: number, text: string, preferred: TypeRole): TypeRole | null {
  const order: TypeRole[] = preferred === "display" ? ["display", "title", "text"] : ["title", "text", "note"];
  return order.find((role) => lineFits(role, width, height, text)) ?? null;
}

function headlineSvg(box: Box, text: string, play: TypePlay, seed: number, ink: Ink, palette: Palette): string {
  const pad = 6;
  const width = box.width - pad * 2;
  const height = box.height - pad * 2;
  const words = text.split(/\s+/).filter(Boolean);
  if (play === "spot" && words.length > 1 && lineFits("display", width, height, text)) {
    return textBlock(box, text, "display", 1.15, 600, ink, {
      index: spotIndex(words, seed),
      color: spotColor(ink.background, palette, ink.color),
    });
  }
  if (play === "scale" && words.length > 1) {
    const leadH = Math.max(1, Math.floor(height * 0.62));
    const restH = height - leadH;
    const lead = words[0] ?? "";
    const rest = words.slice(1).join(" ");
    const leadRole = roleThatFits(width, leadH, lead, "display");
    const restRole = roleThatFits(width, restH, rest, "title");
    if (leadRole && restRole) {
      return [
        textBlock({ ...box, height: leadH + pad }, lead, leadRole, 1.15, 600, ink),
        textBlock({ ...box, top: box.top + leadH, height: restH + pad }, rest, restRole, 1.2, 500, ink),
      ].join("");
    }
  }
  if (play === "stack" && words.length > 1) {
    const lines = stackLines(words);
    const base = Math.floor(height / lines.length);
    const extra = height - base * lines.length;
    const slices = lines.map((line, index) => ({ line, height: base + (index < extra ? 1 : 0) }));
    const roles = slices.map((slice, index) => roleThatFits(width, slice.height, slice.line, index === 0 ? "display" : "title"));
    if (roles.every((role) => role !== null)) {
      let cursor = box.top;
      return slices
        .map((slice, index) => {
          const piece = textBlock(
            { ...box, top: cursor, height: slice.height + (index === 0 ? pad : 0) },
            slice.line,
            roles[index] as TypeRole,
            1.15,
            index === 0 ? 600 : 500,
            ink,
          );
          cursor += slice.height;
          return piece;
        })
        .join("");
    }
  }
  return textBlock(box, text, "display", 1.15, 600, ink);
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

function sectionSvg(zone: Zone, section: Section, geom: GridGeom, palette: Palette, compact = false): string {
  const ink = colorsFor(zone.tone, palette);
  if (compact || !section.body || zone.h < 2) {
    return textBlock(frameOf(zone, geom), section.heading, "title", 1.25, 500, ink);
  }
  const headH = Math.max(1, Math.round(zone.h * 0.4));
  return [
    textBlock(frameOf({ ...zone, h: headH }, geom), section.heading, "title", 1.2, 600, ink),
    textBlock(
      frameOf({ ...zone, r: zone.r + headH, h: Math.max(1, zone.h - headH) }, geom),
      section.body,
      "text",
      1.35,
      400,
      ink,
    ),
  ].join("");
}

function sectionsSvg(zone: Zone, copy: Hierarchy, design: Design): string {
  const parts = copy.sections.slice(0, 4);
  if (!parts.length) return "";
  const treatment = usableTreatment(design.treatment, zone, parts.length);
  const geom = design.composition.geom;
  const ink = colorsFor(zone.tone, design.palette);
  if (treatment === "prose" || treatment === "captions") {
    const text = parts.map((section) => `${section.heading}. ${section.body}`).join(treatment === "captions" ? " " : "\n");
    return textBlock(frameOf(zone, geom), text, treatment === "captions" ? "note" : "text", 1.35, 400, ink);
  }
  if (treatment === "columns" || treatment === "blocks") {
    return splitAcross(zone, parts.length)
      .map((piece, index) =>
        sectionSvg({ ...piece, tone: treatment === "blocks" && index % 2 === 1 ? "accent" : zone.tone }, parts[index], geom, design.palette),
      )
      .join("");
  }
  if (treatment === "lead") {
    const [first, ...rest] = parts;
    const leadH = Math.max(1, zone.h - (rest.length > 0 ? 1 : 0));
    const lead = sectionSvg({ ...zone, h: leadH }, first, geom, design.palette);
    const tail =
      rest.length > 0
        ? splitAcross({ ...zone, r: zone.r + leadH, h: 1 }, rest.length)
            .map((piece, index) => sectionSvg(piece, rest[index], geom, design.palette, true))
            .join("")
        : "";
    return lead + tail;
  }
  if (treatment === "marginal") {
    const labelW = zone.w > 2 ? 1 : 0;
    return splitDown({ ...zone, c: zone.c + labelW, w: Math.max(1, zone.w - labelW) }, parts.length)
      .map((piece, index) => {
        const label =
          labelW > 0
            ? textBlock(frameOf({ c: zone.c, r: piece.r, w: 1, h: 1, tone: zone.tone }, geom), parts[index].n, "note", 1.2, 500, ink)
            : "";
        return label + sectionSvg(piece, parts[index], geom, design.palette);
      })
      .join("");
  }
  return splitDown(zone, parts.length)
    .map((piece, index) => sectionSvg({ ...piece, tone: zone.tone }, parts[index], geom, design.palette))
    .join("");
}

/** Real vectors: rectangles, circles, paths, and editable type. No embedded image. */
export function posterSvg(design: Design, copy: Hierarchy): string {
  const geom = design.composition.geom;
  const { zones } = design.composition;
  const palette = design.palette;
  const figures = design.graphics.map((graphic) => motif(graphic, frameOf(graphic, geom), palette)).join("");
  const blocks: string[] = [];
  const put = (zone: Zone | null, body: string) => {
    if (zone && body) blocks.push(body);
  };
  if (zones.kicker) put(zones.kicker, textBlock(frameOf(zones.kicker, geom), copy.kicker, "note", 1.3, 500, colorsFor(zones.kicker.tone, palette)));
  if (zones.vertical) {
    const box = frameOf(zones.vertical, geom);
    const ink = colorsFor(zones.vertical.tone, palette);
    const font = Math.min(64, Math.max(16, Math.floor(box.width / 1.6)));
    blocks.push(
      `${rect(box, ink.background)}<text font-family="${FONT}" font-size="${font}" font-weight="600" fill="${xml(ink.color)}" transform="translate(${num(box.left + box.width - 8)} ${num(box.top + 12)}) rotate(90)">${xml(copy.headline)}</text>`,
    );
  }
  if (zones.headline) {
    const box = frameOf(zones.headline, geom);
    blocks.push(headlineSvg(box, copy.headline, design.typePlay, design.seed, colorsFor(zones.headline.tone, palette), palette));
  }
  if (zones.deck) put(zones.deck, textBlock(frameOf(zones.deck, geom), copy.deck, "text", 1.3, 400, colorsFor(zones.deck.tone, palette)));
  if (zones.sections) blocks.push(sectionsSvg(zones.sections, copy, design));
  if (zones.pull) put(zones.pull, textBlock(frameOf(zones.pull, geom), copy.pull, "title", 1.2, 500, colorsFor(zones.pull.tone, palette)));
  if (zones.footer) {
    const count = copy.mode === "empty" ? "Specimen" : `${copy.words} ${copy.unit}`;
    const line = [design.job, design.layoutName, design.division, count].filter(Boolean).join("  ·  ");
    put(zones.footer, textBlock(frameOf(zones.footer, geom), line, "note", 1.3, 400, colorsFor(zones.footer.tone, palette)));
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${geom.width}" height="${geom.height}" viewBox="0 0 ${geom.width} ${geom.height}">
  <rect width="100%" height="100%" fill="${xml(palette.paper)}" />
  <g id="figures">${figures}</g>
  <g id="type">${blocks.join("")}</g>
</svg>`;
}
