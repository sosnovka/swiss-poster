import type { Design } from "./design";
import { contrast } from "./color";
import { num, plate } from "./prints";
import { fitText, typeset, type Box } from "./setting";
import type { Hierarchy } from "./summarize";

function rectangle({ x, y, w, h }: Box, fill: string) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
}

export function posterSvg(design: Design, copy: Hierarchy): string {
  const {
    edition: e,
    palette: p,
    composition: { geom: g },
  } = design;
  const { columns: c, rows: r } = g.spec;
  const { width: W, height: H } = g;
  const cell = (x: number, y: number, w: number, h: number): Box => ({
    x: g.colX[x],
    y: g.rowY[y],
    w: g.spanW(x, w),
    h: g.spanH(y, h),
  });
  const full = (y: number, h: number) => cell(0, y, c, h);
  const left = Math.max(1, Math.round(c * 0.38));
  const dense =
    copy.deck.length > 55 || copy.sections.some((s) => s.body.length > 50);
  const tail = Math.min(
    e.layout === "Interval" ? Math.floor(r / 2) - 2 : Math.floor(r / 2),
    Math.max(1, Math.round(r * (dense ? 0.24 : 0.15)), g.rowH < 46 ? 2 : 1),
  );
  const lead = Math.max(2, Math.round(r * 0.25));
  const split = Math.round(r * 0.5);
  const hasNotes = !!(copy.deck || copy.sections.length || copy.pull);
  const foot = hasNotes ? tail : 0;
  let title: Box, art: Box, notes: Box | undefined;
  let rotated = false,
    reverse = false,
    bottom = false;
  switch (e.layout) {
    case "Bleed":
      title = full(0, lead);
      notes = full(lead, tail);
      art = { x: 0, y: g.rowY[lead + foot], w: W, h: H - g.rowY[lead + foot] };
      break;
    case "Echo":
      title = full(0, lead);
      notes = full(r - tail, tail);
      art = full(lead, r - lead - foot);
      break;
    case "Masthead":
      title = full(0, lead);
      art = full(lead, r - lead - foot);
      notes = full(r - tail, tail);
      break;
    case "Spine":
      title = cell(0, 0, left, r - foot);
      rotated = true;
      art = cell(left, 0, c - left, r - foot);
      notes = full(r - tail, tail);
      break;
    case "Column":
      title = cell(0, 0, left, split);
      notes = cell(0, split, left, r - split);
      art = cell(left, 0, c - left, r);
      break;
    case "Interval":
      title = full(split - 1, 2);
      art = full(0, split - 1);
      notes = full(r - tail, tail);
      break;
    case "Footnote":
      title = cell(0, split, c - left, r - split);
      notes = cell(c - left, split, left, r - split);
      art = full(0, split);
      bottom = true;
      break;
    case "Diptych":
      title = cell(c - left, 0, left, r - foot);
      rotated = true;
      reverse = true;
      art = cell(0, 0, c - left, r - foot);
      notes = full(r - tail, tail);
      break;
    case "Banner":
      title = full(0, lead);
      art = full(lead, r - lead - foot);
      notes = full(r - tail, tail);
      reverse = true;
      break;
    case "Broadside":
      title = full(0, split);
      art = cell(0, split, c - left, r - split);
      notes = cell(c - left, split, left, r - split);
      break;
    case "Inset":
      title = full(r - lead, lead);
      notes = cell(0, 0, left, r - lead);
      art = cell(left, 0, c - left, r - lead);
      bottom = true;
      break;
    case "Counterpoint":
      title = full(0, lead);
      notes = cell(0, lead, left, r - lead);
      art = cell(left, lead, c - left, r - lead);
      break;
    case "Index":
      notes = full(0, tail);
      title = full(r - lead, lead);
      art = full(foot, r - lead - foot);
      bottom = true;
      break;
    default:
      title = full(r - lead - foot, lead);
      notes = full(r - tail, tail);
      art = full(0, r - lead - foot);
  }
  const window = (box: Box, angle = 0) => {
    const scale = (Math.max(box.w, box.h) * e.zoom) / 100;
    return `<svg x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" overflow="hidden"><g transform="translate(${(box.w - scale) / 2} ${(box.h - scale) / 2}) scale(${scale / 100}) rotate(${angle} 50 50)">${plate(e, p)}</g></svg>`;
  };
  let figures = window(art);
  if (e.layout === "Interval")
    figures += window(full(split + 1, r - split - 1 - foot), 180);
  // Echo crops a second impression only. The reading copy always fits.
  if (e.layout === "Echo") {
    const half = cell(0, lead, left, r - lead - foot);
    const rest = cell(left, lead, c - left, r - lead - foot);
    const echo = typeset(
      { x: -half.w * 0.22, y: -half.h * 0.16, w: half.h * 2, h: half.h * 1.4 },
      Array.from(copy.headline)[0] || "",
      H,
      p.accent,
      { display: true },
    );
    figures =
      window(rest) +
      `<svg x="${half.x}" y="${half.y}" width="${half.w}" height="${half.h}" overflow="hidden">${echo}</svg>`;
  }
  const head = rotated ? { x: 0, y: 0, w: title.h, h: title.w } : title;
  const headline =
    e.style === "Capitals" ? copy.headline.toUpperCase() : copy.headline;
  const display = typeset(head, headline, 350, reverse ? p.paper : p.ink, {
    display: true,
    bold: e.style !== "Light",
    stack: e.style === "Stacked",
    bottom,
    spot:
      e.style === "Two inks" &&
      contrast(p.accent, reverse ? p.ink : p.paper) >= 3
        ? p.accent
        : undefined,
  });
  const ground = reverse
    ? rectangle(
        rotated
          ? { ...title, y: 0, h: title.y + title.h }
          : { ...title, x: 0, w: W },
        p.ink,
      )
    : "";
  const type = rotated
    ? `<g transform="translate(${title.x} ${title.y + title.h}) rotate(-90)">${display}</g>`
    : display;
  const info = notes && hasNotes ? captions(notes, copy, design) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    ${rectangle({ x: 0, y: 0, w: W, h: H }, p.paper)}
    <g id="figures">${figures}</g><g id="type">${ground}${type}<g data-role="captions">${info}</g></g></svg>`;
}

function captions(box: Box, copy: Hierarchy, d: Design) {
  const { ink, accent, paper } = d.palette;
  const { columns: c, gutter: gap } = d.spec;
  const g = d.composition.geom;
  const entries = copy.sections.map((s) => ({
    heading: s.heading,
    body: s.body,
  }));
  if (copy.deck) entries.unshift({ heading: copy.deck, body: "" });
  if (copy.pull && entries.length < 3)
    entries.push({ heading: copy.pull, body: "" });
  const across = box.w === g.innerW || Math.abs(box.w - g.innerW) < 0.1;
  const dense = entries.some(
    (entry) => entry.body.length > 50 || entry.heading.length > 50,
  );
  const count = Math.min(
    entries.length,
    across
      ? Math.min(c, dense ? (box.h < 95 ? 2 : 3) : 4)
      : Math.max(1, Math.floor(box.h / (dense ? 116 : 72))),
  );
  if (!count) return "";
  // Subdivide the caption strip evenly, including on grids such as 8 ÷ 3.
  const step = ((across ? box.w : box.h) + gap) / count;
  const w = across ? step - gap : box.w;
  const h = across ? box.h : step - gap;
  const visible = entries.slice(0, count);
  const longLabel = visible.some(
    ({ body, heading }) => body && heading.length > 22,
  );
  const headH = Math.min(h * 0.43, longLabel ? 54 : 28);
  const maxHeading = across ? 21 : 24;
  const headingInk = !across && contrast(accent, paper) > 4.5 ? accent : ink;
  const cells = visible.map(({ heading, body }, i) => {
    const x = box.x + (across ? i * step : 0);
    const y = box.y + (across ? 0 : i * step);
    const label =
      copy.mode === "structured" ? "" : String(i + 1).padStart(2, "0") + "  ";
    return {
      rule: rectangle({ x, y, w, h: 2 }, ink),
      title: fitText(
        { x, y: y + 8, w, h: body ? headH : h - 9 },
        label + heading,
        maxHeading,
        headingInk,
      ),
      paragraph: fitText(
        { x, y: y + 9 + headH, w, h: h - 9 - headH },
        body,
        18,
        ink,
        { bold: false, min: 10 },
      ),
    };
  });
  const headingSize = Math.min(
    ...cells.map((cell) => cell.title?.size ?? maxHeading),
  );
  const bodySize = Math.min(
    Math.max(10, headingSize * 0.88),
    ...cells.map((cell) => cell.paragraph?.size ?? 18),
  );
  return cells
    .map(
      ({ rule, title, paragraph }) =>
        rule +
        (title?.render(headingSize) ?? "") +
        (paragraph?.render(bodySize) ?? ""),
    )
    .join("");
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
