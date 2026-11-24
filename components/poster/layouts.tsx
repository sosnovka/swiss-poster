"use client";

import { motifAspect, paintBox } from "@/lib/marks";
import { composePlacements, settlePlacements } from "@/lib/placements";
import { Motif } from "./atoms";
import { DISPLAY, SANS, usePoster } from "./context";
import { CellText } from "./fit";

function cropOrigin(corner?: "tl" | "tr" | "bl" | "br"): string {
  if (corner === "br") return "100% 100%";
  if (corner === "tr") return "100% 0%";
  if (corner === "tl") return "0% 0%";
  return "0% 100%";
}

export function PosterLayout() {
  const { design, copy } = usePoster();
  const placed = settlePlacements(composePlacements(design, copy), design.composition.geom);
  const corners = ["bl", "tr", "tl", "br"] as const;
  return (
    <div className="absolute inset-0">
      {design.graphics.map((graphic, index) => {
        const frame = paintBox(graphic, design.composition.geom);
        const side = graphic.bleed?.length === 1 ? graphic.bleed[0] : undefined;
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
                transform: !side && graphic.crop && graphic.crop > 1 ? `scale(${graphic.crop})` : undefined,
                transformOrigin: cropOrigin(graphic.corner),
              }}
            >
              <Motif
                kind={graphic.kind}
                color={design.palette[graphic.fill]}
                accent={design.palette.second}
                corner={graphic.corner ?? corners[index % corners.length]}
                preserveAspectRatio={motifAspect(side)}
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
