import { it } from "node:test";
import assert from "node:assert/strict";
import { composeDesign } from "./design";
import { LAYOUT_NAMES, STYLES } from "./edition";
import { FAMILIES, GRAPHIC_PAGES, plate } from "./prints";
import { FORMAT_IDS } from "./sheet";
import { typeset } from "./setting";
import { posterSvg } from "./poster-svg";
import { structureText } from "./summarize";
import { CONCERT, MARKET } from "./samples";

it("renders every plate in every layout and format with finite geometry", () => {
  const copy = structureText(MARKET, 42);
  for (const format of FORMAT_IDS)
    for (const layout of LAYOUT_NAMES)
      for (const [i, family] of FAMILIES.entries()) {
        const design = composeDesign(
          i + 1,
          i % 2 ? { columns: 3, rows: 6 } : { columns: 12, rows: 16 },
          0,
          format,
        );
        design.edition = {
          ...design.edition,
          family,
          layout,
          style: STYLES[i % STYLES.length],
        };
        const svg = posterSvg(design, copy);
        assert.doesNotMatch(svg, /NaN|Infinity|undefined|(?:width|height)="-/);
        assert.match(svg, /<text /);
        const geom = design.composition.geom;
        assert.ok(geom.rowY.at(-1)! + geom.rowH <= geom.height + 0.1);
      }
});

it("fits whole words within the allotted measure and height", () => {
  const headline = "Übergrößen Zürich WILLIAM internationalisation 2026";
  for (const w of [76, 188, 601])
    for (const h of [48, 146, 551]) {
      const svg = typeset({ x: 0, y: 0, w, h }, headline, 250, "#000", {
        display: true,
      });
      const lines = [
        ...svg.matchAll(
          /<text .*?y="([\d.]+)".*?font-size="([\d.]+)".*?textLength="([\d.]+)".*?>(.*?)<\/text>/g,
        ),
      ];
      assert.equal(lines.map((match) => match[4]).join(" "), headline);
      for (const [, baseline, size, length] of lines) {
        assert.ok(+length <= w + 0.01);
        assert.ok(+baseline + 0.23 * +size <= h + 0.01);
      }
    }
});
it("escapes pasted markup in the preview and SVG", () => {
  const copy = structureText(MARKET, 2);
  copy.headline = '<script>alert(1)</script> & "';
  const svg = posterSvg(composeDesign(42), copy);
  assert.doesNotMatch(svg, /<script/i);
  assert.match(svg, /&lt;script&gt;/);
});

it("offers four complete pages of distinct reproducible graphics", () => {
  assert.deepEqual(
    GRAPHIC_PAGES.map((page) => page.length),
    [16, 16, 16, 16],
  );
  assert.deepEqual(GRAPHIC_PAGES.flat(), FAMILIES);
  assert.equal(new Set(FAMILIES).size, 64);
  const { palette } = composeDesign(42);
  for (const density of [4, 9, 26]) {
    const prints = FAMILIES.map((family) => {
      const settings = { family, density, rotation: 0, variant: 42 };
      const svg = plate(settings, palette);
      assert.match(svg, /<(circle|ellipse|path) /);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
      assert.equal(svg, plate(settings, palette));
      return svg;
    });
    assert.equal(new Set(prints).size, 64);
  }
});

it("subdivides an eight-column grid into equal concert captions with aligned baselines", () => {
  for (const format of FORMAT_IDS) {
    const d = composeDesign(42, { columns: 8 }, 0, format);
    d.edition.layout = "Bleed";
    const svg = posterSvg(d, structureText(CONCERT, 42));
    const rules = [
      ...svg.matchAll(
        /<rect x="([^"]+)" y="[^"]+" width="([^"]+)" height="2"/g,
      ),
    ];
    assert.equal(rules.length, 3);
    const width = (d.composition.geom.innerW - 2 * d.spec.gutter) / 3;
    for (const [i, [, x, w]] of rules.entries()) {
      assert.ok(Math.abs(+w - width) < 0.01);
      assert.ok(
        Math.abs(+x - d.spec.margins.left - i * (width + d.spec.gutter)) < 0.01,
      );
    }
    for (const labels of [
      ["Tonhalle Zürich", "24. Oktober 1968", "Werke von"],
      ["Grosser Saal", "Donnerstag, 20 Uhr", "Bartók, Berg, Webern"],
    ]) {
      const lines = [
        ...svg.matchAll(
          /<text x="[^"]+" y="([^"]+)".*?font-size="([^"]+)".*?>(.*?)<\/text>/g,
        ),
      ].filter((match) => labels.includes(match[3]));
      assert.equal(lines.length, 3);
      assert.equal(new Set(lines.map((line) => line[1])).size, 1);
      assert.equal(new Set(lines.map((line) => line[2])).size, 1);
    }
  }
});

it("keeps one size per caption role across layouts, including wrapped text", () => {
  const copy = structureText(CONCERT, 42);
  copy.sections[1].heading = "Donnerstag, 24. Oktober 1968";
  copy.sections[2].body = "Béla Bartók, Alban Berg und Anton Webern";
  for (const format of FORMAT_IDS)
    for (const layout of LAYOUT_NAMES) {
      const design = composeDesign(42, { columns: 4 }, 0, format);
      design.edition.layout = layout;
      const svg = posterSvg(design, copy);
      const captions = svg
        .split('<g data-role="captions">')[1]
        .split("</g>")[0];
      assert.ok(captions.length > 0);
      for (const weight of [400, 700]) {
        const sizes = [
          ...captions.matchAll(/font-weight="(\d+)" font-size="([\d.]+)"/g),
        ]
          .filter((m) => +m[1] === weight)
          .map((m) => m[2]);
        assert.ok(
          new Set(sizes).size <= 1,
          format + " " + layout + " " + weight,
        );
      }
    }
});
