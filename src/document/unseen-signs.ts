/**
 * Signs nobody sees that come along with words copied from Word, PowerPoint, a web page or a file's
 * properties (KAL-1016): soft hyphens, zero-width spaces, left-to-right marks. On the page they show as
 * nothing or as a small box, in the PDF as a stray hyphen, and a Tag that holds one matches no other Tag.
 */
// eslint-disable-next-line no-control-regex
const NOTHING = /[\u0000-\u0008\u000e-\u001f\u007f-\u0084\u0086-\u009f\u00ad\u2060-\u2064\ufeff\ufff9-\ufffb]/g;
/** Thai, Lao, Burmese and Khmer have no spaces between words: this sign says where a line may break. */
const WORD_END = /\u200b/g;
const NEEDS_WORD_END = /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff]/;
/** These say which way words run. Beside Hebrew or Arabic they do a job, so there they stay. */
const DIRECTION = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const FROM_RIGHT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
/** Word's own line and paragraph breaks. */
const BREAKS = /[\v\f\u0085\u2028\u2029]/g;
// eslint-disable-next-line no-control-regex
const ANY = /[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2028\u2029\u2060-\u2069\ufeff\ufff9-\ufffb\v\f]/;

/** The words with only what shows. `lineBreak` stands for Word's breaks: a table's row takes a space. */
export function onlyWhatShows(text: string, lineBreak = "\n"): string {
  if (!ANY.test(text)) return text;
  let seen = text.replace(/\r\n?/g, "\n").replace(BREAKS, lineBreak).replace(NOTHING, "");
  if (!NEEDS_WORD_END.test(seen)) seen = seen.replace(WORD_END, "");
  return FROM_RIGHT.test(seen) ? seen : seen.replace(DIRECTION, "");
}
