import { mulberry32 } from "./prng";
import type { Palette } from "./palette";

export const FAMILIES = [
  "Phase",
  "Fold",
  "Halftone",
  "Orbit",
  "Modules",
  "Signal",
  "Interference",
  "Steps",
  "Aperture",
  "Current",
  "Weave",
  "Eclipse",
  "Vortex",
  "Offset",
  "Relief",
  "Frequency",
] as const;
export type Family = (typeof FAMILIES)[number];
export type Print = {
  family: Family;
  density: number;
  rotation: number;
  variant: number;
};

const tau = 2 * Math.PI;
const { sin, cos, sqrt } = Math;
export const num = (x: number) => +x.toFixed(2);
const point = (x: number, y: number) => num(x) + " " + num(y);
const repeat = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join("");
const circle = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${num(x)}" cy="${num(y)}" r="${num(r)}" fill="${fill}"/>`;
const path = (d: string, color: string, width = 0) =>
  `<path d="${d}" ${width ? `fill="none" stroke="${color}" stroke-width="${num(width)}"` : `fill="${color}"`}/>`;
const group = (transform: string, body: string) =>
  `<g transform="${transform}">${body}</g>`;

// A square printing plate in local coordinates. Only the outer art window trims ink.
export function plate(
  print: Print,
  palette: Pick<Palette, "paper" | "ink" | "accent" | "second">,
) {
  const { family, density: n, rotation, variant } = print;
  const random = mulberry32(variant + 831);
  const phase = random() * tau;
  const { paper: p, ink: k, accent: a, second: b } = palette;
  const colors = [a, k, b];
  const m = Math.max(2, Math.round(n / 3));
  const pitch = 100 / m;
  const grid = (fn: (x: number, y: number, i: number, j: number) => string) =>
    repeat(m * m, (t) =>
      fn((t % m) * pitch, Math.floor(t / m) * pitch, t % m, Math.floor(t / m)),
    );
  const polar = (r: number, t: number) =>
    point(50 + r * cos(t), 50 + r * sin(t));
  const turn = (angle: number, body: string) =>
    group(`rotate(${num(angle)} 50 50)`, body);
  function draw() {
    switch (family) {
      case "Phase": {
        // Broken annuli, grouped into opposing sectors like a score.
        const bands = Math.max(3, Math.round(n / 2));
        const dr = 49 / (bands + 0.5);
        return repeat(bands, (i) => {
          const r = (i + 1) * dr;
          const start = phase + Math.floor(i / 2) * 0.48;
          const split = start + tau * (0.28 + 0.23 * random());
          const arc = (t: number, end: number, c: string) =>
            path(
              `M${polar(r, t)}A${r} ${r} 0 ${end - t > Math.PI ? 1 : 0} 1 ${polar(r, end)}`,
              c,
              dr * 0.86,
            );
          return (
            arc(start, split, k) + arc(split + 0.065, start + tau - 0.065, a)
          );
        });
      }
      case "Fold":
        return repeat(n, (i) => {
          const x = (i * 100) / n,
            w = 94 / n,
            y = 50 + 30 * sin(phase + (i * 4) / n);
          return (
            path(`M${x} 0h${w}L${x + 22 + w} ${y}h-${w}Z`, a) +
            path(`M${x + 22} ${y}h${w}L${x + w} 100h-${w}Z`, k)
          );
        });
      case "Halftone": {
        const count = n * 2,
          step = 100 / count;
        return repeat(count ** 2, (i) => {
          const x = ((i % count) + 0.5) * step,
            y = (Math.floor(i / count) + 0.5) * step;
          const wave = sin(
            phase + Math.hypot(x - 30, y - 48) * 0.105 + 0.8 * sin(y * 0.09),
          );
          return circle(x, y, step * (0.31 + 0.23 * wave), x + y > 106 ? a : k);
        });
      }
      case "Orbit":
        return repeat(n, (i) =>
          turn(
            (i * 180) / n,
            `<ellipse cx="50" cy="50" rx="49" ry="${12 + 10 * sin(phase + (i * 3) / n)}" fill="none" stroke="${i < n * 0.65 ? k : a}" stroke-width="${18 / n}"/>`,
          ),
        );
      case "Modules":
        return grid((x, y, i, j) =>
          group(
            `translate(${x} ${y}) scale(${pitch / 100}) rotate(${Math.floor(random() * 4) * 90} 50 50)`,
            path("M0 0H100A100 100 0 0 1 0 100Z", colors[(i + j) % 3]) +
              (random() > 0.5 ? path("M0 0H50A50 50 0 0 1 0 50Z", p) : ""),
          ),
        );
      case "Signal":
        return repeat(n * 2, (i) => {
          const t = i / (n * 2),
            h = 5 + 43 * Math.abs(cos(phase + t * 6) * sin(t * 5));
          return path(
            `M${t * 100} ${50 - h}v${2 * h}`,
            t > 0.58 ? a : k,
            38 / n,
          );
        });
      case "Interference":
        return repeat(2, (j) =>
          repeat(
            n,
            (i) =>
              `<circle cx="${j ? 61 : 39}" cy="${50 + (j ? 1 : -1) * 8 * sin(phase)}" r="${((i + 1) * 48) / n}" stroke="${j ? k : a}" stroke-width="${22 / n}" fill="none"/>`,
          ),
        );
      case "Steps":
        return grid((x, y, i, j) => {
          const s = pitch * 0.5,
            h = s * (0.6 + 0.55 * sin(phase + (i + j) * 0.9));
          return group(
            `translate(${x + s} ${y + s - h})`,
            path(`M0 0l${-s} ${-s / 2}l${s} ${-s / 2}l${s} ${s / 2}Z`, a) +
              repeat(2, (t) =>
                path(
                  `M0 0l${t ? s : -s} ${-s / 2}v${s + h}l${t ? -s : s} ${s / 2}Z`,
                  t ? b : k,
                ),
              ),
          );
        });
      case "Aperture":
        return repeat(n * 2, (i) => {
          const t = (tau * i) / (2 * n),
            inner = 19 + 12 * sin(t * 3 + phase);
          return path(
            `M${polar(inner, t)}L${polar(50, t + 0.28)}L${polar(50, t + 0.28 + 2 / n)}Z`,
            i < n ? k : a,
          );
        });
      case "Current":
        return repeat(n * 2, (i) => {
          const y = (i * 42) / n + 8,
            bend = 44 * sin(phase + (i * 2) / n);
          return path(
            `M-10 ${y}C30 ${y + bend} 55 ${y - bend} 110 ${y}`,
            i < n ? a : k,
            26 / n,
          );
        });
      case "Weave":
        return grid((x, y, i, j) =>
          group(
            `translate(${x} ${y}) scale(${pitch / 100}) rotate(${random() > 0.5 ? 90 : 0} 50 50)`,
            path(
              "M0 50A50 50 0 0 0 50 0M50 100A50 50 0 0 1 100 50",
              (i + j) % 3 ? k : a,
              32,
            ),
          ),
        );
      case "Eclipse":
        return grid(
          (x, y, i, j) =>
            circle(x + pitch / 2, y + pitch / 2, pitch * 0.48, k) +
            circle(
              x + pitch * (0.5 + 0.22 * cos(phase + i)),
              y + pitch * (0.5 + 0.22 * sin(phase + j)),
              pitch * 0.36,
              (i + j) % 3 ? a : p,
            ),
        );
      case "Vortex":
        return repeat(n, (i) => {
          const r = 49 * (1 - i / n);
          return turn(
            i * (2 + random() * 2) + phase * 20,
            path(
              `M${50 - r} ${50 - r}h${2 * r}v${2 * r}h-${2 * r}Z`,
              i % 2 ? p : i > n / 2 ? a : k,
            ),
          );
        });
      case "Offset":
        return repeat(n, (i) =>
          circle(
            23 + (i * 54) / n,
            48 + 20 * sin(phase + (i * 4) / n),
            21,
            i % 2 ? a : k,
          ),
        );
      case "Relief":
        return repeat(n * 2, (i) => {
          const y = (i * 50) / n;
          const line = repeat(81, (j) => {
            const x = j * 1.25,
              r = sqrt((x - 50) ** 2 + (y - 60) ** 2);
            return (
              (j ? "L" : "M") +
              point(
                x,
                y -
                  27 *
                    Math.exp((-r * r) / 665) *
                    (1 + 0.3 * cos(r * 0.26 + phase)),
              )
            );
          });
          return (
            path(line + "L100 105H0Z", p) + path(line, y > 60 ? a : k, 24 / n)
          );
        });
      case "Frequency":
        return repeat(n, (i) =>
          turn(
            (i * 180) / n,
            path(
              `M6 ${40 + 9 * sin(phase)}h88v${32 / n}H6Z`,
              i > n * 0.6 ? a : k,
            ),
          ),
        );
    }
  }
  return turn(rotation, draw());
}
