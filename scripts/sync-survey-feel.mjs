// Survey's zoom feel (the zoom glide and the stretch past the zoom limits)
// and the suite colour and motion file (src/styles/suite-tokens.css),
// mirrored byte for byte into src/vendor/survey-feel/ (KAL-966). Survey holds
// the one copy; a fix made there reaches Plot through this mirror.
//
// Run from the Plot root:
//   node scripts/sync-survey-feel.mjs ../Survey            copy Survey's files in, rewrite the manifest
//   node scripts/sync-survey-feel.mjs ../Survey --only=settings,suiteIcons
//                                                          copy only the files whose name starts so; the rest stay
//   node scripts/sync-survey-feel.mjs --check ../Survey    fail when Survey has moved on from the mirror
//   node scripts/sync-survey-feel.mjs --verify-only        fail when the mirror differs from its manifest
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
export const MIRROR_ROOT = path.join(REPO_ROOT, "src/vendor/survey-feel");
/** Survey files copied in. Each imports nothing but another mirrored file or a package Plot has, so the copy runs as it is. */
export const FILES = Object.freeze(["src/utils/zoomGlide.js", "src/utils/elasticEdges.js", "src/utils/pickClearOfBars.js", "src/utils/panMomentum.js", "src/utils/userColors.js", "src/utils/failureWords.js", "src/home/accountName.js", "src/utils/kalvoeSharedAuthStorage.js", "src/utils/kalvoeAccounts.js", "src/utils/focusRingSource.js", "src/utils/eraserLook.js", "src/utils/inkSmoothing.js", "src/utils/paperOverlays.js", "src/utils/thinLines.js", "src/utils/pageGrid.js", "src/utils/darkPages.js", "src/utils/uniformStroke.js", "src/utils/textAlignGrid.js", "src/utils/annotationSize.js", "src/utils/squareSnap.js", "src/utils/calloutBend.js", "src/components/TextAlignGrid.css", "src/styles/suite-tokens.css", "src/utils/suiteIcons.js", "src/utils/motion.js", "src/tabs/tabStripGlide.js", "src/sidebar/railFootFlip.js", "src/home/projectNameRules.js", "src/projectAccess/projectAccess.js", "src/utils/searchText.js", "src/projectItems/projectItems.js", "src/projectItems/projectActivity.js", "src/library/libraryModel.js", "src/library/libraryStore.js", "src/teamPlus/teamCsv.js", "src/home/inviteSendSummary.js", "src/utils/serverReachable.js", "src/utils/quickOfflineAuth.js", "src/utils/signedInRequestGuard.js", "src/utils/shapeReader.js", "src/utils/holdToShape.js", "src/utils/heldShapeAdjust.js", "src/home/newImport.js", "src/home/newImport.css", "src/utils/brandLogos.js", "src/utils/listContextMenu.js", "src/utils/nativeContextMenuGuard.js", "src/home/saveToDrive.js", "src/home/saveToDrive.css", "src/home/signInTab.js", "src/home/keptLists.js", "src/home/fileBrowser.js", "src/home/fileBrowser.css", "src/utils/sampleMorph.js", "src/utils/iconMorph.js", "src/utils/areaToolGlyphs.js", "src/mobile/tabSlide.js", "src/utils/signInClock.js", "src/utils/keyboardLetters.js", "src/utils/secondStep.js", "src/utils/passkeyHandOver.js", "src/utils/humanCheck.js", "src/home/settingsSections.js", "src/home/settingsSearch.js", "src/home/settingsWindow.js", "src/home/settingsWindow.css", "src/home/settingsConnected.js", "src/home/settingsSecurity.js", "src/home/settingsSync.js"]);
/** These keep Survey's folders in the mirror, because one imports another by its place. */
const NESTED = new Set(["src/utils/motion.js", "src/tabs/tabStripGlide.js", "src/sidebar/railFootFlip.js", "src/home/projectNameRules.js", "src/projectAccess/projectAccess.js", "src/utils/searchText.js", "src/projectItems/projectItems.js", "src/projectItems/projectActivity.js", "src/library/libraryModel.js", "src/library/libraryStore.js", "src/teamPlus/teamCsv.js", "src/home/inviteSendSummary.js", "src/utils/shapeReader.js", "src/utils/holdToShape.js", "src/utils/heldShapeAdjust.js", "src/utils/listContextMenu.js", "src/utils/nativeContextMenuGuard.js", "src/utils/sampleMorph.js", "src/utils/iconMorph.js", "src/utils/areaToolGlyphs.js", "src/mobile/tabSlide.js", "src/home/settingsSections.js", "src/home/settingsSearch.js", "src/home/settingsWindow.js", "src/home/settingsWindow.css", "src/home/settingsConnected.js", "src/home/settingsSecurity.js", "src/home/settingsSync.js"]);

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const mirrorPath = (file) => path.join(MIRROR_ROOT, NESTED.has(file) ? path.relative("src", file) : path.basename(file));
/** Packages a mirrored file may import: Plot has them too. */
const PACKAGES = new Set(["@supabase/auth-js"]);
/** True when every module a file imports is mirrored where the import looks for it. */
const importsMirrored = (file, text) =>
  [...text.matchAll(/^\s*import\s[^"']*["']([^"']+)["']/gm)].every(([, from]) => PACKAGES.has(from) || (NESTED.has(file) && NESTED.has(path.posix.join(path.posix.dirname(file), from)))) && !/\bimport\(|\brequire\(/.test(text);

function surveyCommit(surveyRoot) {
  try {
    return execFileSync("git", ["-C", surveyRoot, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

function readSurvey(surveyRoot, wanted = FILES) {
  return wanted.map((file) => {
    const full = path.join(surveyRoot, file);
    if (!existsSync(full)) throw new Error(`Survey has no ${file}`);
    const bytes = readFileSync(full);
    if (!importsMirrored(file, bytes.toString("utf8"))) {
      throw new Error(`${file} imports another module now; teach scripts/sync-survey-feel.mjs to follow it`);
    }
    return { file, bytes };
  });
}

export function readManifest() {
  return JSON.parse(readFileSync(path.join(MIRROR_ROOT, "manifest.json"), "utf8"));
}

/** The mirror's files that differ from the manifest (empty when they match). */
export function verifyMirror() {
  const manifest = readManifest();
  const bad = [];
  for (const file of FILES) {
    const want = manifest.files?.[file];
    const full = mirrorPath(file);
    if (!want || !existsSync(full) || sha256(readFileSync(full)) !== want) bad.push(file);
  }
  return bad;
}

function main(argv) {
  const args = argv.filter((a) => !a.startsWith("--"));
  if (argv.includes("--verify-only")) {
    const bad = verifyMirror();
    if (bad.length) {
      console.error(`The Survey feel mirror differs from its manifest: ${bad.join(", ")}. Run node scripts/sync-survey-feel.mjs ../Survey instead of editing it.`);
      process.exit(1);
    }
    console.log("The Survey feel mirror matches its manifest.");
    return;
  }
  const surveyRoot = path.resolve(args[0] ?? "../Survey");
  const only = argv.find((a) => a.startsWith("--only="))?.slice("--only=".length).split(",").filter(Boolean);
  const files = readSurvey(surveyRoot, only ? FILES.filter((file) => only.some((name) => path.basename(file).startsWith(name))) : FILES);
  if (argv.includes("--check")) {
    const manifest = readManifest();
    const moved = files.filter(({ file, bytes }) => manifest.files?.[file] !== sha256(bytes)).map(({ file }) => file);
    if (moved.length) {
      console.error(`Survey changed ${moved.join(", ")} since the mirror was copied. Run node scripts/sync-survey-feel.mjs ${args[0] ?? "../Survey"}.`);
      process.exit(1);
    }
    console.log("The Survey feel mirror matches Survey.");
    return;
  }
  // A part copied on its own leaves every other file at the commit it came from.
  const before = only ? readManifest() : null;
  const manifest = { surveyCommit: before?.surveyCommit ?? surveyCommit(surveyRoot), files: {} };
  for (const file of before ? FILES : []) if (before.files[file]) manifest.files[file] = before.files[file];
  for (const { file, bytes } of files) {
    mkdirSync(path.dirname(mirrorPath(file)), { recursive: true });
    writeFileSync(mirrorPath(file), bytes);
    manifest.files[file] = sha256(bytes);
  }
  writeFileSync(path.join(MIRROR_ROOT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Copied ${files.length} files from Survey ${manifest.surveyCommit.slice(0, 7)}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main(process.argv.slice(2));
