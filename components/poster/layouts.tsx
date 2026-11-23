"use client";

import type { Zone } from "@/lib/engine";
import type { Treatment } from "@/lib/engine";
import type { Section } from "@/lib/summarize";
import { Motif } from "./atoms";
import { DISPLAY, SANS, usePoster } from "./context";
import { CellText } from "./fit";

type Box = { left: number; top: number; width: number; height: number };

function cropOrigin(corner?: "tl" | "tr" | "bl" | "br"): string {
  if (corner === "br") return "100% 100%";
  if (corner === "tr") return "100% 0%";
  if (corner === "tl") return "0% 0%";
  return "0% 100%";
}

function frameOf(zone: Zone, geom: ReturnType<typeof usePoster>["design"]["composition"]["geom"]): Box {
  let left = geom.colX[zone.c] ?? 0;
  let top = geom.rowY[zone.r] ?? 0;
  let width = geom.spanW(zone.c, zone.w);
  let height = geom.spanH(zone.r, zone.h);
  const bleed = zone.bleed ?? [];
  if (bleed.includes("left") && zone.c === 0) {
    width += left;
    left = 0;
  }
  if (bleed.includes("right") && zone.c + zone.w >= geom.spec.columns) {
    width = geom.width - left;
  }
  if (bleed.includes("top") && zone.r === 0) {
    height += top;
    top = 0;
  }
  if (bleed.includes("bottom") && zone.r + zone.h >= geom.spec.rows) {
    height = geom.height - top;
  }
  return { left, top, width, height };
}

export function PosterLayout() {
  const { design, copy } = usePoster();
  const { zones } = design.composition;
  const corners = ["bl", "tr", "tl", "br"] as const;
  return (
    <div className="absolute inset-0">
      {design.graphics.map((graphic, index) => {
        const frame = frameOf(graphic, design.composition.geom);
        if (graphic.kind === "square" || graphic.kind === "bar") {
          return (
            <div
              key={`${graphic.role}-${index}`}
              style={{ position: "absolute", ...frame, background: design.palette[graphic.fill] }}
            />
          );
        }
        return (
          <div key={`${graphic.role}-${graphic.kind}-${index}`} style={{ position: "absolute", ...frame, overflow: "hidden" }}>
            <div
              style={{
                width: "100%",
                height: "100%",
                transform: graphic.crop && graphic.crop > 1 ? `scale(${graphic.crop})` : undefined,
                transformOrigin: cropOrigin(graphic.corner),
              }}
            >
              <Motif
                kind={graphic.kind}
                color={design.palette[graphic.fill]}
                accent={design.palette.second}
                corner={graphic.corner ?? corners[index % corners.length]}
                style={{ width: "100%", height: "100%" }}
              />
            </div>
          </div>
        );
      })}
      <CellText zone={zones.kicker} text={copy.kicker} role="note" family={SANS} />
      <CellText zone={zones.vertical} text={copy.headline} role="display" family={DISPLAY} down crop={design.contrast === "type"} />
      <CellText zone={zones.headline} text={copy.headline} role="display" play={design.typePlay} family={DISPLAY} crop={design.contrast === "type"} />
      <CellText zone={zones.deck} text={copy.deck} role="text" family={SANS} />
      <Sections zone={zones.sections} />
      <CellText zone={zones.pull} text={copy.pull} role="title" family={DISPLAY} />
      <CellText zone={zones.footer} text={footerLine()} role="note" family={SANS} />
    </div>
  );

  function footerLine() {
    const count = copy.mode === "empty" ? "Specimen" : `${copy.words} ${copy.unit}`;
    return [design.job, design.layoutName, design.division, count].filter(Boolean).join("  ·  ");
  }
}

function Sections({ zone }: { zone: Zone | null }) {
  const { copy, design } = usePoster();
  if (!zone || !copy.sections.length) return null;
  const treatment = usableTreatment(design.treatment, zone, copy.sections.length);
  const parts = copy.sections.slice(0, 4);
  if (treatment === "prose" || treatment === "captions") {
    const text =
      treatment === "captions"
        ? parts.map((section) => `${section.heading}. ${section.body}`).join(" ")
        : parts.map((section) => `${section.heading}. ${section.body}`).join("\n");
    return <CellText zone={zone} text={text} role={treatment === "captions" ? "note" : "text"} family={SANS} />;
  }
  if (treatment === "columns" || treatment === "blocks" || treatment === "vertical") {
    return (
      <>
        {splitAcross(zone, parts.length).map((piece, index) => (
          <SectionPiece
            key={parts[index].n}
            zone={{ ...piece, tone: treatment === "blocks" && index % 2 === 1 ? "accent" : zone.tone }}
            section={parts[index]}
            vertical={treatment === "vertical"}
          />
        ))}
      </>
    );
  }
  if (treatment === "lead") {
    const [first, ...rest] = parts;
    const leadH = Math.max(1, zone.h - (rest.length > 0 ? 1 : 0));
    return (
      <>
        <SectionPiece zone={{ ...zone, h: leadH }} section={first} />
        {rest.length > 0
          ? splitAcross({ ...zone, r: zone.r + leadH, h: 1 }, rest.length).map((piece, index) => (
              <SectionPiece key={rest[index].n} zone={piece} section={rest[index]} compact />
            ))
          : null}
      </>
    );
  }
  if (treatment === "marginal") {
    const labelW = zone.w > 2 ? 1 : 0;
    return (
      <>
        {splitDown({ ...zone, c: zone.c + labelW, w: Math.max(1, zone.w - labelW) }, parts.length).map((piece, index) => (
          <span key={parts[index].n}>
            {labelW > 0 ? (
              <CellText zone={{ c: zone.c, r: piece.r, w: 1, h: 1, tone: zone.tone }} text={parts[index].n} role="note" family={SANS} />
            ) : null}
            <SectionPiece zone={piece} section={parts[index]} />
          </span>
        ))}
      </>
    );
  }
  return (
    <>
      {splitDown(zone, parts.length).map((piece, index) => (
        <SectionPiece key={parts[index].n} zone={{ ...piece, tone: zone.tone }} section={parts[index]} />
      ))}
    </>
  );
}

function SectionPiece({
  zone,
  section,
  vertical = false,
  compact = false,
}: {
  zone: Zone;
  section: Section;
  vertical?: boolean;
  compact?: boolean;
}) {
  if (vertical) return <CellText zone={zone} text={section.heading} role="title" family={SANS} down />;
  if (compact || !section.body || zone.h < 2) {
    return <CellText zone={zone} text={section.heading} role="title" family={SANS} />;
  }
  const headH = Math.max(1, Math.round(zone.h * 0.4));
  return (
    <>
      <CellText zone={{ ...zone, h: headH }} text={section.heading} role="title" family={SANS} />
      <CellText zone={{ ...zone, r: zone.r + headH, h: Math.max(1, zone.h - headH) }} text={section.body} role="text" family={SANS} />
    </>
  );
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
