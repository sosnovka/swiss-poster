"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Design } from "@/lib/design";
import type { Hierarchy } from "@/lib/summarize";
import { Construction, Texture } from "./atoms";
import { PosterProvider, SANS, SHEET_H, SHEET_W } from "./context";
import { PosterLayout } from "./layouts";

export function PosterFrame({
  copy,
  design,
  revealGrid,
  sheetRef,
}: {
  copy: Hierarchy;
  design: Design;
  revealGrid: boolean;
  sheetRef: React.RefObject<HTMLDivElement | null>;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.45);

  useLayoutEffect(() => {
    const element = frameRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const next = Math.min((rect.width - 4) / SHEET_W, (rect.height - 4) / SHEET_H);
      if (next > 0.08) setScale(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={frameRef} className="poster-frame flex h-full w-full items-center justify-center">
      <div
        className="poster-viewport"
        style={{
          width: SHEET_W * scale,
          height: SHEET_H * scale,
          boxShadow: "10px 10px 0 #161616",
        }}
      >
        <div
          className="poster-scale"
          style={{
            width: SHEET_W,
            height: SHEET_H,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <PosterProvider value={{ copy, design, revealGrid }}>
            <article
              ref={sheetRef}
              data-testid="poster"
              data-seed={design.seed}
              data-layout={design.layout}
              key={design.seed}
              className="poster-sheet is-in relative"
              style={{
                width: SHEET_W,
                height: SHEET_H,
                background: design.palette.paper,
                color: design.palette.ink,
                fontFamily: SANS,
                isolation: "isolate",
                overflow: "hidden",
              }}
            >
              <div className="absolute inset-0 z-[1]">
                <PosterLayout />
              </div>
              <Texture />
              {revealGrid ? <Construction /> : null}
            </article>
          </PosterProvider>
        </div>
      </div>
    </div>
  );
}
