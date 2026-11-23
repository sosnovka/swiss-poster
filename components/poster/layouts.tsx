"use client";

import type { ReactNode } from "react";
import { contrast } from "@/lib/color";
import type { Palette } from "@/lib/design";
import type { Zone } from "@/lib/engine";
import type { Treatment } from "@/lib/engine";
import { SHEET_H, SHEET_W } from "@/lib/sheet";
import type { Section } from "@/lib/summarize";
import { chooseTypeSize, type TypeRole } from "@/lib/type";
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
  children: (box: { width: number; height: number; color: string; background: string }) => ReactNode;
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
      {children({ width, height, color: ink.color, background: ink.background })}
    </div>
  );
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
            <Motif
              kind={graphic.kind}
              color={design.palette[graphic.fill]}
              accent={design.palette.second}
              corner={graphic.corner ?? corners[index % corners.length]}
              style={{ width: "100%", height: "100%" }}
            />
          </div>
        );
      })}
      <TextField zone={zones.kicker}>
        {({ width, height, color }) => (
          <FittedText text={copy.kicker} width={width} height={height} role="note" leading={1.3} weight={500} family={SANS} color={color} />
        )}
      </TextField>
      <TextField zone={zones.vertical}>
        {({ width, height, color }) => (
          <VerticalText text={copy.headline} width={width} height={height} family={DISPLAY} color={color} />
        )}
      </TextField>
      <TextField zone={zones.headline}>
        {({ width, height, color, background }) => (
          <HeadlinePlay text={copy.headline} width={width} height={height} color={color} background={background} />
        )}
      </TextField>
      <TextField zone={zones.deck}>
        {({ width, height, color }) => (
          <FittedText text={copy.deck} width={width} height={height} role="text" leading={1.3} weight={400} family={SANS} color={color} />
        )}
      </TextField>
      <Sections zone={zones.sections} />
      <TextField zone={zones.pull}>
        {({ width, height, color }) => (
          <FittedText text={copy.pull} width={width} height={height} role="title" leading={1.2} weight={500} family={DISPLAY} color={color} />
        )}
      </TextField>
      <TextField zone={zones.footer}>
        {({ width, height, color }) => (
          <FittedText
            text={footerLine()}
            width={width}
            height={height}
            role="note"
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

function lineFits(role: TypeRole, width: number, height: number, text: string): boolean {
  if (!text || width < 8 || height < 8) return false;
  const font = chooseTypeSize(role, width, height, text, 1.15);
  const line = Math.floor(font * 1.15);
  if (line > height) return false;
  const perLine = Math.max(1, Math.floor(width / (font * 0.62)));
  const needed = Math.ceil(Array.from(text).length / perLine);
  return needed <= Math.floor(height / line);
}

function roleThatFits(width: number, height: number, text: string, preferred: TypeRole): TypeRole | null {
  const order: TypeRole[] = preferred === "display" ? ["display", "title", "text"] : ["title", "text", "note"];
  return order.find((role) => lineFits(role, width, height, text)) ?? null;
}

function spotInk(background: string, palette: Palette, base: string): string {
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

function spotAt(words: string[], seed: number): number {
  const candidates = words
    .map((word, index) => ({ index, letters: word.replace(/[^\p{L}\p{N}]/gu, "").length }))
    .filter((item) => item.index > 0 && item.letters >= 4)
    .sort((left, right) => right.letters - left.letters || left.index - right.index);
  if (!candidates.length) return Math.max(0, words.length - 1);
  const pool = candidates.slice(0, Math.max(1, Math.ceil(candidates.length / 2)));
  return pool[seed % pool.length]?.index ?? words.length - 1;
}

function HeadlinePlay({
  text,
  width,
  height,
  color,
  background,
}: {
  text: string;
  width: number;
  height: number;
  color: string;
  background: string;
}) {
  const { design } = usePoster();
  const words = text.split(/\s+/).filter(Boolean);
  const play = design.typePlay;

  if (play === "spot" && words.length > 1 && lineFits("display", width, height, text)) {
    const font = chooseTypeSize("display", width, height, text, 1.15);
    const line = Math.max(1, Math.floor(font * 1.15));
    const fit = Math.max(1, Math.floor(height / line));
    const spot = spotAt(words, design.seed);
    const spotColor = spotInk(background, design.palette, color);
    return (
      <p
        style={{
          fontFamily: DISPLAY,
          fontWeight: 600,
          fontSize: font,
          lineHeight: `${line}px`,
          height: fit * line,
          overflow: "hidden",
          color,
          margin: 0,
        }}
      >
        {words.map((word, index) => (
          <span key={`${word}-${index}`} style={{ color: index === spot ? spotColor : color }}>
            {word}
            {index < words.length - 1 ? " " : ""}
          </span>
        ))}
      </p>
    );
  }

  if (play === "scale" && words.length > 1) {
    const leadH = Math.max(1, Math.floor(height * 0.62));
    const restH = height - leadH;
    const lead = words[0] ?? "";
    const rest = words.slice(1).join(" ");
    const leadRole = roleThatFits(width, leadH, lead, "display");
    const restRole = roleThatFits(width, restH, rest, "title");
    if (leadRole && restRole) {
      return (
        <div>
          <div style={{ height: leadH, overflow: "hidden" }}>
            <FittedText text={lead} width={width} height={leadH} role={leadRole} leading={1.15} weight={600} family={DISPLAY} color={color} />
          </div>
          <div style={{ height: restH, overflow: "hidden" }}>
            <FittedText text={rest} width={width} height={restH} role={restRole} leading={1.2} weight={500} family={DISPLAY} color={color} />
          </div>
        </div>
      );
    }
  }

  if (play === "stack" && words.length > 1) {
    const lines = stackLines(words);
    const base = Math.floor(height / lines.length);
    const extra = height - base * lines.length;
    const slices = lines.map((word, index) => ({ word, height: base + (index < extra ? 1 : 0) }));
    const roles = slices.map((slice, index) => roleThatFits(width, slice.height, slice.word, index === 0 ? "display" : "title"));
    if (roles.every((role) => role !== null)) {
      return (
        <div>
          {slices.map((slice, index) => (
            <div key={`${slice.word}-${index}`} style={{ height: slice.height, overflow: "hidden" }}>
              <FittedText
                text={slice.word}
                width={width}
                height={slice.height}
                role={roles[index] as TypeRole}
                leading={1.15}
                weight={index === 0 ? 600 : 500}
                family={DISPLAY}
                color={color}
              />
            </div>
          ))}
        </div>
      );
    }
  }

  return <FittedText text={text} width={width} height={height} role="display" leading={1.15} weight={600} family={DISPLAY} color={color} />;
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
          <FittedText text={text} width={width} height={height} role={treatment === "captions" ? "note" : "text"} leading={1.35} family={SANS} color={color} />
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
                  <FittedText text={parts[index].n} width={width} height={height} role="note" leading={1.2} weight={500} family={SANS} color={color} />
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
          <FittedText text={section.heading} width={width} height={height} role="title" leading={1.25} weight={500} family={SANS} color={color} />
        )}
      </TextField>
    );
  }
  const headH = Math.max(1, Math.round(zone.h * 0.4));
  return (
    <>
      <TextField zone={{ ...zone, h: headH }}>
        {({ width, height, color }) => (
          <FittedText text={section.heading} width={width} height={height} role="title" leading={1.2} weight={600} family={SANS} color={color} />
        )}
      </TextField>
      <TextField zone={{ ...zone, r: zone.r + headH, h: Math.max(1, zone.h - headH) }}>
        {({ width, height, color }) => (
          <FittedText text={section.body} width={width} height={height} role="text" leading={1.35} family={SANS} color={color} />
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
