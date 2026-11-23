import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MARKET, MANIFESTO, SQUARE } from "./samples";
import { structureText, trimPhrase } from "./summarize";

describe("trimPhrase", () => {
  it("keeps a grammatical lead", () => {
    assert.equal(
      trimPhrase(
        "The square at the end of the line still belongs to the people who wait there.",
        11,
      ),
      "The square at the end of the line",
    );
  });

  it("does not end on a preposition", () => {
    assert.equal(trimPhrase("What changed last spring is the ground.", 6), "What changed last spring");
  });

  it("keeps a short sentence without a period", () => {
    assert.equal(trimPhrase("Give the stop a roof.", 6), "Give the stop a roof");
  });

  it("cuts before a conjunction", () => {
    const title = trimPhrase(
      "A poster is an argument you can cross a street and still read.",
      11,
    );
    assert.equal(title, "A poster is an argument you can cross a street");
  });
});

describe("structureText", () => {
  it("returns a specimen for empty input", () => {
    const hierarchy = structureText("   ", 1);
    assert.equal(hierarchy.mode, "empty");
    assert.equal(hierarchy.headline, "Form follows the grid");
    assert.equal(hierarchy.sections.length, 3);
  });

  it("builds several levels from prose", () => {
    const hierarchy = structureText(SQUARE, 7);
    assert.equal(hierarchy.mode, "prose");
    assert.ok(hierarchy.headline.length > 0);
    assert.ok(hierarchy.headline.length < 80, hierarchy.headline);
    assert.ok(hierarchy.deck.length > 20, hierarchy.deck);
    assert.ok(hierarchy.sections.length >= 3, JSON.stringify(hierarchy.sections));
    for (const section of hierarchy.sections) {
      assert.ok(section.heading.length > 0);
      assert.doesNotMatch(section.heading, /\b(the|a|of|and|to|is)$/i);
    }
    assert.notEqual(hierarchy.headline.toLowerCase(), hierarchy.deck.toLowerCase());
  });

  it("changes the edit when the seed changes", () => {
    const headlines = new Set<string>();
    const sections = new Set<string>();
    for (let seed = 1; seed <= 16; seed += 1) {
      const hierarchy = structureText(SQUARE, seed);
      headlines.add(hierarchy.headline);
      sections.add(hierarchy.sections.map((section) => section.heading).join("|"));
    }
    assert.ok(headlines.size >= 2, [...headlines].join(" || "));
    assert.ok(sections.size >= 3, [...sections].join(" || "));
  });

  it("keeps authored headings", () => {
    const hierarchy = structureText(MARKET, 3);
    assert.equal(hierarchy.mode, "structured");
    assert.match(hierarchy.headline, /Night market/i);
    assert.ok(hierarchy.sections.some((section) => /heat/i.test(section.heading)));
    assert.ok(hierarchy.sections.some((section) => /queue/i.test(section.heading)));
    assert.ok(hierarchy.deck.length > 20);
  });

  it("summarizes a short manifesto without inventing copy", () => {
    const hierarchy = structureText(MANIFESTO, 4);
    assert.match(hierarchy.headline, /poster|typeface|grid|reader|margin|color|shape|ornament|message/i);
    const blob = `${hierarchy.headline} ${hierarchy.deck} ${hierarchy.sections
      .map((section) => `${section.heading} ${section.body}`)
      .join(" ")}`.toLowerCase();
    assert.ok(blob.includes("poster") || blob.includes("grid") || blob.includes("type"));
  });

  it("softens a shouted paragraph", () => {
    const hierarchy = structureText(
      "THE SQUARE KEEPS THE TRAM AND THE TREES EVEN WHEN THE WIND COMES OFF THE RIVER AND THE CLOCK RUNS FAST.",
      2,
    );
    assert.notEqual(hierarchy.headline, hierarchy.headline.toUpperCase());
    assert.match(hierarchy.headline, /^The /);
  });

  it("sets a single line as the headline", () => {
    const hierarchy = structureText("Keep the trees.", 9);
    assert.match(hierarchy.headline, /Keep the trees/i);
    assert.equal(hierarchy.kicker, "Note");
  });

  it("handles text without spaces", () => {
    const hierarchy = structureText(
      "雨のあと、駅前の広場はまだ濡れていた。人は屋根の下で路面電車を待っている。市は木を三本だけ残すと決めた。",
      5,
    );
    assert.ok(hierarchy.headline.length > 0);
    assert.ok(hierarchy.sections.length >= 1);
    assert.equal(hierarchy.unit, "characters");
  });

  it("marks a truncated excerpt", () => {
    const hierarchy = structureText(`${"City planning repeats itself. ".repeat(800)}`, 1);
    assert.equal(hierarchy.truncated, true);
    assert.ok(hierarchy.words > 100);
  });

  it("reads a bullet list as sections", () => {
    const hierarchy = structureText(
      `Field rules\n- Keep the chalk mark on the wall\n- Fold the queue under the awning\n- Give the last bowl away`,
      2,
    );
    assert.equal(hierarchy.mode, "structured");
    assert.ok(hierarchy.sections.length >= 3);
  });
});
