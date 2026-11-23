"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import type { ShapeKind } from "@/lib/design";
import { showHeading, showHeadline, showKicker, titleSize, type Span } from "@/lib/type";
import { DISPLAY, SANS, usePoster } from "./context";

const FIBER = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>",
)}")`;

export function Lines({
  as: Tag = "p",
  n,
  children,
  className,
  style,
  testId,
}: {
  as?: "p" | "h1" | "div" | "span";
  n: number;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  testId?: string;
}) {
  return (
    <Tag
      className={className}
      data-testid={testId}
      style={{
        fontFamily: SANS,
        ...style,
        display: "-webkit-box",
        WebkitBoxOrient: "vertical",
        WebkitLineClamp: n,
        overflow: "hidden",
      }}
    >
      {children}
    </Tag>
  );
}

export function Kicker({ color, className }: { color?: string; className?: string }) {
  const { copy } = usePoster();
  return (
    <Lines
      as="p"
      n={1}
      className={className}
      style={{
        color,
        fontSize: 12,
        fontWeight: 500,
        letterSpacing: "0.22em",
        textTransform: "uppercase",
        lineHeight: 1.2,
      }}
    >
      {showKicker(copy.kicker)}
    </Lines>
  );
}

export function Job({ color }: { color?: string }) {
  const { design } = usePoster();
  return (
    <p style={{ margin: 0, color, fontFamily: SANS, fontSize: 12, letterSpacing: "0.18em" }}>
      {design.job}
    </p>
  );
}

export function Headline({
  span = "full",
  lines = 4,
  color,
  className,
}: {
  span?: Span;
  lines?: number;
  color?: string;
  className?: string;
}) {
  const { copy, design } = usePoster();
  const text = showHeadline(copy.headline, design.titleCase);
  return (
    <Lines
      as="h1"
      n={lines}
      className={className}
      testId="headline"
      style={{
        color,
        fontFamily: DISPLAY,
        fontWeight: 600,
        fontSize: titleSize(text, span),
        letterSpacing: "-0.045em",
        lineHeight: 0.86,
        textWrap: "balance",
      }}
    >
      {text}
    </Lines>
  );
}

export function Deck({
  color,
  lines = 4,
  className,
}: {
  color?: string;
  lines?: number;
  className?: string;
}) {
  const { copy, design } = usePoster();
  if (!copy.deck) return null;
  return (
    <Lines
      n={lines}
      className={className}
      style={{
        color: color ?? design.palette.mute,
        fontSize: 16,
        lineHeight: 1.35,
        textWrap: "pretty",
      }}
    >
      {copy.deck}
    </Lines>
  );
}

export function Pull({
  color,
  lines = 3,
  className,
}: {
  color?: string;
  lines?: number;
  className?: string;
}) {
  const { copy, design } = usePoster();
  if (!copy.pull) return null;
  return (
    <div className={`flex items-start gap-3 ${className ?? ""}`}>
      <span
        aria-hidden
        className="mt-1 shrink-0"
        style={{ width: 10, height: 10, background: design.palette.accent }}
      />
      <Lines
        n={lines}
        style={{
          color,
          fontFamily: DISPLAY,
          fontWeight: 500,
          fontSize: 22,
          lineHeight: 1.15,
          letterSpacing: "-0.03em",
          textWrap: "balance",
        }}
      >
        {copy.pull}
      </Lines>
    </div>
  );
}

export function Keywords({ color, className }: { color?: string; className?: string }) {
  const { copy, design } = usePoster();
  if (!copy.keywords.length) return null;
  return (
    <ul
      className={`flex flex-wrap gap-x-4 gap-y-1 ${className ?? ""}`}
      style={{ margin: 0, padding: 0, listStyle: "none", color: color ?? design.palette.ink }}
    >
      {copy.keywords.map((word) => (
        <li
          key={word}
          style={{ fontFamily: SANS, fontSize: 11, letterSpacing: "0.16em", lineHeight: 1.3 }}
        >
          {word}
        </li>
      ))}
    </ul>
  );
}

export function Colophon({ color, className }: { color?: string; className?: string }) {
  const { copy, design } = usePoster();
  const count = copy.mode === "empty" ? "Specimen" : `${copy.words} ${copy.unit}`;
  const bits = [design.job, design.layoutName, design.grid, count];
  if (copy.truncated) bits.push("Excerpt");
  if (copy.extra > 0) bits.push(`+${copy.extra}`);
  return (
    <Lines
      n={2}
      className={className}
      style={{
        color: color ?? design.palette.mute,
        fontSize: 10,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        lineHeight: 1.45,
      }}
    >
      {bits.filter(Boolean).join("   ·   ")}
    </Lines>
  );
}

export function SectionIndex() {
  const { copy, design } = usePoster();
  if (!copy.sections.length) return <Keywords />;
  return (
    <div className="flex list-none flex-col justify-end">
      {copy.sections.map((section) => (
        <div
          key={section.n}
          className="grid gap-x-3 border-t py-2"
          style={{
            borderColor: design.palette.ink,
            gridTemplateColumns: section.body ? "36px minmax(0,0.95fr) minmax(0,1.15fr)" : "36px minmax(0,1fr)",
          }}
        >
          <span style={{ fontFamily: SANS, fontSize: 11, letterSpacing: "0.14em" }}>{section.n}</span>
          <Lines
            as="div"
            n={3}
            style={{
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.04em",
              lineHeight: 1.2,
            }}
          >
            {showHeading(section.heading)}
          </Lines>
          {section.body ? (
            <Lines n={3} style={{ fontSize: 13, lineHeight: 1.35, color: design.palette.mute }}>
              {section.body}
            </Lines>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function Stack({
  span = "full",
  lines = 4,
}: {
  span?: Span;
  lines?: number;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <Kicker />
      <Headline span={span} lines={lines} />
      <Deck lines={3} />
      <div className="flex min-h-0 flex-1 flex-col justify-end overflow-hidden">
        <SectionIndex />
      </div>
      <Pull lines={2} />
      <Keywords />
      <Colophon />
    </div>
  );
}

type Corner = "tl" | "tr" | "bl" | "br";

export function Motif({
  kind,
  color,
  accent,
  corner = "bl",
  className,
  style,
}: {
  kind: ShapeKind;
  color: string;
  accent?: string;
  corner?: Corner;
  className?: string;
  style?: CSSProperties;
}) {
  const patternId = useId().replace(/:/g, "");
  const second = accent ?? color;
  if (kind === "square" || kind === "bar") {
    return (
      <div
        aria-hidden
        className={className}
        style={{ background: color, ...style }}
      />
    );
  }
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      className={className}
      style={style}
      preserveAspectRatio="xMidYMid meet"
    >
      {kind === "circle" ? <circle cx="50" cy="50" r="50" fill={color} /> : null}
      {kind === "ring" ? (
        <circle cx="50" cy="50" r="36" fill="none" stroke={color} strokeWidth="14" />
      ) : null}
      {kind === "concentric" ? (
        <>
          <circle cx="50" cy="50" r="46" fill="none" stroke={color} strokeWidth="4" />
          <circle cx="50" cy="50" r="30" fill="none" stroke={color} strokeWidth="4" />
          <circle cx="50" cy="50" r="12" fill={second} />
        </>
      ) : null}
      {kind === "arc" ? (
        <>
          <path d="M14,86 A68,68 0 0 1 86,14" fill="none" stroke={color} strokeWidth="12" />
          <path d="M30,86 A52,52 0 0 1 86,30" fill="none" stroke={second} strokeWidth="3" />
        </>
      ) : null}
      {kind === "dots" ? (
        <>
          <defs>
            <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.5" fill={color} />
            </pattern>
          </defs>
          <circle cx="50" cy="50" r="48" fill={`url(#${patternId})`} />
        </>
      ) : null}
      {kind === "plus" ? (
        <>
          <path d="M50 6 V94 M6 50 H94" stroke={color} strokeWidth="6" />
          <circle cx="50" cy="50" r="18" fill="none" stroke={color} strokeWidth="4" />
        </>
      ) : null}
      {kind === "quarter" ? <path d={quarterPath(corner)} fill={color} /> : null}
    </svg>
  );
}

function quarterPath(corner: Corner): string {
  switch (corner) {
    case "tl":
      return "M0,0 H100 A100,100 0 0 1 0,100 Z";
    case "tr":
      return "M100,0 H0 A100,100 0 0 0 100,100 Z";
    case "bl":
      return "M0,100 H100 A100,100 0 0 0 0,0 Z";
    case "br":
      return "M100,100 H0 A100,100 0 0 1 100,0 Z";
  }
}

export function Texture() {
  const { design } = usePoster();
  if (design.texture === "none") return null;
  const halftone = design.texture === "halftone";
  const dark = design.darkPaper;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[2]"
      style={{
        opacity: halftone ? 0.16 : 0.2,
        mixBlendMode: dark ? "screen" : "multiply",
        backgroundImage: halftone
          ? `radial-gradient(circle, ${dark ? "rgba(255,255,255,0.85)" : "rgba(20,20,20,0.85)"} 0.55px, transparent 0.7px)`
          : FIBER,
        backgroundSize: halftone ? "5px 5px" : "140px 140px",
      }}
    />
  );
}

export function Construction() {
  const { design } = usePoster();
  const color = design.darkPaper ? "#F4F1EA" : "#E30613";
  return (
    <div aria-hidden className="pointer-events-none absolute z-[3]" style={{ inset: 22 }}>
      {Array.from({ length: 13 }, (_, index) => (
        <div
          key={`c${index}`}
          className="absolute top-0 bottom-0 w-px"
          style={{ left: `${(index / 12) * 100}%`, background: color, opacity: 0.55 }}
        />
      ))}
      {Array.from({ length: 17 }, (_, index) => (
        <div
          key={`r${index}`}
          className="absolute right-0 left-0 h-px"
          style={{ top: `${(index / 16) * 100}%`, background: color, opacity: 0.4 }}
        />
      ))}
    </div>
  );
}
