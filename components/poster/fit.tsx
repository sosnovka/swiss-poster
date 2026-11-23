"use client";

import type { CSSProperties } from "react";
import { chooseTypeSize, TYPE_ROLES, type TypeRole } from "@/lib/type";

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
