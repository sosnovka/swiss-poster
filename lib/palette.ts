import { contrast, isDark } from "./color";
import { mulberry32 } from "./prng";

export type Palette = {
  name: string;
  paper: string;
  ink: string;
  accent: string;
  second: string;
  third: string;
  mute: string;
  onAccent: string;
  onInk: string;
  swatches: string[];
};

type Hsl = { h: number; s: number; l: number };

const HARMONIES = ["analogous", "complement", "triad", "split", "mono"] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hueName(hue: number): string {
  const names = ["red", "orange", "yellow", "lime", "green", "teal", "cyan", "blue", "violet", "magenta"];
  return names[Math.round(hue / 36) % names.length] ?? "ink";
}

export function hslToHex({ h, s, l }: Hsl): string {
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const a = sat * Math.min(light, 1 - light);
    const value = light - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * value)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

function huesFor(hue: number, harmony: (typeof HARMONIES)[number]): number[] {
  const turn = (delta: number) => (hue + delta + 360) % 360;
  if (harmony === "analogous") return [hue, turn(28), turn(-28)];
  if (harmony === "complement") return [hue, turn(180), turn(28)];
  if (harmony === "triad") return [hue, turn(120), turn(240)];
  if (harmony === "split") return [hue, turn(150), turn(210)];
  return [hue, hue, hue];
}

function readableAccent(hue: number, saturation: number, paper: string): { hex: string; on: string } {
  let best = { hex: hslToHex({ h: hue, s: saturation, l: 46 }), on: "#F6F3EA", score: 0 };
  for (let light = 32; light <= 68; light += 2) {
    const hex = hslToHex({ h: hue, s: saturation, l: light });
    const darkOn = contrast("#141414", hex);
    const lightOn = contrast("#F6F3EA", hex);
    const on = darkOn >= lightOn ? "#141414" : "#F6F3EA";
    const score = Math.max(darkOn, lightOn) + contrast(hex, paper) * 0.35;
    if (Math.max(darkOn, lightOn) >= 4.5 && contrast(hex, paper) >= 2.2 && score > best.score) {
      best = { hex, on, score };
    }
  }
  if (best.score === 0) {
    const fallback = isDark(paper) ? "#FFD000" : "#C8102E";
    const on = contrast("#141414", fallback) >= contrast("#F6F3EA", fallback) ? "#141414" : "#F6F3EA";
    return { hex: fallback, on };
  }
  return { hex: best.hex, on: best.on };
}

function hexToHsl(hex: string): Hsl {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const [red, green, blue] = channels;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const light = (max + min) / 2;
  const delta = max - min;
  let hue = 0;
  let sat = 0;
  if (delta !== 0) {
    sat = delta / (1 - Math.abs(2 * light - 1));
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return { h: hue, s: sat * 100, l: light * 100 };
}

function retint(hex: string, light: number): { hex: string; on: string } | null {
  const hsl = hexToHsl(hex);
  const next = hslToHex({ h: hsl.h, s: Math.max(hsl.s, 58), l: light });
  const darkOn = contrast("#141414", next);
  const lightOn = contrast("#F6F3EA", next);
  if (Math.max(darkOn, lightOn) < 4.5) return null;
  return { hex: next, on: darkOn >= lightOn ? "#141414" : "#F6F3EA" };
}

/** Keep the three chromatic swatches from collapsing into one ink. */
function spread(tones: Array<{ hex: string; on: string }>, paper: string): Array<{ hex: string; on: string }> {
  const next = tones.map((tone) => ({ ...tone }));
  for (let index = 1; index < next.length; index += 1) {
    if (contrast(next[index].hex, next[0].hex) >= 1.4 && contrast(next[index].hex, paper) >= 2.2) continue;
    const current = hexToHsl(next[index].hex);
    const direction = index % 2 === 0 ? 1 : -1;
    for (let step = 1; step <= 8; step += 1) {
      const candidate = retint(next[index].hex, clamp(current.l + direction * step * 6, 26, 76));
      if (!candidate || contrast(candidate.hex, paper) < 2.2) continue;
      next[index] = candidate;
      if (contrast(candidate.hex, next[0].hex) >= 1.4) break;
    }
  }
  return next;
}

function mix(hex: string, toward: string, amount: number): string {
  const parse = (value: string) => [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16));
  const [a, b] = [parse(hex), parse(toward)];
  const channel = a.map((part, index) => Math.round(part + (b[index] - part) * amount));
  return `#${channel.map((part) => part.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** Five-color harmony in the manner of a palette generator: paper, three hues, ink. */
export function generatePalette(seed: number): Palette {
  const rand = mulberry32(seed);
  const hue = rand() * 360;
  const harmony = HARMONIES[Math.floor(rand() * HARMONIES.length)] ?? "triad";
  const darkPaper = rand() > 0.58;
  const paper = hslToHex({
    h: hue,
    s: darkPaper ? 10 + rand() * 12 : 6 + rand() * 12,
    l: darkPaper ? 9 + rand() * 6 : 93 + rand() * 4,
  });
  let inkLight = darkPaper ? 92 : 12;
  let ink = hslToHex({ h: hue, s: 8, l: inkLight });
  while (contrast(ink, paper) < 7) {
    inkLight += darkPaper ? 1 : -1;
    if (inkLight > 98 || inkLight < 3) break;
    ink = hslToHex({ h: hue, s: 8, l: inkLight });
  }
  const saturation = harmony === "mono" ? 62 + rand() * 18 : 74 + rand() * 18;
  const monoLights = darkPaper ? [46, 64, 78] : [32, 48, 64];
  const tuned = spread(
    huesFor(hue, harmony).map((item, index) => {
      if (harmony === "mono") {
        const stepped = retint(hslToHex({ h: item, s: saturation, l: 50 }), monoLights[index] ?? 48);
        if (stepped && contrast(stepped.hex, paper) >= 2.2) return stepped;
      }
      return readableAccent(item, saturation, paper);
    }),
    paper,
  );
  const accentPair = tuned[0] ?? readableAccent(hue, saturation, paper);
  const second = tuned[1]?.hex ?? accentPair.hex;
  const third = tuned[2]?.hex ?? accentPair.hex;
  let mute = mix(ink, paper, 0.35);
  if (contrast(mute, paper) < 4.5) mute = ink;
  return {
    name: `${harmony.charAt(0).toUpperCase()}${harmony.slice(1)} ${hueName(hue)}`,
    paper,
    ink,
    accent: accentPair.hex,
    second,
    third,
    mute,
    onAccent: accentPair.on,
    onInk: paper,
    swatches: [paper, accentPair.hex, second, third, ink],
  };
}

export function paletteIsUsable(palette: Palette): boolean {
  return (
    contrast(palette.ink, palette.paper) >= 4.5 &&
    contrast(palette.mute, palette.paper) >= 4.5 &&
    contrast(palette.onAccent, palette.accent) >= 4.5 &&
    contrast(palette.onInk, palette.ink) >= 4.5 &&
    isDark(palette.paper) !== isDark(palette.ink)
  );
}
