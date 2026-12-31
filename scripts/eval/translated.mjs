/**
 * What Chrome's "Translate this page" does to a page: each run of words is swapped for `<font><font>words</font></font>`,
 * and again whenever the page writes new ones. `mark` is put after each run, so a translated word that finds its way
 * into the job shows. Fields, drawings (SVG) and anything marked translate="no" are left alone, as Chrome leaves them.
 */
export const TRANSLATE = (mark) => {
  const SKIP = "script,style,noscript,textarea,input,select,svg,canvas,code,[contenteditable],[translate=no],.notranslate";
  const one = (text) => {
    const at = text.parentElement;
    if (!at || at.tagName === "FONT" || !/\p{L}{2}/u.test(text.data) || at.closest(SKIP)) return;
    const outer = document.createElement("font"), inner = document.createElement("font");
    outer.dir = inner.dir = "auto";
    outer.style.verticalAlign = inner.style.verticalAlign = "inherit";
    inner.textContent = text.data.trimEnd() + mark;
    outer.append(inner);
    text.replaceWith(outer);
  };
  const all = (root) => { if (root.nodeType === 3) return one(root); const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found = []; while (walk.nextNode()) found.push(walk.currentNode); found.forEach(one); };
  const go = () => {
    document.documentElement.classList.add("translated-ltr");
    all(document.body);
    let due = new Set();
    new MutationObserver((changes) => {
      const first = !due.size;
      for (const change of changes) for (const node of change.type === "characterData" ? [change.target] : change.addedNodes) due.add(node);
      if (first && due.size) setTimeout(() => { const now = due; due = new Set(); for (const node of now) if (node.isConnected) all(node); }, 30);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.body) go(); else addEventListener("DOMContentLoaded", go);
};
