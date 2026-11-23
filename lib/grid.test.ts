import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SHEET_W } from "./sheet";
import { gridGeometry, specFromRatios } from "./grid";

describe("modular grid", () => {
  it("fills the page with margin, columns, and gutters", () => {
    const geom = gridGeometry({ columns: 8, rows: 12, gutter: 16, margin: 48 });
    const span = geom.spanW(0, 8);
    assert.ok(Math.abs(span - (SHEET_W - 96)) < 0.6);
    assert.ok(geom.colW > 20);
    assert.ok(geom.spec.gutter > 0);
    const last = geom.colX[7] + geom.colW;
    assert.ok(Math.abs(last - (SHEET_W - 48)) < 0.6);
  });

  it("builds nearly square modules from a margin and a gutter ratio", () => {
    const spec = specFromRatios(8, 1 / 12, 1 / 4, "square");
    const geom = gridGeometry(spec);
    assert.ok(Math.abs(geom.rowH / geom.colW - 1) < 0.2);
    assert.ok(geom.colX[1] - (geom.colX[0] + geom.colW) === spec.gutter || Math.abs(geom.colX[1] - geom.colX[0] - geom.colW - spec.gutter) < 0.01);
  });
});
