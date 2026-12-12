# PDF fallback fonts

The PDF writer loads these fonts on first use and includes only the glyphs the PDF uses.

The sources are Noto Sans JP and Noto Emoji from Google Fonts at
[ea38d571](https://github.com/google/fonts/tree/ea38d571f5afd617cab890d5e86377c75ced3e99/ofl).
The bundled files use weight 400, generated with FontTools varLib.instancer
and compressed with zlib. The coverage table holds the fonts' cmap ranges.
The accompanying OFL files give the terms for each font.

Both files are saved with every glyph padded to 4 bytes (FontTools
`glyf.padding = 4`). The PDF writer's subsetter writes short `loca` offsets,
which only hold even lengths, so an odd-length glyph cut the next one short and
it drew blank (#694, Dec 6). `test/issue-pdf-unicode-694.test.ts` checks every
embedded fallback glyph has a shape.
