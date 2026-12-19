#!/usr/bin/env python3
"""Save a maker's manual that is a web page (not a PDF) into the downloads folder.

    python3 .claude/skills/plot-new-system/scripts/fetch_html_doc.py <url> <downloads dir> [--name algo-8301] [--no-images]

Writes <dir>/<name>.md (the page's text, headings kept as #, lists as -, tables as rows
with |) and <dir>/<name>-images/ (every picture in the article: wiring diagrams,
terminal photos), then prints one JSON line: the files, the headings, and the image
names with their alt text. Look at the images with your image viewer; read the .md
for terminal names and ratings. Refuses a folder inside a git repo: makers' documents
never go in Plot. Python's standard library only.
"""
import argparse
import json
import os
import re
import ssl
import subprocess
import sys
import urllib.request
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

SKIP = {"script", "style", "noscript", "svg", "nav", "footer", "header", "form", "button"}
BLOCK = {"p", "div", "section", "article", "br", "tr", "li", "h1", "h2", "h3", "h4", "h5", "h6", "pre", "table", "ul", "ol"}
AGENT = "Mozilla/5.0 (Plot document fetch)"


class Page(HTMLParser):
    """Text with headings, list items and table rows; image sources with alt text."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.images, self.headings, self.skip, self.cell = [], [], [], 0, False
        self.heading = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in SKIP:
            self.skip += 1
        if self.skip:
            return
        if tag in BLOCK:
            self.out.append("\n")
        if re.fullmatch(r"h[1-6]", tag):
            self.out.append("#" * int(tag[1]) + " ")
            self.heading = []
        elif tag == "li":
            self.out.append("- ")
        elif tag in ("td", "th"):
            self.out.append(" | ")
        elif tag == "img":
            src = a.get("src") or a.get("data-src") or ""
            if src and not src.startswith("data:"):
                self.images.append((src, (a.get("alt") or "").strip()))
                self.out.append(f"[image {len(self.images)}: {(a.get('alt') or '').strip()}]")

    def handle_endtag(self, tag):
        if tag in SKIP and self.skip:
            self.skip -= 1
            return
        if self.skip:
            return
        if re.fullmatch(r"h[1-6]", tag) and self.heading is not None:
            self.headings.append(" ".join("".join(self.heading).split()))
            self.heading = None
        if tag in BLOCK:
            self.out.append("\n")

    def handle_data(self, data):
        if self.skip:
            return
        self.out.append(data)
        if self.heading is not None:
            self.heading.append(data)

    def text(self):
        lines = [" ".join(line.split()) for line in "".join(self.out).split("\n")]
        return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip() + "\n"


def context():
    ca = os.environ.get("SSL_CERT_FILE") or os.environ.get("REQUESTS_CA_BUNDLE")
    return ssl.create_default_context(cafile=ca) if ca and Path(ca).exists() else ssl.create_default_context()


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=60, context=context()) as r:
        return r.read(), r.headers.get_content_type(), r.headers.get_content_charset() or "utf-8"


def in_git(d: Path):
    r = subprocess.run(["git", "-C", str(d), "rev-parse", "--is-inside-work-tree"], capture_output=True, text=True)
    return r.returncode == 0


def fail(msg):
    print(json.dumps({"ok": False, "error": msg}))
    sys.exit(1)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("url")
    ap.add_argument("dir")
    ap.add_argument("--name", help="file name without extension (default: the page's last path part)")
    ap.add_argument("--no-images", action="store_true")
    a = ap.parse_args()
    out = Path(a.dir).expanduser()
    out.mkdir(parents=True, exist_ok=True)
    if in_git(out):
        fail(f"{out} is inside a git repo; makers' documents stay outside it")
    try:
        body, kind, charset = get(a.url)
    except Exception as e:  # noqa: BLE001
        fail(f"The download failed ({e}). The site may block scripts; save the page by hand into {out}")
    if kind == "application/pdf" or body[:5] == b"%PDF-":
        fail("That link is a PDF. Use fetch_doc.sh for it.")
    if "html" not in kind:
        fail(f"That link is not a web page (it is {kind}).")
    page = Page()
    page.feed(body.decode(charset, errors="replace"))
    name = a.name or re.sub(r"[^A-Za-z0-9._-]+", "-", Path(urlparse(a.url).path).name or urlparse(a.url).netloc).strip("-") or "page"
    md = out / f"{name}.md"
    text = page.text()
    if len(text) < 200:
        fail("The page has almost no text. It may need a login or build itself with script; open it in a browser and save it by hand.")
    md.write_text(f"Source: {a.url}\n\n{text}")
    saved = []
    if not a.no_images and page.images:
        folder = out / f"{name}-images"
        folder.mkdir(exist_ok=True)
        for i, (src, alt) in enumerate(page.images, 1):
            url = urljoin(a.url, src)
            ext = Path(urlparse(url).path).suffix.lower() or ".img"
            path = folder / f"{i:02d}{ext if len(ext) <= 5 else '.img'}"
            try:
                data, _k, _c = get(url)
                path.write_bytes(data)
                saved.append({"file": str(path), "alt": alt, "url": url})
            except Exception as e:  # noqa: BLE001
                saved.append({"file": None, "alt": alt, "url": url, "error": str(e)})
    print(json.dumps({"ok": True, "text": str(md), "chars": len(text), "headings": page.headings[:60], "images": saved}))


if __name__ == "__main__":
    main()
