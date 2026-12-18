# Raster

[Open the public studio](https://sosnovka.github.io/swiss-poster/)

Compose Swiss posters from writing in your browser. Choose one of 64 vector graphics across four pages, adjust its density, angle and scale, and set the text in 14 modular layouts. Six previews show alternative posters. Lock individual settings to carry them through Randomize.

The Text tab accepts plain writing or Markdown. Use a single # heading for an exact headline and ## headings for sections. Prose is summarized locally. Each layout selects supporting copy to fit its space. Echo crops a second impression of the initial while keeping the reading copy intact.

Use **R** to randomize, **Space** to change colors, **G** for the construction grid, and **Cmd/Ctrl Z** to undo. The draft stays in local browser storage.

Save PNG renders the textured sheet at double resolution. Save SVG downloads editable vector artwork and a separate grid. Allow multiple downloads if the browser asks. SVG uses Helvetica with Arial fallback and leaves out the surface texture.

## Development

Run `npm ci` and `npm run dev`, then open http://127.0.0.1:3847. Run `npm test` and `npm run lint` to check changes.

For GitHub Pages, run `PAGES_BUILD=1 npm run build`. Publish the contents of `out/` including an empty `.nojekyll` file on the `gh-pages` branch.
