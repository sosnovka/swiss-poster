"use client";

import type { CSSProperties } from "react";
import { CELL_PAD, alignText, capLift, lineBox, stemInset, visibleLines } from "@/lib/cells";
import { paintBox } from "@/lib/marks";
import type { TypePlay } from "@/lib/design";
import type { Zone } from "@/lib/engine";
import { chooseTypeSize, TYPE_ROLES, type TypeRole } from "@/lib/type";
import { usePoster } from "./context";

/**
 * Size the type so an exact number of line boxes fits in the field.
 * The clip, when there is one, falls between lines rather than through a letter.
 * Sizes come only from the role's steps.
 */
export function FittedText({
  text,
  width,
  height,
  role,
  leading = 1.25,
  weight = 400,
  family,
  color,
}: {
  text: string;
  width: number;
  height: number;
  role: TypeRole;
  leading?: number;
  weight?: number;
  family: string;
  color?: string;
}) {
  if (!text || width < 8 || height < 8) return null;
  const font = chooseTypeSize(role, width, height, text, leading);
  const line = Math.max(1, Math.floor(font * leading));
  const fit = Math.max(1, Math.floor(height / line));
  const style: CSSProperties = {
    fontFamily: family,
    fontWeight: weight,
    fontSize: font,
    lineHeight: `${line}px`,
    height: fit * line,
    overflow: "hidden",
    color,
    margin: 0,
    textWrap: "pretty",
  };
  return <div style={style}>{text}</div>;
}

function toneColors(tone: Zone["tone"], palette: ReturnType<typeof usePoster>["design"]["palette"]) {
  if (tone === "accent") return { background: palette.accent, color: palette.onAccent };
  if (tone === "ink") return { background: palette.ink, color: palette.onInk };
  return { background: "transparent", color: palette.ink };
}

/** Lines run across the zone. Each line sits on one row, flush to the outer columns. */
export function CellText({
  zone,
  text,
  role,
  play = "solid",
  family,
  down = false,
  spot,
  crop = false,
  clipRow,
}: {
  zone: Zone | null;
  text: string;
  role: TypeRole;
  play?: TypePlay;
  family: string;
  down?: boolean;
  spot?: string;
  crop?: boolean;
  /** Paragraph paint stops at the top of this row so it does not cover the text there. */
  clipRow?: number;
}) {
  const { design } = usePoster();
  if (!zone || !text) return null;
  const geom = design.composition.geom;
  const ink = toneColors(zone.tone, design.palette);
  const paintGround = zone.tone === "accent" || zone.tone === "ink";
  const left = geom.colX[zone.c] ?? 0;
  const top = geom.rowY[zone.r] ?? 0;
  const width = geom.spanW(zone.c, zone.w);
  const height = geom.spanH(zone.r, zone.h);
  if (down) {
    const inner = Math.max(8, geom.colW - CELL_PAD * 2);
    const steps = [TYPE_ROLES.display[0], TYPE_ROLES.title[0], TYPE_ROLES.text[0], TYPE_ROLES.note[0]];
    const font = steps.find((size) => size <= inner) ?? TYPE_ROLES.note[0];
    const frame = paintBox(zone, geom);
    return (
      <>
        {paintGround ? (
          <div style={{ position: "absolute", left: frame.left, top: frame.top, width: frame.width, height: frame.height, background: ink.background }} />
        ) : null}
        <div
          style={{
            position: "absolute",
            left,
            top,
            width,
            height,
            padding: 0,
            boxSizing: "border-box",
            overflow: "hidden",
            color: ink.color,
            fontFamily: family,
            fontWeight: 600,
            fontSize: font,
            lineHeight: 1.15,
            writingMode: "vertical-rl",
          }}
        >
          {text}
        </div>
      </>
    );
  }
  const lines = alignText(zone, geom, text, role, play, crop);
  if (!lines.length) return null;
  const clipY = clipRow != null ? geom.rowY[clipRow] : undefined;
  const tight = family.includes("--font-display") || family.includes("--font-tight");
  const bearing = stemInset(tight);
  return (
    <>
      {lines.map((line, index) => {
        const limit = line.crop ? undefined : (clipY ?? line.top + line.height);
        const shown = visibleLines(line, limit);
        if (!shown.length) return null;
        const linePx = line.flow ? lineBox(line.font, line.leading) : line.font * line.leading;
        const painted = shown.length * linePx;
        const bleed = line.crop && clipY == null;
        return (
          <div
            key={`${line.top}-${index}`}
            style={{
              position: "absolute",
              left: line.left,
              top: line.top,
              width: line.crop ? Math.max(line.width, geom.width - line.left) : line.width,
              height: bleed ? "auto" : painted,
              padding: 0,
              boxSizing: "border-box",
              overflow: bleed ? "visible" : "hidden",
              background: paintGround ? ink.background : line.flow ? design.palette.paper : "transparent",
              color: ink.color,
              fontFamily: family,
              fontWeight: line.weight,
              fontSize: line.font,
              lineHeight: line.flow ? `${linePx}px` : line.leading,
              whiteSpace: "normal",
            }}
          >
            <div
              style={{
                marginTop: -capLift(line.font, linePx),
                marginLeft: -bearing * line.font,
              }}
            >
              {/^\d{2}$/.test(text.trim()) ? (
                <div
                  aria-hidden
                  style={{
                    position: "absolute",
                    left: line.font * 1.6,
                    top: line.font * 0.28,
                    width: Math.max(18, Math.min(line.width * 0.42, line.font * 1.7)),
                    height: Math.max(5, line.font * 0.22),
                    background: design.palette.ink,
                  }}
                />
              ) : null}
              {shown
                ? shown.map((content, lineIndex) => (
                    <div key={lineIndex} style={{ height: linePx, lineHeight: `${linePx}px`, whiteSpace: "pre" }}>
                      {content}
                    </div>
                  ))
                : line.text.split(/(\s+)/).map((word, wordIndex) =>
                    spot && word === spot ? (
                      <span key={`${word}-${wordIndex}`} style={{ color: design.palette.accent }}>
                        {word}
                      </span>
                    ) : (
                      <span key={`${word}-${wordIndex}`}>{word}</span>
                    ),
                  )}
            </div>
          </div>
        );
      })}
    </>
  );
}

export function VerticalText({
  text,
  width,
  height,
  family,
  color,
  weight = 600,
}: {
  text: string;
  width: number;
  height: number;
  family: string;
  color?: string;
  weight?: number;
}) {
  if (!text || width < 8 || height < 8) return null;
  const steps = [...TYPE_ROLES.display, ...TYPE_ROLES.title].sort((left, right) => right - left);
  let font = steps.find((step) => step <= width / 1.4) ?? TYPE_ROLES.text[0];
  while (font > TYPE_ROLES.text[0] && Array.from(text).length * font * 1.2 > height) {
    const smaller = steps.find((step) => step < font);
    if (!smaller) break;
    font = smaller;
  }
  if (Array.from(text).length * font * 1.2 > height) {
    return (
      <FittedText
        text={text}
        width={width}
        height={height}
        role="text"
        leading={1.2}
        weight={weight}
        family={family}
        color={color}
      />
    );
  }
  return (
    <div
      style={{
        writingMode: "vertical-rl",
        textOrientation: "mixed",
        fontFamily: family,
        fontWeight: weight,
        fontSize: font,
        lineHeight: 1.2,
        height,
        width,
        overflow: "hidden",
        color,
        margin: 0,
      }}
    >
      {text}
    </div>
  );
}
