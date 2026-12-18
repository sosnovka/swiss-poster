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
  "Pennants",
  "Crosses",
  "Lenses",
  "Stairs",
  "Domino",
  "Arrows",
  "Portals",
  "Check",
  "Fans",
  "Rosettes",
  "Slalom",
  "Joinery",
  "Flags",
  "Bowls",
  "Compass",
  "Hatching",
  "Lissajous",
  "Helix",
  "Spiral",
  "Ripple",
  "Caustic",
  "Braid",
  "Warp",
  "Sphere",
  "Sunflower",
  "Tunnel",
  "Fountain",
  "Gyre",
  "Tremor",
  "Magnet",
  "Prism",
  "Loom",
  "Facets",
  "Rank",
  "Louvers",
  "Shards",
  "Cascade",
  "Monolith",
  "Sundial",
  "Brackets",
  "Quarry",
  "Stencil",
  "Piston",
  "Switchback",
  "Horizon",
  "Parallax",
  "Score",
  "Splice",
] as const;
export const PAGE_SIZE = 16;
export const GRAPHIC_PAGES = Array.from(
  { length: FAMILIES.length / PAGE_SIZE },
  (_, i) => FAMILIES.slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE),
);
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
  const tiles = (
    tile: (i: number, j: number) => string,
    angle: (i: number, j: number) => number = () => 0,
  ) =>
    grid((x, y, i, j) =>
      group(
        `translate(${num(x)} ${num(y)}) scale(${pitch / 100})`,
        turn(angle(i, j), tile(i, j)),
      ),
    );
  const trace = (steps: number, sample: (t: number) => string) =>
    repeat(steps + 1, (i) => (i ? "L" : "M") + sample(i / steps));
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
      // Modular signs. Each tile uses a 100-unit local square.
      case "Pennants":
        return tiles(
          (i, j) =>
            path("M0 0H100L0 100Z", (i + j) % 2 ? k : a) +
            path("M100 100H42L100 42Z", b),
          () => (random() < 0.5 ? 90 : 0),
        );
      case "Crosses":
        return tiles(
          (i, j) =>
            path(
              "M34 0H66V34H100V66H66V100H34V66H0V34H34Z",
              (i + j) % 3 ? k : a,
            ),
          (i, j) => 45 * sin(phase + i + j),
        );
      case "Lenses":
        return tiles(
          (i, j) => path("M0 100Q0 0 100 0Q100 100 0 100", i === j ? a : k),
          (i, j) => ((i + j) % 2) * 90,
        );
      case "Stairs":
        return tiles(
          (i, j) =>
            path(
              "M0 100V75H25V50H50V25H75V0H100V100Z",
              colors[(i + 2 * j) % 3],
            ),
          () => 90 * Math.floor(4 * random()),
        );
      case "Domino":
        return tiles(
          (i, j) =>
            path("M0 0H98V98H0Z", (i + j) % 2 ? a : k) +
            circle(26, 26, 20, p) +
            circle(72, 72, 20, p),
          () => (random() < 0.5 ? 0 : 90),
        );
      case "Arrows":
        return tiles(
          (i, j) => path("M2 35H52V8L99 50 52 92V65H2Z", j % 2 ? k : a),
          (i, j) =>
            (Math.atan2(j - (m - 1) / 2, i - (m - 1) / 2) * 360) / tau +
            phase * 30,
        );
      case "Portals":
        return tiles(
          (i, j) =>
            path(
              "M0 100V50A50 50 0 0 1 100 50V100H66V50A16 16 0 0 0 34 50V100Z",
              colors[(i + j) % 3],
            ),
          (i, j) => 180 * ((i + j) % 2),
        );
      case "Check":
        return tiles(
          (i, j) => {
            const r = 46 + 20 * sin(phase + i * 0.9 + j * 0.6);
            return path(
              `M${50 - r} ${50 - r}h${2 * r}v${2 * r}h${-2 * r}Z`,
              (i + j) % 2 ? a : k,
            );
          },
          (i, j) => 45 * cos(phase + i * 0.9 + j * 0.6),
        );
      case "Fans":
        return tiles(
          (i, j) =>
            repeat(4, (t) =>
              path(
                `M0 100L${point(100 * cos((t * tau) / 16), 100 - 100 * sin((t * tau) / 16))}A100 100 0 0 0 ${point(100 * cos(((t + 0.62) * tau) / 16), 100 - 100 * sin(((t + 0.62) * tau) / 16))}Z`,
                (i + j) % 3 ? k : a,
              ),
            ),
          (i, j) => 90 * (i + j),
        );
      case "Rosettes":
        return tiles((i, j) =>
          repeat(4, (t) =>
            turn(
              t * 90,
              path(
                "M50 50Q0 50 0 0Q50 0 50 50",
                t % 2 ? k : (i + j) % 2 ? a : b,
              ),
            ),
          ),
        );
      case "Slalom":
        return tiles(
          (i, j) => path("M0 50Q25 -28 50 50T100 50", j % 2 ? k : a, 20),
          (i) => 180 * (i % 2),
        );
      case "Joinery":
        return tiles(
          (i) =>
            path("M0 0H100V24H24V100H0Z", k) +
            path("M38 38H100V100H76V62H38Z", i % 2 ? a : b),
          (i, j) => 90 * (i - j),
        );
      case "Flags":
        return tiles(
          (i, j) => path("M0 0H100L50 50 100 100H0Z", (i + j) % 2 ? k : a),
          () => 180 * Math.floor(random() * 2),
        );
      case "Bowls":
        return tiles(
          (i, j) =>
            path("M0 50A50 50 0 0 0 100 50Z", j % 2 ? a : k) +
            circle(50, 26, 22, i % 2 ? b : k),
          (i, j) => 90 * (i + j),
        );
      case "Compass":
        return tiles(
          (i, j) =>
            path(
              "M50 0Q50 50 100 50Q50 50 50 100Q50 50 0 50Q50 50 50 0",
              (i + j) % 2 ? k : a,
            ) + circle(50, 50, 7, p),
        );
      case "Hatching":
        return tiles(
          (i, j) =>
            repeat(5, (t) =>
              path(`M${t * 20 + 6} 0V100`, (i + j) % 2 ? a : k, 12),
            ),
          (i, j) => ((i + j) % 2) * 90,
        );

      // Optical studies. Curves are sampled into editable polylines.
      case "Lissajous":
        return repeat(m, (i) =>
          path(
            trace(360, (t) =>
              point(
                50 + 47 * sin(3 * t * tau + phase + i * 0.15),
                50 + 47 * sin(2 * t * tau),
              ),
            ),
            i === 0 ? a : k,
            5 / m,
          ),
        );
      case "Helix":
        return repeat(n * 3, (i) => {
          const y = ((i + 0.5) * 100) / (3 * n),
            dx = 43 * sin(y * 0.085 + phase);
          return (
            path(
              `M${point(50 - dx, y)}H${num(50 + dx)}`,
              dx > 0 ? k : a,
              19 / n,
            ) + circle(50 + dx, y, 22 / n, b)
          );
        });
      case "Spiral":
        return repeat(2, (i) =>
          path(
            trace(80 * n, (t) =>
              polar(2 + 47 * t, phase + (t * tau * n) / 3 + i * Math.PI),
            ),
            i ? k : a,
            40 / n,
          ),
        );
      case "Ripple":
        return repeat(n, (i) =>
          path(
            trace(160, (t) =>
              polar(
                ((i + 1) * (42 + 6 * sin(5 * t * tau + phase + i * 0.24))) / n,
                t * tau,
              ),
            ) + "Z",
            i < n / 2 ? a : k,
            22 / n,
          ),
        );
      case "Caustic":
        return repeat(8 * n, (i) => {
          const t = (i * tau) / (8 * n);
          return path(
            `M${polar(49, t)}L${polar(49, 2 * t + phase)}`,
            i % 4 ? k : a,
            7 / n,
          );
        });
      case "Braid":
        return repeat(3, (i) =>
          path(
            trace(160, (t) =>
              point(50 + 39 * cos(t * 10 + phase + (i * tau) / 3), 100 * t),
            ),
            colors[i],
            4 + n * 0.34,
          ),
        );
      case "Warp":
        return repeat(n * 2, (i) => {
          const x = ((i + 0.5) * 50) / n;
          return path(
            trace(60, (t) =>
              point(x + 22 * sin(t * tau + phase) * sin(x * 0.0314), t * 100),
            ),
            x > 50 ? k : a,
            24 / n,
          );
        });
      case "Sphere":
        return (
          circle(50, 50, 49, a) +
          repeat(n, (i) => {
            const u = (2 * (i + 0.5)) / n - 1;
            return (
              path(
                trace(54, (t) =>
                  point(
                    50 + 49 * u * sin(t * Math.PI),
                    50 + 49 * cos(t * Math.PI),
                  ),
                ),
                k,
                25 / n,
              ) +
              path(
                trace(54, (t) =>
                  point(
                    50 + 49 * cos(t * Math.PI),
                    50 + 49 * u * sin(t * Math.PI),
                  ),
                ),
                p,
                14 / n,
              )
            );
          })
        );
      case "Sunflower":
        return repeat(n * 16, (i) => {
          const t = i * 2.39996 + phase,
            r = 47 * sqrt(i / (16 * n));
          return circle(
            50 + r * cos(t),
            50 + r * sin(t),
            5 / sqrt(n),
            i % 13 < 5 ? a : k,
          );
        });
      case "Tunnel":
        return repeat(n, (i) => {
          const t = (i + 0.5) / n,
            r = 49 * t * t,
            x = 50 + 23 * (1 - t) * sin(phase + 4 * t),
            y = 50 + 20 * (1 - t) * cos(phase + 4 * t);
          return path(
            `M${point(x - r, y - r)}h${2 * r}v${2 * r}h${-2 * r}Z`,
            i % 3 ? k : a,
            3 / n + (37 * t) / n,
          );
        });
      case "Fountain":
        return repeat(n * 2, (i) => {
          const x = (100 * i) / (2 * n - 1);
          return path(
            `M50 100Q${x} ${-50 + 32 * cos(x * 0.052 + phase)} ${x} 100`,
            x < 50 ? a : k,
            19 / n,
          );
        });
      case "Gyre":
        return repeat(n, (i) =>
          path(
            trace(100, (t) =>
              polar(4 + 45 * t, phase + (i * tau) / n + 4 * t * t),
            ),
            i % 3 ? k : a,
            48 / n,
          ),
        );
      case "Tremor":
        return repeat(n, (i) =>
          path(
            trace(90, (t) =>
              point(
                t * 100,
                5 +
                  (i * 90) / (n - 1) +
                  12 * sin(phase + t * 18 + i * 0.54) * sin(Math.PI * t),
              ),
            ),
            i < n * 0.35 ? a : k,
            43 / n,
          ),
        );
      case "Magnet":
        return repeat(n, (i) => {
          const v = 1.5 + (48 * i) / n;
          return path(
            `M${50 - v} 0V50a${v} ${v} 0 0 0 ${2 * v} 0V0`,
            i % 4 === 0 ? a : k,
            28 / n,
          );
        });
      case "Prism":
        return repeat(n, (i) => {
          const r = 55 * (1 - i / n);
          return turn(
            i * 4,
            path(
              "M" +
                repeat(
                  3,
                  (j) => (j ? "L" : "") + polar(r, -tau / 4 + (j * tau) / 3),
                ) +
                "Z",
              i % 3 ? k : a,
              19 / n,
            ),
          );
        });
      case "Loom":
        return repeat(n, (i) => {
          const t = (i * 100) / (n - 1);
          return path(
            `M0 ${t}L${t} 100M${t} 0L100 ${t}`,
            i < n / 2 ? k : a,
            38 / n,
          );
        });

      // Architectural and typographic constructions.
      case "Facets":
        return grid((x, y) => {
          const s = pitch,
            center = point(
              x + s * (0.2 + 0.6 * random()),
              y + s * (0.2 + 0.6 * random()),
            );
          return (
            path(`M${x} ${y}h${s}L${center}Z`, k) +
            path(`M${x} ${y}v${s}L${center}Z`, a) +
            path(`M${x + s} ${y}v${s}L${center}Z`, b)
          );
        });
      case "Rank":
        return repeat(n, (i) => {
          const s = 95 / n,
            x = i * s,
            y = 12 + 64 * (1 - i / n);
          return (
            path(`M${x} ${y}v23l${s} ${-s / 2}V${y - s / 2}Z`, k) +
            path(`M${x} ${y}l6 -9 ${s} ${-s / 2} -6 9Z`, a)
          );
        });
      case "Louvers":
        return repeat(n, (i) => {
          const y = (i * 100) / n,
            h = 100 / n,
            d = 24 * sin(phase + (i * 4) / n);
          return path(`M0 ${y}H100l${d} ${h * 0.62}H${d}Z`, d > 0 ? k : a);
        });
      case "Shards":
        return repeat(n, (i) =>
          path(
            `M${point(random() * 100, 0)}L${point(random() * 100, 100)}L${point(50 + 40 * sin(i), 50 + 35 * cos(i))}Z`,
            colors[i % 3],
          ),
        );
      case "Cascade":
        return repeat(n, (i) => {
          const t = i / (n - 1),
            r = 4 + 22 * t;
          return (
            circle(
              12 + 61 * t,
              30 + 36 * t + 19 * sin(phase + t * tau),
              r,
              colors[i % 3],
            ) +
            circle(
              12 + 61 * t,
              30 + 36 * t + 19 * sin(phase + t * tau),
              r * 0.56,
              p,
            )
          );
        });
      case "Monolith":
        return repeat(m, (i) => {
          const x = (100 * i) / m,
            w = 88 / m,
            h = 32 + 52 * random();
          return (
            path(`M${x} 96v-${h}h${w * 0.6}v${h}Z`, k) +
            path(`M${x + w * 0.6} 96v-${h}l${w * 0.4} -10v${h}Z`, a)
          );
        });
      case "Sundial":
        return repeat(n, (i) =>
          turn(
            (360 * i) / n,
            path(
              `M50 50V1L${50 + 90 / n} ${25 + 15 * sin(phase + (i * tau) / n)}Z`,
              i % 3 ? a : k,
            ),
          ),
        );
      case "Brackets":
        return repeat(m, (i) => {
          const t = (i * 48) / m;
          return (
            path(`M${t + 24} ${t}H${t}V${100 - t}H${t + 24}`, k, 26 / m) +
            path(`M${76 - t} ${t}H${100 - t}V${100 - t}H${76 - t}`, a, 26 / m)
          );
        });
      case "Quarry":
        return repeat(m, (j) => {
          let x = 0;
          return repeat(m, (i) => {
            const w =
                ((100 - x) / (m - i)) *
                (i === m - 1 ? 1 : 0.5 + random() * 0.85),
              left = x;
            x += w;
            return path(
              `M${left} ${j * pitch}h${w * 0.94}v${pitch * 0.9}h${-w * 0.94}Z`,
              colors[(i + j) % 3],
            );
          });
        });
      case "Stencil":
        return repeat(n, (i) => {
          const y = ((i + 0.5) * 100) / n,
            w = sqrt(2500 - (y - 50) ** 2);
          return path(`M${50 - w} ${y}H${50 + w}`, i < n / 2 ? k : a, 70 / n);
        });
      case "Piston":
        return repeat(n, (i) => {
          const x = ((i + 0.5) * 100) / n,
            y = 15 + 70 * random();
          return (
            path(`M${x} 0V${y - 8}`, k, 60 / n) +
            path(`M${x} ${y + 8}V100`, a, 60 / n) +
            circle(x, y, 40 / n, b)
          );
        });
      case "Switchback":
        return repeat(m, (i) =>
          path(
            `M0 ${i * pitch}L100 ${(i + 0.5) * pitch}L0 ${(i + 1) * pitch}`,
            i % 2 ? k : a,
            33 / m,
          ),
        );
      case "Horizon":
        return (
          circle(50, 42, 38, a) +
          repeat(n, (i) => {
            const y = 42 + (i * 58) / n;
            return path(
              `M0 ${y}H100`,
              i % 2 ? k : p,
              (58 / n) * (0.35 + (0.65 * i) / n),
            );
          })
        );
      case "Parallax":
        return repeat(m, (i) => {
          const s = 75 / m,
            x = i * s;
          return (
            path(`M${x} 76V24l25 -24v52Z`, i % 2 ? k : a) +
            path(`M${x} 76l25 -24v24l-25 24Z`, b)
          );
        });
      case "Score":
        return (
          repeat(m, (i) => path(`M0 ${(i + 0.5) * pitch}H100`, k, 5 / m)) +
          repeat(n, (i) => {
            const x = ((i + 0.5) * 100) / n,
              y = (Math.floor(random() * m) + 0.5) * pitch;
            return (
              circle(x, y, 29 / m, i % 3 ? k : a) +
              path(`M${x + 27 / m} ${y}v-18`, k, 6 / m)
            );
          })
        );
      case "Splice":
        return repeat(n, (i) => {
          const s = 100 / n,
            t = i * s,
            x = 50 + 27 * sin(phase + i * 0.54);
          return (
            path(`M0 ${t}H${x}v${s * 0.8}H0Z`, k) +
            path(`M${x + 4} ${t}H100v${s * 0.8}H${x + 4}Z`, a)
          );
        });
    }
  }
  return turn(rotation, draw());
}
