# Survey's zoom and pan feel and suite colours, copied into Plot

`zoomGlide.js`, `elasticEdges.js` and `panMomentum.js` are Survey's own
files (`src/utils/` in the Survey repo), copied byte for byte (KAL-966).
Survey holds the one copy of how zoom glides, how it stretches past its
limits and how a pan flick coasts to rest, so a change made there reaches
Plot, Walkthru and Survey alike.

`eraserLook.js` (Survey's `src/utils/`) holds the eraser's cursor and the
band its drag leaves. `src/sheet/erase-look.ts` draws them in Plot.

`inkSmoothing.js` (Survey's `src/utils/`) turns a Pen stroke's samples into a
smooth curve. `src/document/ink-steady.ts` calls it.

`utils/shapeReader.js`, `utils/holdToShape.js` and `utils/heldShapeAdjust.js` (Survey's
`src/utils/`) turn a Pen stroke you hold at its end into a clean shape: what it reads as,
when the Pen rests, and the drag after (KAL-1062). `src/document/ink-shape.ts` calls them.

`utils/sampleMorph.js`, with `utils/iconMorph.js` and `utils/areaToolGlyphs.js` (Survey's `src/utils/`),
turns one small drawing into the next: an ending into another, a solid line into dashes, a Basic pen
into Pressure (KAL-1064). `src/shell/sample-glide.ts` plays it after a pick.

`userColors.js` (Survey's `src/utils/`) and `accountName.js` (Survey's
`src/home/`) are Home's shared rules: the colour of a person's chip and the
name the account menu shows. `src/shell/home.ts` reads them.

`kalvoeSharedAuthStorage.js` (Survey's `src/utils/`) writes and reads the
sign-in Survey, Walkthru and Plot share on kalvoe.com (the chunked
`kv_sb_auth` cookies). `src/suite/kalvoe-shared-auth-storage.ts` reads it
with Plot's own old key, `plot.suite.auth`.

`kalvoeAccounts.js` (Survey's `src/utils/`) says who signs in on the one Kal
Voe page, accounts.kalvoe.com, and builds its address and the way back
(KAL-1057). `openSignIn` in `src/suite/suite-main.ts` uses it.

`secondStep.js` (Survey's `src/utils/`) says whether a saved sign-in still waits for the
code from the authenticator app: until then nobody is signed in (KAL-1086).
`src/suite/suite-account.ts` asks it. `passkeyHandOver.js` brings a passkey sign-in from
accounts.kalvoe.com back to the desktop app, locked. `src/suite/passkey.ts` uses it.
`humanCheck.js` runs the "are you a person?" check in a frame of accounts.kalvoe.com/check,
only when the sign-in server asks for it. `checked` in `src/suite/suite-account.ts` puts
every call the server guards through it.

`railFootFlip.js` (Survey's `src/sidebar/`) moves the left rail's foot to its
place under an open panel and back. `src/shell/rail-foot.ts` runs it.

`focusRingSource.js` (Survey's `src/utils/`) decides when the keyboard focus
ring shows. `src/shell/focus-ring-source.ts` starts it.

`paperOverlays.js`, `thinLines.js`, `pageGrid.js`, `darkPages.js` and `uniformStroke.js` (Survey's
`src/utils/`) are the View card's Paper, Lines, Grid and Dark. `src/shell/view-looks.ts`
is the one place Plot reads them, and `src/styles/view-looks.css` draws them on a Page.

`serverReachable.js` and `quickOfflineAuth.js` (Survey's `src/utils/`) know when the
Kal Voe server can't be reached, tell when it answers again, and keep an old sign-in
from holding every request for 30 seconds. `signedInRequestGuard.js` stops a read from
going out signed out while a sign-in is saved here. `src/suite/server-watch.ts` holds Plot's one watch.

`failureWords.js` (Survey's `src/utils/`) turns a raw error into plain words: what
failed, whose fault it is and what to do. `src/shell/load-failure.ts` puts every
error message through it.

`keyboardLetters.js` (Survey's `src/utils/`) makes a key's letter and its place on a US keyboard agree before any
handler reads them (`src/shell/keyboards.ts` puts it in), so shortcuts work on every keyboard. `signInClock.js` keeps a
sign-in alive on a computer whose clock is wrong (`src/suite/suite-account.ts`).

`squareSnap.js` (Survey's `src/utils/`) settles a Rectangle, an Ellipse or a Cloud on a
true square or circle when its sides come close, and lets go as the pull goes on
(KAL-1061). `src/sheet/square-snap.ts` fits it to Plot's drawing and resizing.

`calloutBend.js` (Survey's `src/utils/`) says where a Callout's line bends and when that
bend follows the box (KAL-1069). `src/document/callout-bend.ts` turns it into Plot's inches.

`textAlignGrid.js` (Survey's `src/utils/`) and `TextAlignGrid.css` (its
`src/components/`) are the nine-spot text alignment card: its words, which rows can
do something, the arrow keys and the look. `src/shell/text-align-card.ts` draws it.

`annotationSize.js` (Survey's `src/utils/`) is the scale of the width and eraser sliders:
each round number is one even step of the track (KAL-1064). `src/document/line-weight.ts` uses it.

Home's projects and Library follow Survey's own rules, in the folders they have
there (KAL-1001): `home/projectNameRules.js` (what a project may be called),
`home/inviteSendSummary.js` (the words after an invite), `projectAccess/` (who may
do what), `projectItems/` (the other apps' files and Activity's sentences),
`teamPlus/teamCsv.js` (the team as a CSV file), `library/` (the shared Categories
and their offline store) and `utils/searchText.js` (how a search compares words).
`src/shell/home-project*.ts`, `home-team.ts` and `home-library-page.ts` read them.

`suite-tokens.css` is Survey's `src/styles/suite-tokens.css`: the suite's
greys, each app's accent and the motion times, made from the tables in
SUITE-RULES. `src/styles/tokens.css` loads it first and points Plot's own
names (`--desk`, `--accent`, `--motion-menu`, …) at its `--kv-*` values.

`newImport.css` and `newImport.js` are Survey's small New / Import window (KAL-1067).
`src/shell/home-import.ts` builds it with Plot's own one New document row;
`src/styles/home.css` gives Survey's colour names Plot's values there.

`saveToDrive.css` and `saveToDrive.js` are the one small window behind Save to
OneDrive and Save to Google Drive (KAL-1073). `src/shell/save-to-drive.ts` puts
it in Plot's dialog and talks to the drives; `src/styles/save-to-drive.css`
gives the colour names.

`fileBrowser.css`, `fileBrowser.js` and `keptLists.js` are the one window over
OneDrive, SharePoint and Google Drive, and the lists it keeps on the device
(KAL-1082). `src/shell/file-window.ts` puts it in Plot's dialog,
`src/suite/drive-source.ts` reads the drives, and `src/suite/file-lists.ts`
holds the lists of the account signed in.

`home/settingsSections.js`, `settingsSearch.js`, `settingsWindow.js`, `settingsWindow.css`,
`settingsConnected.js`, `settingsSecurity.js` and `settingsSync.js` (Survey's `src/home/`) are Settings
(KAL-1088): every section and setting with its name and search words, the search, the window with its list,
and the rows and words of Connected services, Sign-in and security and Sync. `src/shell/settings-window.ts`
puts them on Plot's page; each section's rows are in `src/shell/settings-<section>.ts`. A new setting goes in
Survey's `settingsSections.js` first, and its row in Plot wears `data-setting="<id>"`.

- Never edit the `.js` or `.css` files here. Change them in Survey, then copy them in:
  `node scripts/sync-survey-feel.mjs ../Survey`.
- `manifest.json` records Survey's commit and each file's SHA-256. The test
  `test/survey-feel-mirror.test.ts` fails when a file here differs from it.
- A nightly GitHub job (`.github/workflows/survey-feel-sync.yml`) copies
  Survey's newest files, runs Plot's checks and opens a pull request.
- The `.d.ts` files are Plot's: types for the parts Plot uses.
- `src/sheet/zoom-glide.ts` is the one place Plot reads the zoom files, and
  `src/sheet/pan-momentum.ts` the one place it reads `panMomentum.js`.
