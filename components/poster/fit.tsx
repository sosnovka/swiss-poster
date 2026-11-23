"use client";

import type { CSSProperties } from "react";

/**
 * Size the type so an exact number of line boxes fits in the field.
 * The clip, when there is one, falls between lines rather than through a letter.
 */
export function FittedText({
  text,
  width,
  height,
  max,
  min,
  leading = 1.25,
  weight = 400,
  family,
  color,
}: {
  text: string;
  width: number;
  height: number;
  max: number;
  min: number;
  leading?: number;
  weight?: number;
  family: string;
  color?: string;
}) {
  if (!text || width < 8 || height < 8) return null;
  let font = max;
  while (font > min) {
    const line = Math.max(1, Math.floor(font * leading));
    const perLine = Math.max(1, Math.floor(width / (font * 0.62)));
    const needed = Math.ceil(Array.from(text).length / perLine);
    const fit = Math.max(1, Math.floor(height / line));
    if (needed <= fit) break;
    font -= 1;
  }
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
  let font = Math.min(64, Math.floor(width / 1.4));
  const min = 14;
  while (font > min && Array.from(text).length * font * 1.2 > height) font -= 1;
  if (Array.from(text).length * font * 1.2 > height) {
    return (
      <FittedText
        text={text}
        width={width}
        height={height}
        max={28}
        min={13}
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
