import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrast } from "./color";
import { LAYOUTS, TYPE_PLAYS, composeDesign } from "./design";
import { overlaps, textZones } from "./engine";
import { spreadApart } from "./marks";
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

  it("spaces shapes so size and position contrast", () => {
    const problems: string[] = [];
    const kinds = new Set<string>();
    const plays = new Set<string>();
    let contrasted = 0;
    for (let seed = 1; seed <= 160; seed += 1) {
      const design = composeDesign(seed);
      plays.add(design.typePlay);
      const { columns, rows, field, shape } = {
        ...design.spec,
        field: design.composition.zones.field,
        shape: design.composition.zones.shape,
      };
      const texts = textZones(design.composition.zones);
      const figures = design.graphics.filter((graphic) => graphic.role === "figure");
      const stage =
        field && shape ? (field.w * field.h >= shape.w * shape.h ? field : shape) : (field ?? shape);
      if (figures.length > 2) problems.push(`${seed} too many figures`);
      const areas = design.graphics.map((graphic) => graphic.w * graphic.h);
      if (design.graphics.length >= 2) {
        const largest = Math.max(...areas);
        const smallest = Math.min(...areas);
        if (largest < smallest * 2.6) problems.push(`${seed} sizes too close`);
        else contrasted += 1;
      }
      if (figures.length === 2 && stage && !spreadApart(figures[0], figures[1], stage)) {
        problems.push(`${seed} figures too close`);
      }
      for (const graphic of design.graphics) {
        kinds.add(graphic.kind);
        if (graphic.c < 0 || graphic.r < 0 || graphic.c + graphic.w > columns || graphic.r + graphic.h > rows) {
          problems.push(`${seed} out of grid`);
        }
        const home =
          (field &&
            graphic.c >= field.c &&
            graphic.r >= field.r &&
            graphic.c + graphic.w <= field.c + field.w &&
            graphic.r + graphic.h <= field.r + field.h) ||
          (shape &&
            graphic.c >= shape.c &&
            graphic.r >= shape.r &&
            graphic.c + graphic.w <= shape.c + shape.w &&
            graphic.r + graphic.h <= shape.r + shape.h);
        if (!home) problems.push(`${seed} outside the open field`);
        if (texts.some((text) => overlaps(graphic, text))) problems.push(`${seed} on text`);
      }
    }
    assert.deepEqual(problems, []);
    assert.ok(contrasted >= 25);
    assert.ok(kinds.has("circle") || kinds.has("ring") || kinds.has("quarter"));
    assert.deepEqual([...plays].sort(), [...TYPE_PLAYS].sort());
  });

  it("is stable and eventually uses every layout", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(composeDesign(42))), JSON.parse(JSON.stringify(composeDesign(42))));
    const seen = new Set<string>();
    for (let seed = 1; seed < 500; seed += 1) seen.add(composeDesign(seed).layout);
    assert.deepEqual([...seen].sort(), [...LAYOUTS].sort());
  });
});
