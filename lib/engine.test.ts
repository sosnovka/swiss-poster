import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PHI } from "./grid";
import { ARCHETYPES, TREATMENTS, overlaps, textZones } from "./engine";
import { composeDesign } from "./design";

describe("composition engine", () => {
  it("keeps text zones off one another and off the figure", () => {
    const problems: string[] = [];
    for (let seed = 1; seed <= 240; seed += 1) {
      const design = composeDesign(seed);
      const texts = textZones(design.composition.zones);
      for (let i = 0; i < texts.length; i += 1) {
        for (let j = i + 1; j < texts.length; j += 1) {
          if (overlaps(texts[i], texts[j])) problems.push(`${seed} text overlap`);
        }
        const shape = design.composition.zones.shape;
        if (shape && overlaps(texts[i], shape)) problems.push(`${seed} shape overlap`);
      }
      const { columns, rows } = design.spec;
      for (const box of [...texts, design.composition.zones.shape, design.composition.zones.field]) {
        if (!box) continue;
        if (box.c < 0 || box.r < 0 || box.c + box.w > columns || box.r + box.h > rows) {
          problems.push(`${seed} out of grid`);
        }
      }
    }
    assert.deepEqual(problems, []);
  });

  it("produces different structures, not one repeated template", () => {
    const archetypes = new Set<string>();
    const treatments = new Set<string>();
    const divisions = new Set<string>();
    let verticals = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const design = composeDesign(seed);
      archetypes.add(design.layout);
      treatments.add(design.treatment);
      divisions.add(design.division);
      if (design.composition.zones.vertical) verticals += 1;
    }
    assert.ok(archetypes.size >= ARCHETYPES.length - 1);
    assert.ok(treatments.size >= TREATMENTS.length - 1);
    assert.ok(divisions.size >= 3);
    assert.ok(verticals > 8);
  });

  it("uses a golden rectangle for the figure archetype", () => {
    const sample = [];
    for (let seed = 1; seed <= 300 && sample.length < 6; seed += 1) {
      const design = composeDesign(seed);
      if (design.layout !== "figure" || design.contrast === "poster" || !design.composition.zones.shape) continue;
      const shape = design.composition.zones.shape;
      const geom = design.composition.geom;
      const ratio = geom.spanW(shape.c, shape.w) / geom.spanH(shape.r, shape.h);
      sample.push(Math.min(Math.abs(ratio - PHI), Math.abs(ratio - 1 / PHI)));
    }
    assert.ok(sample.length >= 3);
    assert.ok(sample.every((error) => error < 0.18), sample.join(","));
  });
});
