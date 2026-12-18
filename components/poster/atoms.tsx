"use client";

import { usePoster } from "./context";

const FIBER = `url("data:image/svg+xml;base64,${btoa(
  "<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>",
)}")`;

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
      data-grid=""
      className="pointer-events-none absolute inset-0 z-[4]"
      width={geom.width}
      height={geom.height}
      viewBox={`0 0 ${geom.width} ${geom.height}`}
    >
      <rect
        x={margins.left}
        y={margins.top}
        width={geom.innerW}
        height={geom.innerH}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeOpacity="0.9"
      />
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
