"use client";

import { useMemo } from "react";
import { posterSvg } from "@/lib/poster-svg";
import { usePoster } from "./context";

export function PosterLayout() {
  const { design, copy } = usePoster();
  const svg = useMemo(() => posterSvg(design, copy), [design, copy]);
  return <div dangerouslySetInnerHTML={{ __html: svg }} />;
}
