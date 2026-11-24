"use client";

import { useId, type CSSProperties } from "react";
import type { ShapeKind } from "@/lib/design";
import { usePoster } from "./context";

const FIBER = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>",
)}")`;

type Corner = "tl" | "tr" | "bl" | "br";

export function Motif({
  kind,
  color,
  accent,
  corner = "bl",
  className,
  style,
  preserveAspectRatio = "xMidYMid meet",
}: {
  kind: ShapeKind;
  color: string;
  accent?: string;
  corner?: Corner;
  className?: string;
  style?: CSSProperties;
  preserveAspectRatio?: string;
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
      preserveAspectRatio={preserveAspectRatio}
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
  const geom = design.composition.geom;
  const { margins, columns, rows } = geom.spec;
  const color = design.darkPaper ? "#F4F1EA" : "#E30613";
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[4]"
      width={geom.width}
      height={geom.height}
      viewBox={`0 0 ${geom.width} ${geom.height}`}
    >
      <rect x={margins.left} y={margins.top} width={geom.innerW} height={geom.innerH} fill="none" stroke={color} strokeWidth="1.5" strokeOpacity="0.9" />
      {Array.from({ length: rows }, (_, row) =>
        Array.from({ length: columns }, (_, column) => (
          <rect
            key={`${column}-${row}`}
            x={geom.colX[column]}
            y={geom.rowY[row]}
            width={geom.colW}
            height={geom.rowH}
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeOpacity="0.85"
          />
        )),
      )}
    </svg>
  );
}
