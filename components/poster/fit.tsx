"use client";

import type { CSSProperties } from "react";
import { CELL_PAD, alignText } from "@/lib/cells";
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
}: {
  zone: Zone | null;
  text: string;
  role: TypeRole;
  play?: TypePlay;
  family: string;
  down?: boolean;
  spot?: string;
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
    const font = Math.min(TYPE_ROLES.display[0], Math.floor(inner / 1.15));
    return (
      <div
        style={{
          position: "absolute",
          left,
          top,
          width,
          height,
          padding: CELL_PAD,
          boxSizing: "border-box",
          overflow: "hidden",
          background: paintGround ? ink.background : "transparent",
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
    );
  }
  const lines = alignText(zone, geom, text, role, play);
  if (!lines.length) return null;
  return (
    <>
      {paintGround ? (
        <div
          style={{
            position: "absolute",
            left,
            top,
            width,
            height,
            background: ink.background,
          }}
        />
      ) : null}
      {lines.map((line, index) => (
        <div
          key={`${line.top}-${index}`}
          style={{
            position: "absolute",
            left: line.left - CELL_PAD,
            top: line.top - CELL_PAD,
            width: line.width + CELL_PAD * 2,
            height: geom.rowH,
            padding: CELL_PAD,
            boxSizing: "border-box",
            overflow: "hidden",
            color: ink.color,
            fontFamily: family,
            fontWeight: line.weight,
            fontSize: line.font,
            lineHeight: `${Math.max(1, Math.floor(line.font * 1.15))}px`,
          }}
        >
          {line.text.split(/(\s+)/).map((word, wordIndex) =>
            spot && word === spot ? (
              <span key={`${word}-${wordIndex}`} style={{ color: design.palette.accent }}>
                {word}
              </span>
            ) : (
              <span key={`${word}-${wordIndex}`}>{word}</span>
            ),
          )}
        </div>
      ))}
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
