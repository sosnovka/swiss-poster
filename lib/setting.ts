import { num } from "./prints";

export type Box = { x: number; y: number; w: number; h: number };
export const xml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// Helvetica advances in ems. Explicit SVG lengths keep the same breaks on fallback fonts.
function advance(char: string, bold: boolean) {
  if (/\p{Mark}/u.test(char)) return 0;
  if (" ilI.,:;!|'".includes(char)) return 0.278;
  if ("fjrt()[]-/".includes(char)) return bold ? 0.38 : 0.31;
  if ("mw".includes(char)) return char === "m" ? 0.88 : 0.76;
  if ("MW@%".includes(char)) return 0.92;
  if (/[A-Z]/.test(char)) return bold ? 0.71 : 0.67;
  if (/[a-z0-9]/i.test(char)) return bold ? 0.576 : 0.522;
  return /[\u3000-\u9fff\uac00-\ud7af]|\p{Extended_Pictographic}/u.test(char)
    ? 1
    : 0.62;
}

type Options = {
  bold?: boolean;
  display?: boolean;
  stack?: boolean;
  spot?: string;
  bottom?: boolean;
  min?: number;
};
export function typeset(
  box: Box,
  text: string,
  max: number,
  color: string,
  options: Options = {},
) {
  const fit = fitText(box, text, max, color, options);
  return fit?.render(fit.size) ?? "";
}

// Keep line breaking and rendering together so peers can reflow at a shared size.
export function fitText(
  box: Box,
  text: string,
  max: number,
  color: string,
  options: Options = {},
): { size: number; render: (size: number) => string } | null {
  if (!text.trim() || box.w <= 0 || box.h <= 0) return null;
  const { bold = true, display, stack, spot, bottom } = options;
  const tracking = display ? (bold ? -0.045 : -0.04) : -0.018;
  const leading = display ? 1.01 : 1.16;
  const width = (s: string) =>
    Math.max(
      0.28,
      Array.from(s.normalize("NFD")).reduce(
        (w, c) => w + (advance(c, bold) ? advance(c, bold) + tracking : 0),
        -tracking,
      ),
    );
  const words = text
    .trim()
    .split(/\s+/)
    .map((word) => ({ word, w: width(word) }));
  const space = width(" ") + 2 * tracking;
  function wrap(size: number) {
    const lines: { text: string; w: number }[] = [];
    for (const { word, w } of words) {
      const last = lines.at(-1);
      if (last && !stack && (last.w + space + w) * size <= box.w) {
        last.text += " " + word;
        last.w += space + w;
      } else lines.push({ text: word, w });
    }
    return lines;
  }
  const height = (n: number) => 1.09 + (n - 1) * leading;
  let lo = 0,
    hi = Math.min(max, ...words.map(({ w }) => box.w / w));
  if (height(wrap(hi).length) * hi <= box.h) lo = hi;
  else
    for (let i = 0; i < 15; i++) {
      const mid = (lo + hi) / 2;
      if (height(wrap(mid).length) * mid <= box.h) lo = mid;
      else hi = mid;
    }
  if (stack && lo < max * 0.27 && words.length > 2)
    return fitText(box, text, max, color, { ...options, stack: false });
  if (lo < (options.min ?? 0)) return null;
  return {
    size: lo,
    render(size) {
      const lines = wrap(size);
      const y = box.y + (bottom ? box.h - height(lines.length) * size : 0);
      return lines
        .map((line, i) => {
          const fill = spot && i === lines.length - 1 ? spot : color;
          const content =
            spot && lines.length === 1 && line.text.includes(" ")
              ? xml(line.text.slice(0, line.text.lastIndexOf(" "))) +
                `<tspan fill="${spot}">${xml(line.text.slice(line.text.lastIndexOf(" ")))}</tspan>`
              : xml(line.text);
          return `<text x="${num(box.x)}" y="${num(y + size * (0.85 + i * leading))}" fill="${content.includes("<tspan") ? color : fill}" font-family="Helvetica,Arial,sans-serif" font-weight="${bold ? 700 : 400}" font-size="${num(size)}" letter-spacing="${num(tracking * size)}" textLength="${num(line.w * size)}" lengthAdjust="spacingAndGlyphs">${content}</text>`;
        })
        .join("");
    },
  };
}
