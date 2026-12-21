# Survey's zoom feel, copied into Plot

`zoomGlide.js` and `elasticEdges.js` are Survey's own files
(`src/utils/` in the Survey repo), copied byte for byte (KAL-966). Survey
holds the one copy of how zoom glides and how it stretches past its limits,
so a change made there reaches Plot, Walkthru and Survey alike.

- Never edit the `.js` files here. Change them in Survey, then copy them in:
  `node scripts/sync-survey-feel.mjs ../Survey`.
- `manifest.json` records Survey's commit and each file's SHA-256. The test
  `test/survey-feel-mirror.test.ts` fails when a file here differs from it.
- A nightly GitHub job (`.github/workflows/survey-feel-sync.yml`) copies
  Survey's newest files, runs Plot's checks and opens a pull request.
- The `.d.ts` files are Plot's: types for the parts Plot uses.
- `src/sheet/zoom-glide.ts` is the one place Plot reads these files.
