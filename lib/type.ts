import type { TitleCase } from "./design";

export type Span = "full" | "half" | "narrow";

export function titleSize(text: string, span: Span): number {
  const length = Array.from(text).length;
  const base =
    length <= 14 ? 92 : length <= 24 ? 72 : length <= 36 ? 56 : length <= 52 ? 44 : length <= 72 ? 34 : 28;
  const factor = span === "full" ? 1 : span === "half" ? 0.78 : 0.64;
  return Math.max(22, Math.round(base * factor));
}

export function showKicker(text: string): string {
  return text.toLocaleUpperCase();
}

export function showHeadline(text: string, titleCase: TitleCase): string {
  if (titleCase === "upper" && Array.from(text).length <= 64) {
    return text.toLocaleUpperCase();
  }
  return text;
}

export function showHeading(text: string): string {
  if (Array.from(text).length <= 48) return text.toLocaleUpperCase();
  return text;
}
