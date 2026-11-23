"use client";

import { createContext, useContext } from "react";
import type { Design } from "@/lib/design";
import type { Hierarchy } from "@/lib/summarize";
export { SHEET_H, SHEET_W } from "@/lib/sheet";

export type PosterState = {
  copy: Hierarchy;
  design: Design;
  revealGrid: boolean;
};

const PosterContext = createContext<PosterState | null>(null);

export function PosterProvider({
  value,
  children,
}: {
  value: PosterState;
  children: React.ReactNode;
}) {
  return <PosterContext.Provider value={value}>{children}</PosterContext.Provider>;
}

export function usePoster(): PosterState {
  const value = useContext(PosterContext);
  if (!value) throw new Error("Poster components must render inside a poster sheet.");
  return value;
}

export const SANS =
  'var(--font-sans), Helvetica, Arial, sans-serif';
export const DISPLAY =
  'var(--font-display), var(--font-sans), Helvetica, Arial, sans-serif';
