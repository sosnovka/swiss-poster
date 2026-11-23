# Raster

Raster turns any writing into a short hierarchy and sets it as a Swiss International Style poster.

Paste text. The sheet is built as a kicker, a headline, a deck, numbered sections, a pull line, and a margin. **Randomize** composes a new grid, palette, texture, and a few shapes. When there is more than one shape, they differ in size and sit at opposite ends of the field. It can also choose a different edit of the same text. **Format** switches the sheet among portrait, square, and landscape. Square is the cover size, for a record sleeve or an album thumbnail. **New colors** deals another five-swatch harmony — analogous, complement, triad, split, or mono — without moving the grid. **Save SVG** writes two files: the poster, and the construction grid on its own, both the same size, so a vector editor can overlay them. Headlines can stack, change scale, or pick out one word in a second ink.

The posters follow the public discipline of the International Typographic Style: a modular grid, one grotesque, flush-left type, flat ink, primary color, and geometry that sits on the grid — circle, arc, bar, square, quarter-circle. Müller-Brockmann’s grid systems and the later Swiss poster tradition are the standard for that discipline.

## Run

```bash
npm install
npm run dev
```

The dev server listens on port 3847.

```bash
npm test
npm run lint
```

Save PNG and Print are in the job ticket. Text stays in the browser.

## How the edit works

Summaries are extractive. Lines are chosen and trimmed from the text you paste. They are not rewritten by a language model. Markdown headings and bullet lists are kept as the hierarchy when you already structured the note.
