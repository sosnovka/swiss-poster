import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrast } from "./color";
import { LAYOUTS, PALETTES, composeDesign } from "./design";

describe("poster system", () => {
  it("keeps ink readable on every palette", () => {
    for (const palette of PALETTES) {
      assert.ok(contrast(palette.ink, palette.paper) >= 4.5, palette.name);
      assert.ok(contrast(palette.mute, palette.paper) >= 4.5, `${palette.name} mute`);
      assert.ok(contrast(palette.onAccent, palette.accent) >= 4.5, `${palette.name} accent`);
      assert.ok(contrast(palette.onInk, palette.ink) >= 4.5, `${palette.name} reverse`);
      assert.notEqual(palette.accent, palette.paper);
      assert.notEqual(palette.ink, palette.paper);
    }
  });

  it("is stable and eventually uses every layout", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(composeDesign(42))), JSON.parse(JSON.stringify(composeDesign(42))));
    const seen = new Set<string>();
    for (let seed = 1; seed < 500; seed += 1) seen.add(composeDesign(seed).layout);
    assert.deepEqual([...seen].sort(), [...LAYOUTS].sort());
  });
});
