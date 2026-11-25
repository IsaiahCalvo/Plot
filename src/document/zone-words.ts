/**
 * A zone typed as people write it, "Zone 9" or "Zone 9 Dock", is zone 9: the word "Zone" before a number is dropped,
 * so the Cable Schedule printed "Zone Zone 9 Speakers" (blind test 3, Simon & Schuster bug 3). "Zone A" keeps its words.
 */
export const plainZone = (text: string): string => text.trim().replace(/^zone\s+(?=\d)/i, "");

/** Each entry of a Zone list read plain: "Zone 9, Zone 8" is "9, 8". */
export const plainZoneList = (text: string): string => text.split(/([,;])/).map((piece) => (/^[,;]$/.test(piece) ? piece : piece.replace(/^(\s*)zone\s+(?=\d)/i, "$1"))).join("");
