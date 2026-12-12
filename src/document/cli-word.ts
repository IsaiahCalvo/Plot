/**
 * One word of a command Plot prints for you to paste: a job, closet or room name with a space (or a shell sign) goes in
 * double quotes, so the pasted line still reads it as one word. A plain name stays bare. Blind test 6 job 03 round 3:
 * the network cable hint printed `plot cable edit Galaxy L345 A1 --by others`, and the pasted line failed.
 */
export function cliWord(text: string): string {
  return /[\s,"'()&|;<>$`*?]/.test(text) ? `"${text.replace(/(["\\$`])/g, "\\$1")}"` : text;
}
