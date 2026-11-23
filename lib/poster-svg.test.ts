import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { composeDesign } from "./design";
import { gridSvg, posterSvg } from "./poster-svg";
import { structureText } from "./summarize";

describe("svg export", () => {
  it("writes a square sheet as vectors with editable type", () => {
    const design = composeDesign(7, undefined, 0, "square");
    const copy = structureText("A poster is an argument you can cross a street and still read.", 7);
    const svg = posterSvg(design, copy);
    assert.match(svg, /<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="720" height="720"/);
    assert.match(svg, /viewBox="0 0 720 720"/);
    assert.doesNotMatch(svg, /foreignObject|<image |<script/i);
    assert.match(svg, /<text /);
    assert.match(svg, /poster/i);
    assert.match(svg, /id="figures"/);
  });

  it("writes the construction grid as its own sheet", () => {
    const design = composeDesign(7, undefined, 0, "square");
    const svg = gridSvg(design);
    const { columns, rows } = design.spec;
    assert.match(svg, /viewBox="0 0 720 720"/);
    assert.match(svg, /id="grid"/);
    assert.equal((svg.match(/<rect /g) ?? []).length, columns * rows + 1);
    assert.doesNotMatch(svg, /<text /);
  });
  it("uses the landscape sheet", () => {
    const design = composeDesign(4, undefined, 0, "landscape");
    assert.equal(design.composition.geom.width, 1018);
    assert.equal(design.composition.geom.height, 720);
    assert.ok(design.composition.geom.innerW > design.composition.geom.innerH);
  });
});