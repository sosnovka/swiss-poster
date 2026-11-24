import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrast } from "./color";
import { LAYOUTS, TYPE_PLAYS, composeDesign } from "./design";
import { textZones } from "./engine";
import { paintBox, spreadApart } from "./marks";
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
      }
    }
    assert.deepEqual(problems, []);
    assert.ok(contrasted >= 20);
    assert.ok(kinds.has("circle") || kinds.has("ring") || kinds.has("dots"));
    assert.equal(kinds.has("quarter") || kinds.has("arc"), false);
    for (let seed = 1; seed <= 160; seed += 1) {
      const rectangles = composeDesign(seed).graphics.filter((graphic) => graphic.kind === "square" || graphic.kind === "bar");
      assert.ok(rectangles.length <= 1, `${seed} has ${rectangles.length} rectangles`);
    }
    assert.deepEqual([...plays].sort(), [...TYPE_PLAYS].sort());
  });

  it("lets a shape bleed off one edge and stay on the grid on the others", () => {
    let bled = 0;
    let held = 0;
    for (let seed = 1; seed <= 80; seed += 1) {
      const design = composeDesign(seed);
      const geom = design.composition.geom;
      for (const graphic of design.graphics) {
        if (graphic.role === "field" && (graphic.bleed?.length ?? 0) > 1) continue;
        if (!graphic.bleed?.length) {
          if (graphic.role === "figure") held += 1;
          continue;
        }
        assert.equal(graphic.bleed.length, 1);
        bled += 1;
        const grid = paintBox({ ...graphic, bleed: undefined }, geom);
        const painted = paintBox(graphic, geom);
        const side = graphic.bleed[0];
        if (side === "left") {
          assert.equal(painted.left, 0);
          assert.equal(painted.top, grid.top);
          assert.equal(painted.width, grid.left + grid.width);
          assert.equal(painted.height, grid.height);
        }
        if (side === "right") {
          assert.equal(painted.left, grid.left);
          assert.equal(painted.top, grid.top);
          assert.equal(painted.left + painted.width, geom.width);
          assert.equal(painted.height, grid.height);
        }
        if (side === "top") {
          assert.equal(painted.top, 0);
          assert.equal(painted.left, grid.left);
          assert.equal(painted.height, grid.top + grid.height);
          assert.equal(painted.width, grid.width);
        }
        if (side === "bottom") {
          assert.equal(painted.left, grid.left);
          assert.equal(painted.top, grid.top);
          assert.equal(painted.top + painted.height, geom.height);
          assert.equal(painted.width, grid.width);
        }
      }
    }
    assert.ok(bled >= 20);
    assert.ok(held >= 8);
  });

  it("is stable and eventually uses every layout", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(composeDesign(42))), JSON.parse(JSON.stringify(composeDesign(42))));
    const seen = new Set<string>();
    for (let seed = 1; seed < 500; seed += 1) seen.add(composeDesign(seed).layout);
    assert.deepEqual([...seen].sort(), [...LAYOUTS].sort());
  });
});
