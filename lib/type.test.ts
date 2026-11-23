import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TYPE_ROLES, chooseTypeSize } from "./type";

describe("type scale", () => {
  it("uses only the sizes of that role", () => {
    for (const role of Object.keys(TYPE_ROLES) as Array<keyof typeof TYPE_ROLES>) {
      const size = chooseTypeSize(role, 400, 200, "A short line", 1.2);
      assert.ok(TYPE_ROLES[role].includes(size as never), `${role} ${size}`);
    }
  });

  it("picks the largest step that fits a short headline", () => {
    assert.equal(chooseTypeSize("display", 600, 300, "Trams", 1.15), 84);
  });

  it("drops to the smallest step when the field is tight", () => {
    assert.equal(chooseTypeSize("display", 80, 40, "Trams arrive on a two-minute headway after seven", 1.15), 48);
  });
});
