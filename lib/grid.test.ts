import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FORMATS, SHEET_W } from "./sheet";
import { gridGeometry, specFromRatios } from "./grid";

describe("modular grid", () => {
  it("fills the page with unequal margins, columns, and gutters", () => {
    const spec = specFromRatios(8, "classic", 1 / 4, "square");
    const geom = gridGeometry(spec);
    const { left, top, right, bottom } = geom.spec.margins;
    assert.ok(bottom > top);
    assert.notEqual(left, right);
    assert.notEqual(top, bottom);
    const span = geom.spanW(0, 8);
    assert.ok(Math.abs(span - (SHEET_W - left - right)) < 0.6);
    assert.ok(geom.colW > 20);
    const last = geom.colX[7] + geom.colW;
    assert.ok(Math.abs(last - (SHEET_W - right)) < 0.6);
  });

  it("builds nearly square modules from a margin scheme and a gutter ratio", () => {
    const spec = specFromRatios(8, "classic", 1 / 4, "square");
    const geom = gridGeometry(spec);
    assert.ok(Math.abs(geom.rowH / geom.colW - 1) < 0.2);
    assert.ok(geom.colX[1] - (geom.colX[0] + geom.colW) === spec.gutter || Math.abs(geom.colX[1] - geom.colX[0] - geom.colW - spec.gutter) < 0.01);
  });

  it("fits a square sheet without collapsing the columns", () => {
    const spec = specFromRatios(6, "classic", 1 / 6, "square", "square");
    const geom = gridGeometry(spec);
    assert.equal(geom.width, FORMATS.square.width);
    assert.equal(geom.height, FORMATS.square.height);
    assert.ok(geom.innerW > 200);
    assert.ok(geom.innerH > 200);
    assert.ok(geom.colW > 28);
    assert.ok(geom.rowH > 16);
  });
});
