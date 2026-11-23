import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrast } from "./color";
import { LAYOUTS, TYPE_PLAYS, composeDesign } from "./design";
import { overlaps, textZones } from "./engine";
import { paletteIsUsable } from "./palette";

describe("poster system", () => {
  it("keeps generated ink readable", () => {
    const accents = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const palette = composeDesign(seed).palette;
      accents.add(palette.accent);
      assert.ok(paletteIsUsable(palette), palette.name);
      assert.ok(contrast(palette.ink, palette.paper) >= 4.5, palette.name);
      assert.notEqual(composeDesign(seed, undefined, 1).palette.accent, palette.accent);
    }
    assert.ok(accents.size >= 15);
  });

  it("stacks several figures inside the shape and off the text", () => {
    const problems: string[] = [];
    const kinds = new Set<string>();
    const plays = new Set<string>();
    let figures = 0;
    let withShape = 0;
    for (let seed = 1; seed <= 120; seed += 1) {
      const design = composeDesign(seed);
      plays.add(design.typePlay);
      const { columns, rows } = design.spec;
      const shape = design.composition.zones.shape;
      const texts = textZones(design.composition.zones);
      if (shape) withShape += 1;
      for (const graphic of design.graphics) {
        kinds.add(graphic.kind);
        if (graphic.c < 0 || graphic.r < 0 || graphic.c + graphic.w > columns || graphic.r + graphic.h > rows) {
          problems.push(`${seed} out of grid`);
        }
        if (graphic.role !== "figure") continue;
        figures += 1;
        if (!shape) {
          problems.push(`${seed} figure without a shape`);
          continue;
        }
        const outside =
          graphic.c < shape.c ||
          graphic.r < shape.r ||
          graphic.c + graphic.w > shape.c + shape.w ||
          graphic.r + graphic.h > shape.r + shape.h;
        if (outside) problems.push(`${seed} figure outside the shape`);
        if (texts.some((text) => overlaps(graphic, text))) problems.push(`${seed} figure on text`);
      }
    }
    assert.deepEqual(problems, []);
    assert.ok(kinds.size >= 8, [...kinds].join(","));
    assert.ok(withShape > 40);
    assert.ok(figures / withShape >= 1.5);
    assert.deepEqual([...plays].sort(), [...TYPE_PLAYS].sort());
  });

  it("is stable and eventually uses every layout", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(composeDesign(42))), JSON.parse(JSON.stringify(composeDesign(42))));
    const seen = new Set<string>();
    for (let seed = 1; seed < 500; seed += 1) seen.add(composeDesign(seed).layout);
    assert.deepEqual([...seen].sort(), [...LAYOUTS].sort());
  });
});
