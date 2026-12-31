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

## Accented Latin, Greek and Cyrillic

`Sans` and its bold and italic cuts are Liberation Sans (OFL, `../LIBERATION-LICENSE.txt`),
which has Arial's widths. The desk sets words in Arial, so these letters print as
wide as they stand on screen, and a line breaks in the same place in both. They come
first in the order; `SansBold`, `SansItalic` and `SansBoldItalic` print where the page
font is bold, italic or both. `widths.ts`
holds each letter's width for `print-text.ts`. All of them, and their coverage,
come from `scripts/sans-unicode-fonts.py`.

## Every other script

`Latin`, `Symbols2`, `Symbols`, `Math`, `Hebrew`, `Thai`, `Arabic`,
`Devanagari` (all Noto Sans, OFL) and `CJK` (Droid Sans Fallback, Apache 2.0)
are Survey's own export fonts (`src/assets/fonts` in the Survey repo, where
`scripts/build-export-unicode-fonts.mjs` makes them and its README says why
each one), compressed with zlib and given a coverage table here. A change goes
into Survey first, then here.

- A line with a Chinese or Korean letter that Noto Sans JP lacks takes all its
  Chinese, Japanese and Korean letters from Droid Sans Fallback, so one word
  never mixes two faces.
- Hebrew, Thai, Arabic and Devanagari are shaped: their marks and dots are
  glyphs of their own, put over the letter by `placedGlyphs` in
  `pdf-unicode.ts`. Devanagari needs `regenerator-runtime`.
- Arabic and Hebrew are ordered by bidi-js, from the left, as the desk's text is.
- Still not covered: Armenian, Georgian, Khmer, Myanmar and other scripts. They
  print "?" and the Issue window names them.
