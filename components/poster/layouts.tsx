"use client";

import type { Zone } from "@/lib/engine";
import { composePlacements, settlePlacements } from "@/lib/placements";
import { Motif } from "./atoms";
import { DISPLAY, SANS, usePoster } from "./context";
import { CellText } from "./fit";

type Box = { left: number; top: number; width: number; height: number };

function cropOrigin(corner?: "tl" | "tr" | "bl" | "br"): string {
  if (corner === "br") return "100% 100%";
  if (corner === "tr") return "100% 0%";
  if (corner === "tl") return "0% 0%";
  return "0% 100%";
}

function frameOf(zone: Zone, geom: ReturnType<typeof usePoster>["design"]["composition"]["geom"]): Box {
  let left = geom.colX[zone.c] ?? 0;
  let top = geom.rowY[zone.r] ?? 0;
  let width = geom.spanW(zone.c, zone.w);
  let height = geom.spanH(zone.r, zone.h);
  const bleed = zone.bleed ?? [];
  if (bleed.includes("left") && zone.c === 0) {
    width += left;
    left = 0;
  }
  if (bleed.includes("right") && zone.c + zone.w >= geom.spec.columns) {
    width = geom.width - left;
  }
  if (bleed.includes("top") && zone.r === 0) {
    height += top;
    top = 0;
  }
  if (bleed.includes("bottom") && zone.r + zone.h >= geom.spec.rows) {
    height = geom.height - top;
  }
  return { left, top, width, height };
}

export function PosterLayout() {
  const { design, copy } = usePoster();
  const placed = settlePlacements(composePlacements(design, copy), design.composition.geom);
  const corners = ["bl", "tr", "tl", "br"] as const;
  return (
    <div className="absolute inset-0">
      {design.graphics.map((graphic, index) => {
        const frame = frameOf(graphic, design.composition.geom);
        if (graphic.kind === "square" || graphic.kind === "bar") {
          return (
            <div
              key={`${graphic.role}-${index}`}
              style={{ position: "absolute", ...frame, background: design.palette[graphic.fill] }}
            />
          );
        }
        return (
          <div key={`${graphic.role}-${graphic.kind}-${index}`} style={{ position: "absolute", ...frame, overflow: "hidden" }}>
            <div
              style={{
                width: "100%",
                height: "100%",
                transform: graphic.crop && graphic.crop > 1 ? `scale(${graphic.crop})` : undefined,
                transformOrigin: cropOrigin(graphic.corner),
              }}
            >
              <Motif
                kind={graphic.kind}
                color={design.palette[graphic.fill]}
                accent={design.palette.second}
                corner={graphic.corner ?? corners[index % corners.length]}
                style={{ width: "100%", height: "100%" }}
              />
            </div>
          </div>
        );
      })}
      {placed.map((item) => (
        <CellText
          key={item.id}
          zone={item.zone}
          text={item.text}
          role={item.role}
          play={item.play}
          family={item.face === "display" ? DISPLAY : SANS}
          down={item.down}
          crop={item.crop}
          clipRow={item.clipRow}
          maxFont={item.maxFont}
        />
      ))}
    </div>
  );
}
