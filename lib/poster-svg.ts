import { CELL_PAD, alignText, flowHeight, lineBox, stemInset, visibleLines } from "./cells";
import { TYPE_ROLES } from "./type";
import type { Design, Palette } from "./design";
import type { Zone } from "./engine";
import type { GridGeom } from "./grid";
import { curvedBox, paintBox, type Graphic } from "./marks";
import { composePlacements, settlePlacements, type Placement } from "./placements";
import type { Hierarchy } from "./summarize";

function paintPlacement(item: Placement, design: Design): string {
  const geom = design.composition.geom;
  const { zone } = item;
  const lines = item.down ? [] : alignText(zone, geom, item.text, item.role, item.play, item.crop);
  const ink = colorsFor(zone.tone, design.palette);
  const ground = zone.tone === "accent" || zone.tone === "ink";
  const grid = paintBox({ ...zone, bleed: undefined }, geom);
  const frame = paintBox(zone, geom);
  const background = ground ? rect(frame, ink.background) : "";
  if (item.down) {
    const inner = Math.max(8, geom.colW - CELL_PAD * 2);
    const font =
      [TYPE_ROLES.display[0], TYPE_ROLES.title[0], TYPE_ROLES.text[0], TYPE_ROLES.note[0]].find((size) => size <= inner) ??
      TYPE_ROLES.note[0];
    return `${background}<text font-family="${FONT}" font-size="${font}" font-weight="600" fill="${xml(ink.color)}" transform="translate(${num(grid.left + grid.width - CELL_PAD)} ${num(grid.top + CELL_PAD)}) rotate(90)">${xml(item.text)}</text>`;
  }
  const clipY = item.clipRow != null ? geom.rowY[item.clipRow] : undefined;
  return (
    background +
    lines
      .map((line, index) => {
        const linePx = line.flow ? lineBox(line.font, line.leading) : line.font * line.leading;
        const shown = visibleLines(line, line.flow || clipY != null ? clipY : undefined);
        const bleed = (line.crop || item.role === "display") && clipY == null;
        const visible = bleed || item.role === "title" ? shown : shown.slice(0, Math.max(1, Math.floor((line.height - CELL_PAD * 2) / linePx)));
        if (!visible.length) return "";
        const plate =
          line.flow && !ground
            ? rect(
                { left: line.left, top: line.top, width: line.width, height: flowHeight(line, clipY) },
                design.palette.paper,
              )
            : "";
        const bearing = stemInset(item.face === "display");
        const tspans = visible
          .map((content, lineIndex) => {
            const y = line.top + 0.735 * line.font + lineIndex * linePx;
            return `<tspan x="${num(line.left - bearing * line.font)}" y="${num(y)}">${xml(content)}</tspan>`;
          })
          .join("");
        const clipId = `type-${item.id}-${index}`.replace(/[^a-zA-Z0-9_-]/g, "");
        const clip = bleed
          ? ""
          : `<clipPath id="${clipId}"><rect x="${num(line.left)}" y="${num(line.top)}" width="${num(line.width)}" height="${num(Math.max(line.height, visible.length * linePx))}"/></clipPath>`;
        const clipped = bleed ? "" : ` clip-path="url(#${clipId})"`;
        return `${clip}${plate}<text${clipped} font-family="${FONT}" font-size="${line.font}" font-weight="${line.weight}" fill="${xml(ink.color)}">${tspans}</text>`;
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

function motif(graphic: Graphic, geom: GridGeom, palette: Palette): string {
  const fill = palette[graphic.fill];
  const second = palette.second;
  if (graphic.kind === "square" || graphic.kind === "bar") return rect(paintBox(graphic, geom), fill);
  const frame = curvedBox(graphic, geom);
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
  const scale = frame.width / 100;
  return `<g transform="translate(${num(frame.left)} ${num(frame.top)}) scale(${num(scale)})">${body}</g>`;
}

/** Real vectors: rectangles, circles, paths, and editable type. No embedded image. */
export function posterSvg(design: Design, copy: Hierarchy): string {
  const geom = design.composition.geom;
  const palette = design.palette;
  const figures = design.graphics.map((graphic) => motif(graphic, geom, palette)).join("");
  const blocks = settlePlacements(composePlacements(design, copy), geom).map((item) => paintPlacement(item, design));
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
