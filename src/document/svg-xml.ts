/**
 * A small XML reader for SVG import (svg-read.ts). It runs the same in the
 * browser, the `plot` command line and the tests, which have no DOMParser.
 * It keeps elements, attributes and text; it skips comments, the doctype and
 * processing instructions, and reads CDATA as text (a <style> block).
 */

export type XmlNode = {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  /** The text directly inside, joined (a <text> or <style>). */
  readonly text: string;
};

type Open = { name: string; attrs: Record<string, string>; children: XmlNode[]; text: string };

const ENTITIES: Readonly<Record<string, string>> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'", nbsp: " " };

export function decodeXmlText(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[body.toLowerCase()] ?? whole;
  });
}

/** The local name: `svg:path` reads as `path`. */
function localName(name: string): string {
  const colon = name.indexOf(":");
  return colon >= 0 && !name.startsWith("xml") ? name.slice(colon + 1) : name;
}

const ATTR = /([^\s=/>]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;

function readAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of source.matchAll(ATTR)) {
    const key = m[1]!;
    attrs[key.startsWith("xlink:") || key.startsWith("xml:") ? key : localName(key)] = decodeXmlText(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return attrs;
}

/** The root element, or throws plain words when the text is not XML. */
export function parseXml(source: string): XmlNode {
  const top: Open = { name: "#root", attrs: {}, children: [], text: "" };
  const stack: Open[] = [top];
  let i = 0;
  const close = (): void => {
    const done = stack.pop()!;
    stack[stack.length - 1]!.children.push({ name: done.name, attrs: done.attrs, children: done.children, text: done.text });
  };
  while (i < source.length) {
    const lt = source.indexOf("<", i);
    const end = lt < 0 ? source.length : lt;
    if (end > i) stack[stack.length - 1]!.text += decodeXmlText(source.slice(i, end));
    if (lt < 0) break;
    if (source.startsWith("<!--", lt)) {
      const stop = source.indexOf("-->", lt + 4);
      i = stop < 0 ? source.length : stop + 3;
    } else if (source.startsWith("<![CDATA[", lt)) {
      const stop = source.indexOf("]]>", lt + 9);
      stack[stack.length - 1]!.text += source.slice(lt + 9, stop < 0 ? source.length : stop);
      i = stop < 0 ? source.length : stop + 3;
    } else if (source.startsWith("<?", lt)) {
      const stop = source.indexOf("?>", lt + 2);
      i = stop < 0 ? source.length : stop + 2;
    } else if (source.startsWith("<!", lt)) {
      // A doctype may hold an internal subset in brackets.
      let depth = 0;
      let j = lt + 2;
      for (; j < source.length; j += 1) {
        const ch = source[j];
        if (ch === "[") depth += 1;
        else if (ch === "]") depth -= 1;
        else if (ch === ">" && depth <= 0) break;
      }
      i = j + 1;
    } else if (source[lt + 1] === "/") {
      const stop = source.indexOf(">", lt);
      if (stop < 0) throw new Error("The file ends inside a tag.");
      const name = localName(source.slice(lt + 2, stop).trim());
      if (stack.length > 1 && stack[stack.length - 1]!.name === name) close();
      else if (stack.some((open, index) => index > 0 && open.name === name)) {
        while (stack[stack.length - 1]!.name !== name) close();
        close();
      }
      i = stop + 1;
    } else {
      let j = lt + 1;
      let quote = "";
      for (; j < source.length; j += 1) {
        const ch = source[j]!;
        if (quote) {
          if (ch === quote) quote = "";
        } else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === ">") break;
      }
      if (j >= source.length) throw new Error("The file ends inside a tag.");
      const body = source.slice(lt + 1, j);
      const selfClosing = body.endsWith("/");
      const inner = selfClosing ? body.slice(0, -1) : body;
      const nameEnd = inner.search(/[\s/]|$/);
      const name = localName(inner.slice(0, nameEnd));
      if (!name) throw new Error("A tag has no name.");
      stack.push({ name, attrs: readAttrs(inner.slice(nameEnd)), children: [], text: "" });
      if (selfClosing) close();
      i = j + 1;
    }
  }
  while (stack.length > 1) close();
  const root = top.children.find((child) => child.name !== "#root");
  if (!root) throw new Error("The file holds no tags.");
  return root;
}
