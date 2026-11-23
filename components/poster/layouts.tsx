"use client";

import type { ReactNode } from "react";
import type { Zone } from "@/lib/engine";
import type { Treatment } from "@/lib/engine";
import { SHEET_H, SHEET_W } from "@/lib/sheet";
import type { Section } from "@/lib/summarize";
import { Motif } from "./atoms";
import { DISPLAY, SANS, usePoster } from "./context";
import { FittedText, VerticalText } from "./fit";

type Box = { left: number; top: number; width: number; height: number };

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
    width = SHEET_W - left;
  }
  if (bleed.includes("top") && zone.r === 0) {
    height += top;
    top = 0;
  }
  if (bleed.includes("bottom") && zone.r + zone.h >= geom.spec.rows) {
    height = SHEET_H - top;
  }
  return { left, top, width, height };
}

function colorsFor(tone: Zone["tone"], palette: ReturnType<typeof usePoster>["design"]["palette"]) {
  if (tone === "accent") return { background: palette.accent, color: palette.onAccent };
  if (tone === "ink") return { background: palette.ink, color: palette.onInk };
  return { background: palette.paper, color: palette.ink };
}

function TextField({
  zone,
  children,
}: {
  zone: Zone | null;
  children: (box: { width: number; height: number; color: string }) => ReactNode;
}) {
  const { design } = usePoster();
  if (!zone) return null;
  const frame = frameOf(zone, design.composition.geom);
  const ink = colorsFor(zone.tone, design.palette);
  const pad = 6;
  const width = Math.max(0, frame.width - pad * 2);
  const height = Math.max(0, frame.height - pad * 2);
  if (width < 8 || height < 8) return null;
  return (
    <div
      style={{
        position: "absolute",
        ...frame,
        background: ink.background,
        color: ink.color,
        padding: pad,
        boxSizing: "border-box",
      }}
    >
      {children({ width, height, color: ink.color })}
    </div>
  );
}

export function PosterLayout() {
  const { design, copy } = usePoster();
  const { zones } = design.composition;
  const { palette, shape } = design;
  const shapeTone = zones.field ? palette.onAccent : palette.accent;
  return (
    <div className="absolute inset-0">
      {zones.field ? (
        <div style={{ position: "absolute", ...frameOf(zones.field, design.composition.geom), background: palette.accent }} />
      ) : null}
      {zones.shape ? (
        <div style={{ position: "absolute", ...frameOf(zones.shape, design.composition.geom), overflow: "hidden" }}>
          <Motif kind={shape} color={shapeTone} accent={palette.second} style={{ width: "100%", height: "100%" }} />
        </div>
      ) : null}
      <TextField zone={zones.kicker}>
        {({ width, height, color }) => (
          <FittedText text={copy.kicker} width={width} height={height} max={18} min={13} leading={1.3} weight={500} family={SANS} color={color} />
        )}
      </TextField>
      <TextField zone={zones.vertical}>
        {({ width, height, color }) => (
          <VerticalText text={copy.headline} width={width} height={height} family={DISPLAY} color={color} />
        )}
      </TextField>
      <TextField zone={zones.headline}>
        {({ width, height, color }) => (
          <FittedText text={copy.headline} width={width} height={height} max={92} min={22} leading={1.15} weight={600} family={DISPLAY} color={color} />
        )}
      </TextField>
      <TextField zone={zones.deck}>
        {({ width, height, color }) => (
          <FittedText text={copy.deck} width={width} height={height} max={20} min={13} leading={1.3} weight={400} family={SANS} color={color} />
        )}
      </TextField>
      <Sections zone={zones.sections} />
      <TextField zone={zones.pull}>
        {({ width, height, color }) => (
          <FittedText text={copy.pull} width={width} height={height} max={32} min={16} leading={1.2} weight={500} family={DISPLAY} color={color} />
        )}
      </TextField>
      <TextField zone={zones.footer}>
        {({ width, height, color }) => (
          <FittedText
            text={footerLine()}
            width={width}
            height={height}
            max={13}
            min={10}
            leading={1.3}
            weight={400}
            family={SANS}
            color={color}
          />
        )}
      </TextField>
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
    return (
      <TextField zone={zone}>
        {({ width, height, color }) => (
          <FittedText text={text} width={width} height={height} max={treatment === "captions" ? 14 : 18} min={12} leading={1.35} family={SANS} color={color} />
        )}
      </TextField>
    );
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
              <TextField zone={{ c: zone.c, r: piece.r, w: 1, h: 1, tone: zone.tone }}>
                {({ width, height, color }) => (
                  <FittedText text={parts[index].n} width={width} height={height} max={16} min={12} leading={1.2} weight={500} family={SANS} color={color} />
                )}
              </TextField>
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
  if (vertical) {
    return (
      <TextField zone={zone}>
        {({ width, height, color }) => (
          <VerticalText text={section.heading} width={width} height={height} family={SANS} color={color} weight={500} />
        )}
      </TextField>
    );
  }
  if (compact || !section.body || zone.h < 2) {
    return (
      <TextField zone={zone}>
        {({ width, height, color }) => (
          <FittedText text={section.heading} width={width} height={height} max={16} min={12} leading={1.25} weight={500} family={SANS} color={color} />
        )}
      </TextField>
    );
  }
  const headH = Math.max(1, Math.round(zone.h * 0.4));
  return (
    <>
      <TextField zone={{ ...zone, h: headH }}>
        {({ width, height, color }) => (
          <FittedText text={section.heading} width={width} height={height} max={22} min={13} leading={1.2} weight={600} family={SANS} color={color} />
        )}
      </TextField>
      <TextField zone={{ ...zone, r: zone.r + headH, h: Math.max(1, zone.h - headH) }}>
        {({ width, height, color }) => (
          <FittedText text={section.body} width={width} height={height} max={16} min={12} leading={1.35} family={SANS} color={color} />
        )}
      </TextField>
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
