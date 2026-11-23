import { CELL_PAD, alignText } from "./cells";
import type { Design, Palette, TypePlay } from "./design";
import type { Treatment, Zone } from "./engine";
import type { GridGeom } from "./grid";
import type { Graphic } from "./marks";
import type { Hierarchy, Section } from "./summarize";
import type { TypeRole } from "./type";

function paintZone(
  zone: Zone,
  text: string,
  role: TypeRole,
  design: Design,
  play: TypePlay = "solid",
  down = false,
): string {
  const geom = design.composition.geom;
  const lines = down
    ? []
    : alignText(zone, geom, text, role, play, design.contrast === "type" && role === "display");
  const ink = colorsFor(zone.tone, design.palette);
  const ground = zone.tone === "accent" || zone.tone === "ink";
  const frame = frameOf(zone, geom);
  const background = ground ? rect(frame, ink.background) : "";
  if (down) {
    const font = Math.min(48, Math.max(13, Math.floor((geom.colW - CELL_PAD * 2) / 1.15)));
    return `${background}<text font-family="${FONT}" font-size="${font}" font-weight="600" fill="${xml(ink.color)}" transform="translate(${num(frame.left + frame.width - CELL_PAD)} ${num(frame.top + CELL_PAD)}) rotate(90)">${xml(text)}</text>`;
  }
  return (
    background +
    lines
      .map((line) => {
        const innerW = (line.crop ? geom.width - line.left : line.width) - CELL_PAD * 2;
        const linePx = Math.max(1, Math.floor(line.font * line.leading));
        const perLine = Math.max(1, Math.floor(innerW / (line.font * 0.85)));
        const words = line.text.split(/\s+/);
        const wrapped: string[] = [];
        let current = "";
        for (const word of words) {
          const next = current ? `${current} ${word}` : word;
          if (!line.crop && current && Array.from(next).length > perLine) {
            wrapped.push(current);
            current = word;
          } else {
            current = next;
          }
        }
        if (current) wrapped.push(current);
        const room = Math.floor((line.height - CELL_PAD * 2) / linePx);
        const shown = line.crop || line.flow ? wrapped : wrapped.slice(0, Math.max(1, room));
        const tspans = shown
          .map((content, index) => {
            const y = line.top + CELL_PAD + line.font * 0.8 + index * linePx;
            return `<tspan x="${num(line.left + CELL_PAD)}" y="${num(y)}">${xml(content)}</tspan>`;
          })
          .join("");
        return `<text font-family="${FONT}" font-size="${line.font}" font-weight="${line.weight}" fill="${xml(ink.color)}">${tspans}</text>`;
      })
      .join("")
  );
}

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
  const zoom = graphic.crop && graphic.crop > 1 ? graphic.crop : 1;
  const scale = (size / 100) * zoom;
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

function sectionSvg(zone: Zone, section: Section, design: Design, compact = false): string {
  if (compact || !section.body || zone.h < 2) return paintZone(zone, section.heading, "title", design);
  const headH = Math.max(1, Math.round(zone.h * 0.4));
  return [
    paintZone({ ...zone, h: headH }, section.heading, "title", design),
    paintZone({ ...zone, r: zone.r + headH, h: Math.max(1, zone.h - headH) }, section.body, "text", design),
  ].join("");
}

function sectionsSvg(zone: Zone, copy: Hierarchy, design: Design): string {
  const parts = copy.sections.slice(0, 4);
  if (!parts.length) return "";
  const treatment = usableTreatment(design.treatment, zone, parts.length);
  if (treatment === "prose" || treatment === "captions") {
    const text = parts.map((section) => `${section.heading}. ${section.body}`).join(treatment === "captions" ? " " : "\n");
    return paintZone(zone, text, treatment === "captions" ? "note" : "text", design);
  }
  if (treatment === "columns" || treatment === "blocks") {
    return splitAcross(zone, parts.length)
      .map((piece, index) =>
        sectionSvg({ ...piece, tone: treatment === "blocks" && index % 2 === 1 ? "accent" : zone.tone }, parts[index], design),
      )
      .join("");
  }
  if (treatment === "lead") {
    const [first, ...rest] = parts;
    const leadH = Math.max(1, zone.h - (rest.length > 0 ? 1 : 0));
    const lead = sectionSvg({ ...zone, h: leadH }, first, design);
    const tail =
      rest.length > 0
        ? splitAcross({ ...zone, r: zone.r + leadH, h: 1 }, rest.length)
            .map((piece, index) => sectionSvg(piece, rest[index], design, true))
            .join("")
        : "";
    return lead + tail;
  }
  if (treatment === "marginal") {
    const labelW = zone.w > 2 ? 1 : 0;
    return splitDown({ ...zone, c: zone.c + labelW, w: Math.max(1, zone.w - labelW) }, parts.length)
      .map((piece, index) => {
        const label = labelW > 0 ? paintZone({ c: zone.c, r: piece.r, w: 1, h: 1, tone: zone.tone }, parts[index].n, "note", design) : "";
        return label + sectionSvg(piece, parts[index], design);
      })
      .join("");
  }
  return splitDown(zone, parts.length)
    .map((piece, index) => sectionSvg({ ...piece, tone: zone.tone }, parts[index], design))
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
  if (zones.kicker) put(zones.kicker, paintZone(zones.kicker, copy.kicker, "note", design));
  if (zones.vertical) put(zones.vertical, paintZone(zones.vertical, copy.headline, "display", design, "solid", true));
  if (zones.headline) put(zones.headline, paintZone(zones.headline, copy.headline, "display", design, design.typePlay));
  if (zones.deck) put(zones.deck, paintZone(zones.deck, copy.deck, "text", design));
  if (zones.sections) blocks.push(sectionsSvg(zones.sections, copy, design));
  if (zones.pull) put(zones.pull, paintZone(zones.pull, copy.pull, "title", design));
  if (zones.footer) {
    const count = copy.mode === "empty" ? "Specimen" : `${copy.words} ${copy.unit}`;
    const line = [design.job, design.layoutName, design.division, count].filter(Boolean).join("  ·  ");
    put(zones.footer, paintZone(zones.footer, line, "note", design));
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${geom.width}" height="${geom.height}" viewBox="0 0 ${geom.width} ${geom.height}">
  <defs><clipPath id="sheet"><rect width="${geom.width}" height="${geom.height}" /></clipPath></defs>
  <g clip-path="url(#sheet)">
  <rect width="100%" height="100%" fill="${xml(palette.paper)}" />
  <g id="figures">${figures}</g>
  <g id="type">${blocks.join("")}</g>
  </g>
</svg>`;
}

/** Construction grid only, same sheet size as the poster, so it can be overlaid in a vector editor. */
export function gridSvg(design: Design): string {
  const geom = design.composition.geom;
  const { margins, columns, rows } = geom.spec;
  const color = "#E30613";
  const cells = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => {
      const x = geom.colX[column] ?? 0;
      const y = geom.rowY[row] ?? 0;
      return `<rect x="${num(x)}" y="${num(y)}" width="${num(geom.colW)}" height="${num(geom.rowH)}" />`;
    }).join(""),
  ).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${geom.width}" height="${geom.height}" viewBox="0 0 ${geom.width} ${geom.height}">
  <g id="grid" fill="none" stroke="${color}" stroke-width="1">
    <rect x="${num(margins.left)}" y="${num(margins.top)}" width="${num(geom.innerW)}" height="${num(geom.innerH)}" stroke-width="1.5" />
    ${cells}
  </g>
</svg>`;
}
