"use client";

import { curvedBox, paintBox } from "@/lib/marks";
import { composePlacements, settlePlacements } from "@/lib/placements";
import { Motif } from "./atoms";
import { DISPLAY, SANS, usePoster } from "./context";
import { CellText } from "./fit";

export function PosterLayout() {
  const { design, copy } = usePoster();
  const placed = settlePlacements(composePlacements(design, copy), design.composition.geom);
  const corners = ["bl", "tr", "tl", "br"] as const;
  return (
    <div className="absolute inset-0">
      {design.graphics.map((graphic, index) => {
        if (graphic.kind === "square" || graphic.kind === "bar") {
          const frame = paintBox(graphic, design.composition.geom);
          return (
            <div
              key={`${graphic.role}-${index}`}
              style={{ position: "absolute", ...frame, background: design.palette[graphic.fill] }}
            />
          );
        }
        const curve = curvedBox(graphic, design.composition.geom);
        return (
          <div key={`${graphic.role}-${graphic.kind}-${index}`} style={{ position: "absolute", ...curve }}>
            <Motif
              kind={graphic.kind}
              color={design.palette[graphic.fill]}
              accent={design.palette.second}
              corner={graphic.corner ?? corners[index % corners.length]}
              style={{ width: "100%", height: "100%" }}
            />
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
