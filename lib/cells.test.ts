import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CELL_PAD, flowTextOnGrid } from "./cells";
import type { Zone } from "./engine";
import { gridGeometry, specFromRatios } from "./grid";

describe("text on the grid", () => {
  it("keeps every line inside its cell", () => {
    const geom = gridGeometry(specFromRatios(6, "classic", 1 / 6, "square", "square"));
    const zone: Zone = { c: 0, r: 0, w: 2, h: 6 };
    const text = "А не Это нам должны на завтрак дать А ужинали мы и ещё одна длинная строка";
    const lines = flowTextOnGrid(zone, geom, text, "display", "scale");
    const innerW = geom.colW - CELL_PAD * 2;
    const innerH = geom.rowH - CELL_PAD * 2;
    assert.ok(lines.length > 1);
    assert.equal(lines[0].text, "А");
    for (const line of lines) {
      assert.ok(line.c >= zone.c && line.c < zone.c + zone.w);
      assert.ok(line.r >= zone.r && line.r < zone.r + zone.h);
      assert.ok(Math.floor(line.font * 1.15) <= innerH);
      assert.ok(Array.from(line.text).length * line.font <= innerW + 0.5, line.text);
    }
  });

  it("does not reuse a cell", () => {
    const geom = gridGeometry(specFromRatios(8, "optical", 1 / 4, "square"));
    const zone: Zone = { c: 1, r: 2, w: 3, h: 4 };
    const lines = flowTextOnGrid(zone, geom, "one two three four five six seven eight nine ten", "text");
    const keys = lines.map((line) => `${line.c},${line.r}`);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(lines.length <= zone.w * zone.h);
  });
});
