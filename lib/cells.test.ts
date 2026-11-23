import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CELL_PAD, alignText } from "./cells";
import type { Zone } from "./engine";
import { gridGeometry, specFromRatios } from "./grid";

describe("text aligned to the grid", () => {
  it("keeps flowing lines on the rows and inside the measure", () => {
    const geom = gridGeometry(specFromRatios(6, "classic", 1 / 6, "square", "square"));
    const zone: Zone = { c: 0, r: 0, w: 2, h: 6 };
    const text = "А не Это нам должны на завтрак дать А ужинали мы и ещё одна длинная строка";
    const lines = alignText(zone, geom, text, "display", "scale");
    const measure = geom.spanW(zone.c, zone.w) - CELL_PAD * 2;
    const rowInner = geom.rowH - CELL_PAD * 2;
    assert.ok(lines.length > 1);
    assert.equal(lines[0].text, "А");
    assert.ok(lines.slice(1).some((line) => line.text.includes(" ")));
    for (const [index, line] of lines.entries()) {
      assert.equal(line.left, (geom.colX[zone.c] ?? 0) + CELL_PAD);
      assert.equal(line.top, (geom.rowY[zone.r + index] ?? 0) + CELL_PAD);
      assert.equal(line.width, measure);
      assert.ok(Math.floor(line.font * 1.15) <= rowInner + 0.5);
      assert.ok(Array.from(line.text).length * line.font * 0.78 <= measure + 0.5, line.text);
    }
  });

  it("uses at most one line per row", () => {
    const geom = gridGeometry(specFromRatios(8, "optical", 1 / 4, "square"));
    const zone: Zone = { c: 1, r: 2, w: 3, h: 4 };
    const lines = alignText(zone, geom, "one two three four five six seven eight nine ten eleven twelve", "text");
    assert.ok(lines.length <= zone.h);
    assert.ok(lines.length > 1);
  });
});
