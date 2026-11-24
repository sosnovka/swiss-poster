import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alignText } from "./cells";
import type { Zone } from "./engine";
import { gridGeometry, specFromRatios } from "./grid";

describe("text blocks on the grid", () => {
  it("keeps a paragraph as one block snapped to the zone", () => {
    const geom = gridGeometry(specFromRatios(6, "classic", 1 / 6, "square", "square"));
    const zone: Zone = { c: 0, r: 1, w: 2, h: 4 };
    const text = "Align everything to a grid you could redraw from memory";
    const blocks = alignText(zone, geom, text, "text");
    assert.equal(blocks.length, 1);
    const block = blocks[0];
    assert.equal(block.left, geom.colX[zone.c]);
    assert.equal(block.top, geom.rowY[zone.r]);
    assert.equal(block.width, geom.spanW(zone.c, zone.w));
    assert.ok(block.text.includes("everything"));
    assert.ok(block.leading >= 1.3);
    assert.ok(block.height > geom.rowH);
  });

  it("splits a scaled headline into a word and a following block", () => {
    const geom = gridGeometry(specFromRatios(8, "optical", 1 / 4, "square"));
    const zone: Zone = { c: 0, r: 0, w: 4, h: 4 };
    const blocks = alignText(zone, geom, "A poster is an argument you can cross a street", "display", "scale");
    assert.equal(blocks.length, 2);
    assert.equal(blocks[0].text, "A");
    assert.ok(blocks[1].text.startsWith("poster"));
    assert.equal(blocks[1].top, geom.rowY[zone.r + 2]);
  });

  it("sets the rest of a cropped headline below the letters", () => {
    const geom = gridGeometry(specFromRatios(8, "optical", 1 / 4, "square"));
    const zone: Zone = { c: 0, r: 0, w: 4, h: 6 };
    const blocks = alignText(zone, geom, "Form follows the grid", "display", "scale", true);
    assert.equal(blocks[0].text, "Form");
    assert.equal(blocks[0].crop, true);
    assert.equal(blocks.length, 2);
    assert.equal(blocks[1].text, "follows the grid");
    assert.ok(blocks[1].top >= blocks[0].top + blocks[0].font * 0.72);
  });
});
