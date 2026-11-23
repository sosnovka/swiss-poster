"use client";

import {
  Colophon,
  Deck,
  Headline,
  Job,
  Keywords,
  Kicker,
  Motif,
  Pull,
  SectionIndex,
  Stack,
} from "./atoms";
import { showHeading } from "@/lib/type";
import { DISPLAY, usePoster } from "./context";

export function ArcLayout() {
  const { design } = usePoster();
  const side = design.anchor === "side";
  const { palette, shape, nudge } = design;
  return (
    <div className="relative h-full w-full">
      <div
        className="absolute overflow-hidden"
        style={side ? { left: 0, top: 0, bottom: 0, width: 286 } : { left: 0, right: 0, top: 0, height: 392 }}
      >
        <Motif
          kind={shape}
          color={palette.accent}
          accent={palette.ink}
          style={
            side
              ? { position: "absolute", width: 540, height: 540, left: -190 - nudge * 18, top: 160 }
              : { position: "absolute", width: 580, height: 580, right: -130, top: -160 + nudge * 18 }
          }
        />
      </div>
      <div
        className="absolute"
        style={
          side
            ? { top: 36, bottom: 28, left: 310, right: 32 }
            : { top: 416, bottom: 28, left: 40, right: 40 }
        }
      >
        <Stack span={side ? "narrow" : "full"} lines={side ? 5 : 3} />
      </div>
    </div>
  );
}

export function MonumentLayout() {
  const { design, copy } = usePoster();
  const { palette, shape } = design;
  const rail = shape === "bar" ? 28 : 14;
  const label = (copy.keywords[0] || copy.kicker).slice(0, 18);
  return (
    <div className="relative h-full w-full">
      <div className="absolute inset-y-0 left-0" style={{ width: rail, background: palette.accent }} />
      <div
        className="absolute inset-y-0 right-0 flex flex-col"
        style={{ width: 68, background: palette.ink, color: palette.onInk }}
      >
        <div className="flex items-center justify-center" style={{ height: 68, background: palette.accent }}>
          {shape === "circle" || shape === "plus" ? (
            <Motif kind={shape} color={palette.onAccent} style={{ width: 34, height: 34 }} />
          ) : null}
        </div>
        <div className="flex flex-1 items-center justify-center px-2">
          <span
            style={{
              writingMode: "vertical-rl",
              transform: "rotate(180deg)",
              letterSpacing: "0.22em",
              fontFamily: DISPLAY,
              fontSize: 13,
              fontWeight: 500,
              textTransform: "uppercase",
            }}
          >
            {label}
          </span>
        </div>
      </div>
      <div className="absolute" style={{ top: 36, bottom: 28, left: rail + 26, right: 92 }}>
        <Stack lines={4} />
      </div>
    </div>
  );
}

export function FieldLayout() {
  const { design } = usePoster();
  const side = design.anchor === "side";
  const { palette, shape, mark } = design;
  const motif = palette.second === palette.accent ? palette.onAccent : palette.second;
  return (
    <div className="relative h-full w-full">
      <div
        className="absolute overflow-hidden"
        style={{
          background: palette.accent,
          color: palette.onAccent,
          ...(side
            ? { left: 0, top: 0, bottom: 0, width: "41%" }
            : { left: 0, right: 0, top: 0, height: "37%" }),
        }}
      >
        <div
          aria-hidden
          className="absolute font-semibold"
          style={{
            fontFamily: DISPLAY,
            fontSize: side ? 210 : 250,
            lineHeight: 0.8,
            letterSpacing: "-0.07em",
            left: side ? -8 : 28,
            bottom: -28,
          }}
        >
          {mark}
        </div>
        <Motif
          kind={shape}
          color={motif}
          corner="tr"
          style={{ position: "absolute", width: 148, height: 148, right: 22, top: 22 }}
        />
      </div>
      <div
        className="absolute"
        style={
          side
            ? { top: 32, bottom: 28, left: "45%", right: 28 }
            : { top: "41%", bottom: 28, left: 36, right: 36 }
        }
      >
        <Stack span={side ? "narrow" : "half"} lines={4} />
      </div>
    </div>
  );
}

export function IndexLayout() {
  const { design } = usePoster();
  const { palette } = design;
  return (
    <div className="flex h-full flex-col" style={{ padding: 40 }}>
      <div
        className="flex items-center justify-between"
        style={{ fontFamily: "inherit", fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase" }}
      >
        <span>Raster</span>
        <span>{design.grid}</span>
        <Job />
      </div>
      <div className="mt-3" style={{ height: 2, background: palette.ink }} />
      <div className="mt-5 flex items-center gap-3">
        <span style={{ width: 14, height: 14, background: palette.accent }} />
        <Kicker />
      </div>
      <Headline className="mt-2" lines={3} />
      <Deck className="mt-4" lines={3} />
      <div className="mt-5 min-h-0 flex-1 overflow-hidden">
        <SectionIndex />
      </div>
      <Pull className="mt-3" lines={2} />
      <Keywords className="mt-3" />
      <Colophon className="mt-3" />
    </div>
  );
}

export function ModulesLayout() {
  const { design, copy } = usePoster();
  const { palette, shape, mark } = design;
  const slots = [0, 1, 2].map((index) => copy.sections[index]);
  return (
    <div className="h-full w-full" style={{ background: palette.ink, padding: 12 }}>
      <div
        className="grid h-full"
        style={{
          gridTemplateColumns: "1.35fr 1fr 1fr 0.8fr",
          gridTemplateRows: "72px 1.05fr 0.72fr 86px minmax(0,1fr) auto",
          gap: 10,
        }}
      >
        <Module style={{ gridColumn: "1 / 4", gridRow: "1" }}>
          <div className="flex items-center justify-between gap-3">
            <Kicker />
            <Job />
          </div>
        </Module>
        <Module
          style={{ gridColumn: "4", gridRow: "1", background: palette.accent, color: palette.onAccent }}
          center
        >
          <span style={{ fontFamily: DISPLAY, fontSize: 28, fontWeight: 600, letterSpacing: "-0.04em" }}>
            {mark}
          </span>
        </Module>
        <Module style={{ gridColumn: "1 / 4", gridRow: "2 / 4" }}>
          <div className="flex h-full flex-col justify-end">
            <Headline span="half" lines={4} />
          </div>
        </Module>
        <Module style={{ gridColumn: "4", gridRow: "2 / 4" }} center>
          <Motif kind={shape} color={palette.accent} accent={palette.second} style={{ width: "84%", height: "84%" }} />
        </Module>
        <Module style={{ gridColumn: "1 / 5", gridRow: "4" }}>
          <Deck lines={2} />
        </Module>
        {slots.map((section, index) => (
          <Module
            key={section?.n ?? `empty-${index}`}
            style={{ gridColumn: index === 2 ? "3 / 5" : `${index + 1} / ${index + 2}`, gridRow: "5" }}
          >
            {section ? (
              <div className="flex h-full flex-col justify-end">
                <p style={{ margin: 0, fontSize: 11, letterSpacing: "0.14em" }}>{section.n}</p>
                <p
                  style={{
                    margin: "6px 0 0",
                    fontSize: 13,
                    fontWeight: 600,
                    letterSpacing: "0.04em",
                    lineHeight: 1.15,
                  }}
                >
                  {showHeading(section.heading)}
                </p>
                {section.body ? (
                  <p style={{ margin: "8px 0 0", fontSize: 12, lineHeight: 1.3, color: palette.mute }}>
                    {section.body}
                  </p>
                ) : null}
              </div>
            ) : (
              <Keywords />
            )}
          </Module>
        ))}
        <Module style={{ gridColumn: "1 / 5", gridRow: "6" }}>
          <Pull lines={2} />
          <Colophon className="mt-2" />
        </Module>
      </div>
    </div>
  );
}

function Module({
  children,
  style,
  center,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
  center?: boolean;
}) {
  const { design } = usePoster();
  return (
    <div
      className={center ? "flex min-h-0 min-w-0 items-center justify-center overflow-hidden" : "min-h-0 min-w-0 overflow-hidden"}
      style={{ background: design.palette.paper, color: design.palette.ink, padding: 12, ...style }}
    >
      {children}
    </div>
  );
}

export function BandsLayout() {
  const { design } = usePoster();
  const { palette, shape, nudge } = design;
  const motif = palette.second === palette.accent ? palette.paper : palette.second;
  return (
    <div className="relative flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between px-8" style={{ height: 52 }}>
        <Kicker />
        <Job />
      </div>
      <div
        className="flex shrink-0 items-end"
        style={{
          height: 220,
          background: palette.accent,
          color: palette.onAccent,
          padding: "20px 236px 22px 32px",
        }}
      >
        <Headline span="half" lines={3} color={palette.onAccent} />
      </div>
      <div className="flex shrink-0 items-center" style={{ height: 128, padding: "14px 236px 14px 32px" }}>
        <Deck lines={4} />
      </div>
      <div
        className="flex shrink-0 items-center"
        style={{ height: 118, background: palette.ink, color: palette.onInk, padding: "16px 32px" }}
      >
        <Pull lines={3} color={palette.onInk} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-end overflow-hidden px-8 py-4">
        <SectionIndex />
      </div>
      <div className="shrink-0 px-8 pb-6">
        <Keywords />
        <Colophon className="mt-2" />
      </div>
      <Motif
        kind={shape}
        color={motif}
        accent={palette.paper}
        style={{
          position: "absolute",
          width: 176,
          height: 176,
          right: 26,
          top: 184 + nudge * 10,
        }}
      />
    </div>
  );
}

export function NumeralLayout() {
  const { design } = usePoster();
  const { palette, filled, mark, shape, nudge } = design;
  return (
    <div className="relative h-full w-full">
      <div className="absolute overflow-hidden" style={{ top: 0, right: 0, bottom: 0, width: "46%" }}>
        <div
          aria-hidden
          className="absolute font-semibold"
          style={{
            fontFamily: DISPLAY,
            fontSize: 360,
            lineHeight: 0.76,
            letterSpacing: "-0.08em",
            top: 24 + nudge * 28,
            right: -24,
            color: filled ? palette.accent : "transparent",
            WebkitTextStroke: filled ? undefined : `3px ${palette.accent}`,
          }}
        >
          {mark}
        </div>
        <Motif
          kind={shape}
          color={palette.accent}
          corner="bl"
          style={{ position: "absolute", width: 170, height: 170, left: 8, bottom: 32 }}
        />
      </div>
      <div className="absolute" style={{ top: 36, bottom: 28, left: 36, width: "48%" }}>
        <Stack span="narrow" lines={5} />
      </div>
    </div>
  );
}

export function CrossLayout() {
  const { design } = usePoster();
  const { palette, shape } = design;
  const motif = shape === "bar" || shape === "square" ? "quarter" : shape;
  return (
    <div className="grid h-full w-full" style={{ gridTemplateColumns: "1.28fr 0.92fr", gridTemplateRows: "1.12fr 0.88fr" }}>
      <div
        className="min-h-0 min-w-0 overflow-hidden"
        style={{ borderRight: `3px solid ${palette.ink}`, borderBottom: `3px solid ${palette.ink}`, padding: 28 }}
      >
        <div className="flex h-full min-h-0 flex-col gap-3">
          <Kicker />
          <Headline span="half" lines={4} />
          <Deck lines={3} />
        </div>
      </div>
      <div className="relative min-h-0 overflow-hidden" style={{ borderBottom: `3px solid ${palette.ink}` }}>
        <div className="absolute bottom-0 left-0" style={{ width: "88%", aspectRatio: "1 / 1" }}>
          <Motif kind={motif} color={palette.accent} accent={palette.second} corner="bl" style={{ width: "100%", height: "100%" }} />
        </div>
      </div>
      <div
        className="min-h-0 overflow-hidden"
        style={{ borderRight: `3px solid ${palette.ink}`, padding: "18px 22px 22px" }}
      >
        <SectionIndex />
      </div>
      <div className="flex min-h-0 flex-col overflow-hidden" style={{ padding: 22 }}>
        <Pull lines={4} />
        <Keywords className="mt-3" />
        <div className="mt-auto pt-3">
          <Colophon />
        </div>
      </div>
    </div>
  );
}

export function PrimaryLayout() {
  const { design } = usePoster();
  const { palette, shape } = design;
  const block = palette.second === palette.paper ? palette.ink : palette.second;
  return (
    <div className="flex h-full flex-col" style={{ padding: 32 }}>
      <div className="flex items-center justify-between">
        <Kicker />
        <Job />
      </div>
      <Headline className="mt-3" lines={3} />
      <div className="mt-4 grid min-h-0 flex-1 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-6">
        <div className="relative min-h-0">
          <Motif
            kind={shape}
            color={palette.accent}
            accent={palette.ink}
            style={{ position: "absolute", width: "78%", height: "72%", left: 0, top: "10%" }}
          />
          <div style={{ position: "absolute", width: "42%", aspectRatio: "1 / 1", right: 0, top: 0, background: block }} />
          <div style={{ position: "absolute", height: 16, left: 0, right: "8%", bottom: 12, background: palette.ink }} />
        </div>
        <div className="flex min-h-0 flex-col overflow-hidden">
          <Deck lines={4} />
          <div className="mt-3 min-h-0 flex-1 overflow-hidden">
            <SectionIndex />
          </div>
        </div>
      </div>
      <Pull className="mt-3" lines={2} />
      <Keywords className="mt-3" />
      <Colophon className="mt-2" />
    </div>
  );
}

export function PosterLayout() {
  const { design } = usePoster();
  switch (design.layout) {
    case "arc":
      return <ArcLayout />;
    case "monument":
      return <MonumentLayout />;
    case "field":
      return <FieldLayout />;
    case "index":
      return <IndexLayout />;
    case "modules":
      return <ModulesLayout />;
    case "bands":
      return <BandsLayout />;
    case "numeral":
      return <NumeralLayout />;
    case "cross":
      return <CrossLayout />;
    case "primary":
      return <PrimaryLayout />;
  }
}
