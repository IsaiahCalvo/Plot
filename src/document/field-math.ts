/**
 * What he types in a right-panel number field, read into paper inches.
 *
 * The fields show paper inches, so a plain number is paper inches, as before.
 * A length with a foot or inch mark is the building, read the way a tape reads
 * (12', 12'6", 12' 6 1/2", 12'-6", 6", 1/2") and put on paper through the
 * Sheet's Drawing Scale, the same scale the Distance pill uses. Simple math
 * works on top (20+2, 10*3, 12'6"/2, (4+2)*3), as in Rayon's and AutoCAD's
 * number fields. Anything else comes back as a sentence, never as a silent drop.
 */

export type FieldRead = { ok: true; value: number } | { ok: false; why: string };

const NUM = String.raw`\d+(?:\.\d+)?|\.\d+`;
const FRACTION = String.raw`(\d+)\s*\/\s*(\d+)`;
// Feet, then optional inches (whole or decimal, optional fraction, or a bare fraction).
const FEET = new RegExp(
  String.raw`(${NUM})\s*(?:'|ft\b)(?:(?:-|\s*)(?:(${NUM})(?:\s+${FRACTION})?|${FRACTION})\s*(?:"|in\b)?)?`,
  "gi",
);
const INCHES = new RegExp(String.raw`(?:(${NUM})(?:\s+${FRACTION})?|${FRACTION})\s*(?:"|in\b)`, "gi");
const MIXED = new RegExp(String.raw`(\d+)\s+${FRACTION}`, "g");

function frac(a?: string, b?: string): number {
  return a !== undefined && b !== undefined && Number(b) !== 0 ? Number(a) / Number(b) : 0;
}

/** A small expression reader: + - * / and brackets over plain numbers. */
function evaluate(text: string): number | null {
  const tokens = text.match(/\d+(?:\.\d+)?|\.\d+|[-+*/()]|\S/g) ?? [];
  let at = 0;
  const peek = (): string | undefined => tokens[at];
  const factor = (): number | null => {
    const token = tokens[at++];
    if (token === "-") {
      const inner = factor();
      return inner === null ? null : -inner;
    }
    if (token === "+") return factor();
    if (token === "(") {
      const inner = sum();
      return tokens[at++] === ")" ? inner : null;
    }
    return token !== undefined && /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(token) ? Number(token) : null;
  };
  const product = (): number | null => {
    let left = factor();
    while (left !== null && (peek() === "*" || peek() === "/")) {
      const op = tokens[at++];
      const right = factor();
      if (right === null) return null;
      left = op === "*" ? left * right : right === 0 ? Number.NaN : left / right;
    }
    return left;
  };
  const sum = (): number | null => {
    let left = product();
    while (left !== null && (peek() === "+" || peek() === "-")) {
      const op = tokens[at++];
      const right = product();
      if (right === null) return null;
      left = op === "+" ? left + right : left - right;
    }
    return left;
  };
  const value = sum();
  return at === tokens.length ? value : null;
}

/**
 * `scale` is paper inches per building inch, or null when the Sheet has no
 * Drawing Scale yet.
 */
export function readFieldLength(raw: string, scale: number | null): FieldRead {
  const text = raw.trim().replace(/[×x]/g, "*").replace(/÷/g, "/").replace(/[′’]/g, "'").replace(/[″”]/g, '"');
  if (!text) {
    return { ok: false, why: "Type a number" };
  }
  let needsScale = false;
  const onPaper = (buildingIn: number): string => {
    if (scale && scale > 0) return String(buildingIn * scale);
    return String(buildingIn);
  };
  let plain = text.replace(FEET, (_m, ft: string, inch?: string, fa?: string, fb?: string, ba?: string, bb?: string) => {
    needsScale = true;
    return ` ${onPaper(Number(ft) * 12 + Number(inch ?? 0) + frac(fa, fb) + frac(ba, bb))} `;
  });
  plain = plain.replace(INCHES, (_m, whole?: string, fa?: string, fb?: string, ba?: string, bb?: string) => ` ${onPaper(Number(whole ?? 0) + frac(fa, fb) + frac(ba, bb))} `);
  plain = plain.replace(MIXED, (_m, whole: string, a: string, b: string) => ` ${Number(whole) + frac(a, b)} `);
  if (needsScale && !(scale && scale > 0)) {
    return { ok: false, why: "This Sheet has no Drawing Scale yet, so Plot can't turn feet into paper inches. Type paper inches" };
  }
  const value = evaluate(plain);
  if (value === null) {
    return { ok: false, why: `Plot can't read “${raw.trim()}”. Type inches, a length like 12'6", or math like 20+2` };
  }
  if (!Number.isFinite(value)) {
    return { ok: false, why: "That divides by zero" };
  }
  return { ok: true, value };
}
