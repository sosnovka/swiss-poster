import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { composeDesign } from "./design";
import { overlaps } from "./engine";
import { gridGeometry, specFromRatios, type GridGeom } from "./grid";
import { composePlacements, paintedZone, settlePlacements, type Placement } from "./placements";
import { SAMPLES } from "./samples";
import type { SheetFormat } from "./sheet";
import { specimen, structureText } from "./summarize";

const DECK =
  "Paste any text. It is reduced to a headline, a deck, and numbered sections, then composed on a modular grid.";

function block(partial: Partial<Placement> & Pick<Placement, "id" | "zone" | "text" | "role">): Placement {
  return {
    group: partial.group ?? partial.id,
    play: "solid",
    down: false,
    crop: false,
    face: partial.role === "display" || partial.role === "title" ? "display" : "sans",
    anchor: false,
    ...partial,
  };
}

function clashes(items: Placement[], geom: GridGeom): string[] {
  const boxes = items.map((item) => paintedZone(item, geom));
  const problems: string[] = [];
  for (let i = 0; i < boxes.length; i += 1) {
    const box = boxes[i];
    if (box.c < 0 || box.r < 0 || box.c + box.w > geom.spec.columns || box.r + box.h > geom.spec.rows) {
      problems.push(`${items[i].id} leaves the grid`);
    }
    for (let j = i + 1; j < boxes.length; j += 1) {
      if (overlaps(box, boxes[j])) problems.push(`${items[i].id} over ${items[j].id}`);
    }
  }
  return problems;
}

describe("paragraphs that run past their row", () => {
  it("moves the text below down the same columns", () => {
    const geom = gridGeometry(specFromRatios(6, "even", 1 / 6, "square", "square"));
    const deck = block({
      id: "deck",
      zone: { c: 2, r: 2, w: 2, h: 1 },
      text: DECK,
      role: "text",
    });
    const heading = block({
      id: "grid",
      group: "sections",
      zone: { c: 2, r: 3, w: 2, h: 1 },
      text: "Grid",
      role: "title",
    });
    assert.ok(paintedZone(deck, geom).h > deck.zone.h);
    const settled = settlePlacements([deck, heading], geom);
    assert.deepEqual(clashes(settled, geom), []);
    const moved = settled.find((item) => item.text === "Grid");
    const copy = settled.find((item) => item.id === "deck");
    const paint = paintedZone(copy ?? deck, geom);
    assert.ok(moved);
    assert.equal(moved.zone.c, heading.zone.c);
    assert.ok(moved.zone.r >= paint.r + paint.h);
    assert.match(copy?.text ?? "", /reduced to a headline/);
  });

  it("keeps a pinned footer and moves the overflow beside it", () => {
    const geom = gridGeometry(specFromRatios(6, "even", 1 / 6, "square", "square"));
    const rows = geom.spec.rows;
    const deck = block({
      id: "deck",
      zone: { c: 0, r: rows - 2, w: 2, h: 1 },
      text: DECK,
      role: "text",
    });
    const footer = block({
      id: "footer",
      zone: { c: 0, r: rows - 1, w: geom.spec.columns, h: 1 },
      text: "RB-2048  ·  Specimen",
      role: "note",
      anchor: true,
    });
    const settled = settlePlacements([deck, footer], geom);
    assert.deepEqual(clashes(settled, geom), []);
    const foot = settled.find((item) => item.id === "footer");
    assert.equal(foot?.zone.r, rows - 1);
    assert.match(settled.map((item) => item.text).join(" ").replace(/\s+/g, " "), /modular grid/);
  });

  it("leaves the job stamp off the sheet", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const design = composeDesign(seed);
      for (const copy of [specimen(), structureText(SAMPLES[seed % SAMPLES.length].text, seed)]) {
        const items = composePlacements(design, copy);
        const text = items.map((item) => item.text).join("\n");
        assert.equal(items.some((item) => item.id === "footer"), false);
        assert.equal(text.includes(design.job), false);
        assert.equal(text.includes(`${design.layoutName}  ·`), false);
      }
    }
  });

  it("keeps a headline inside its rows so it does not cover the line below", () => {
    const geom = gridGeometry(specFromRatios(6, "even", 1 / 6, "square", "square"));
    const headline = block({
      id: "headline",
      zone: { c: 1, r: 1, w: 4, h: 2 },
      text: "A poster is an argument you can cross a street",
      role: "display",
      anchor: true,
    });
    const section = block({
      id: "section",
      zone: { c: 1, r: 3, w: 4, h: 2 },
      text: "Align every line to a grid you could redraw from memory",
      role: "text",
    });
    assert.ok(paintedZone(headline, geom).h <= headline.zone.h + 1);
    const settled = settlePlacements([headline, section], geom);
    assert.deepEqual(clashes(settled, geom), []);
    const body = settled.find((item) => item.id === "section");
    assert.ok(body);
    assert.match(settled.map((item) => item.text).join(" "), /cross a street/);
    assert.match(body.text, /redraw from memory/);
  });

  it("does not cover later text on composed posters", () => {
    const problems: string[] = [];
    const formats: SheetFormat[] = ["portrait", "square", "landscape"];
    for (const format of formats) {
      for (let seed = 1; seed <= 24; seed += 1) {
        const design = composeDesign(seed, undefined, 0, format);
        const copies = [specimen(), structureText(SAMPLES[seed % SAMPLES.length].text, seed)];
        for (const copy of copies) {
          const items = settlePlacements(composePlacements(design, copy), design.composition.geom);
          for (const problem of clashes(items, design.composition.geom)) {
            problems.push(`${format} ${seed} ${design.layout} ${problem}`);
          }
        }
      }
    }
    assert.deepEqual(problems, []);
  });
});
