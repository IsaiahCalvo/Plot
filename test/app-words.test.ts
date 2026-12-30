import { describe, expect, it } from "vitest";
import { appWords } from "../src/document/app-words.ts";

// A check's line ends in the command that mends it. In the app nobody can type that (KAL-1016).
const LINES: readonly (readonly [string, string])[] = [
  ['MDF\'s gear takes 50U. Pick a bigger rack: plot closet wall <job> "MDF" --rack auto (or a size), or hide a box it does not need.', "MDF's gear takes 50U. Pick a bigger rack, or hide a box it does not need."],
  ['Type the measured length: plot device set <job> C-1 --cableLength 250. Or pin the two plans together at a spot they share, and Plot measures it: plot sheet line-up <job> <sheet> --at x,y --to <sheet> --to-at x,y.', "Type the measured length. Or pin the two plans together at a spot they share, and Plot measures it."],
  ["AC-1 is an AC12 at its door, but no cable takes it home: give it its CAT6, plot device set <job> AC-1 --cable A1, and land it on the closet's switch.", "AC-1 is an AC12 at its door, but no cable takes it home: give it its CAT6, and land it on the closet's switch."],
  ['Drop an ACP there (plot panel place <job> "IDF (north)"), or let ACP-1 take every door (plot panel set <job> ACP-1 --doors any).', "Drop an ACP there, or let ACP-1 take every door."],
  ["Send cameras here from their card, or with plot device set --closet.", "Send cameras here from their card."],
  ["Set S-1 to Type L2. It does not need an 18/2. plot device set <job> S-1 --typical L2", "Set S-1 to Type L2. It does not need an 18/2."],
  ["Make it fiber (OM4): plot riser backbone edit <job> --from \"MDF\" --to \"IDF 1.2\" --cables N1. If the owner links these closets, mark it theirs (--existing on --cables N1).", "Make it fiber (OM4). If the owner links these closets, mark it theirs."],
];

describe("a check's words in the app", () => {
  it.each(LINES)("%s", (said, shown) => expect(appWords(said)).toBe(shown));

  it("leaves every other line as it is", () => {
    for (const line of ["Saved the plot plan", "Plot can't read that file", "Moved C-1 (2 in)", ""]) expect(appWords(line)).toBe(line);
  });

  it("never empties a line", () => expect(appWords("plot labor rates lists them.")).not.toBe(""));
});
