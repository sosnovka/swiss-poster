import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrast } from "./color";
import { generatePalette, hslToHex, paletteIsUsable } from "./palette";

describe("palette generator", () => {
  it("turns pure red from hsl", () => {
    assert.equal(hslToHex({ h: 0, s: 100, l: 50 }), "#FF0000");
  });

  it("keeps a readable five-color harmony for many seeds", () => {
    const accents = new Set<string>();
    const names = new Set<string>();
    for (let seed = 1; seed <= 80; seed += 1) {
      const palette = generatePalette(seed);
      assert.equal(palette.swatches.length, 5, palette.name);
      assert.ok(paletteIsUsable(palette), palette.name);
      assert.ok(contrast(palette.accent, palette.paper) >= 2.2, palette.name);
      accents.add(palette.accent);
      names.add(palette.name.split(" ")[0] ?? "");
    }
    assert.ok(accents.size >= 20, `only ${accents.size} accents`);
    assert.ok(names.size >= 4);
  });
});
