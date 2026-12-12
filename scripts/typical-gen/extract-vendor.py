"""Build EDC's vendor stencil art (makers' own Visio stencils) into one bundle per maker.

    python3 scripts/typical-gen/extract-vendor.py <downloads dir> <art dir> [maker ...] [--check <dir>]

<downloads dir>/<maker>/ holds the maker's stencil archive named in
scripts/typical-gen/vendor-sources/<maker>.json ("archive"; a .zip of .vssx/.vss
files, or the stencil files themselves). The downloads are not kept in the repo.

The result is written to <art dir>/<maker>.json (format "plot-vendor-art/1"). The art
dir is normally the repo's vendor-art/ folder: the bundles are kept in this private
repo for EDC's own drawings (Isaiah, 2026-10-02) and loaded at run time from there, or
from the folder named by PLOT_VENDOR_ART (src/node/vendor-art.ts). The downloads stay
out of the repo; the source lists say which master is which view and which models
share a look. Each look is the maker's drawing at the maker's true scale (the
masters are drawn 1 in = `scale` in on the page); see vendor_build.py for how EMF art
becomes line work, and docs/ui/build-v3/stencils/vendor-import.md. Makers' logos and
wordmarks are removed on the way (vendor_logos.py, the "logos" list in each source file;
per-look "dropIn" boxes for the rest).

With --check <dir>, a side-by-side PNG per look (maker's picture above or left, line
work below or right, same scale) is written there for review.
"""
import json
import subprocess
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from vendor_build import master_view, xhtml_pages  # noqa: E402
from vendor_names import master_names  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / "scripts/typical-gen/vendor-sources"
FORMAT = "plot-vendor-art/1"


def stencil_pages(src: Path, cfg, stencil: str):
    """{master name: vss2xhtml page} for one stencil file, unzipping and rendering as needed."""
    work = src / "work"
    work.mkdir(parents=True, exist_ok=True)
    f = work / stencil
    if not f.exists():
        arch = src / cfg["archive"]
        if arch.suffix.lower() == ".zip":
            with zipfile.ZipFile(arch) as z:
                hit = [n for n in z.namelist() if n.split("/")[-1] == stencil]
                if not hit:
                    raise SystemExit(f"{stencil} not in {arch}")
                f.write_bytes(z.read(hit[0]))
        else:
            f = src / stencil
    xh = work / (stencil + ".xhtml")
    if not xh.exists():
        with open(xh, "wb") as out:
            subprocess.run(["vss2xhtml", str(f)], stdout=out, stderr=subprocess.DEVNULL, check=True)
    pages = xhtml_pages(xh)
    names = master_names(f, work)
    if len(names) != len(pages):
        raise SystemExit(f"{stencil}: {len(names)} masters but {len(pages)} pages")
    return dict(zip(names, pages))


def build_look(maker, cfg, look, pages, cache, check, logos_found=None):
    views = {}
    for vname, master in look["views"].items():
        if master not in pages:
            raise SystemExit(f"{maker}/{look['id']}: no master {master!r}")
        v, stats = master_view(pages[master], cache, scale=look.get("scale", cfg.get("scale", 10)),
                               drop=(look.get("dropIn") or {}).get(vname), rel=look.get("rel"),
                               speck=look.get("speck", 0.09), logos=cfg.get("logos"), found=logos_found,
                               text=look.get("text", cfg.get("text", {}).get(look["kind"], cfg.get("text", {}).get("*", False))))
        if v is None:
            raise SystemExit(f"{maker}/{look['id']} {vname}: no line work")
        if stats and max(stats) > 0.03:
            print(f"  ! {look['id']} {vname}: picture aspect off by {max(stats):.3f}")
        views[vname] = v
        if check:
            from vendor_check import side_by_side
            for attempt in range(3):  # Inkscape now and then writes nothing when several run at once
                try:
                    side_by_side(pages[master], v, cache, check / f"{maker}--{look['id']}--{vname}.png",
                                 scale=look.get("scale", cfg.get("scale", 10)))
                    break
                except Exception as e:  # noqa: BLE001
                    if attempt == 2:
                        print(f"  ! {look['id']} {vname}: no check image ({e})")
    first = next(iter(views.values()))["size"]
    pub = look.get("published") or {"w": first[0], "h": first[1]}
    front = views.get("front", {}).get("size")
    if front and look.get("published") and abs(front[0] - pub["w"]) > 0.03 * pub["w"] + 0.1:
        print(f"  ! {look['id']}: front is {front[0]} in wide, published {pub['w']} in")
    models = [{"model": m["model"], "name": m["name"], "published": m.get("published", pub)} for m in look["models"]]
    return {
        "id": f"{maker}/{look['id']}", "maker": cfg["makerName"],
        "model": " / ".join(m["model"] for m in models), "name": look["name"], "kind": look["kind"],
        "method": "vector",
        "source": {"url": cfg["url"], "note": f"{cfg['archive']} > {look['stencil']} > "
                   + "; ".join(f"{k}: {v}" for k, v in look["views"].items())},
        "published": pub, "views": views, "models": models,
    }


def main():
    args = sys.argv[1:]
    check = None
    if "--check" in args:
        i = args.index("--check")
        check = Path(args[i + 1])
        check.mkdir(parents=True, exist_ok=True)
        args = args[:i] + args[i + 2:]
    only = None
    if "--only" in args:  # trial run of a few looks: checks only, the bundle is left alone
        i = args.index("--only")
        only = set(args[i + 1].split(","))
        args = args[:i] + args[i + 2:]
    src, out, wanted = Path(args[0]), Path(args[1]), set(args[2:])
    out.mkdir(parents=True, exist_ok=True)
    for f in sorted(SOURCES.glob("*.json")):
        cfg = json.loads(f.read_text())
        maker = cfg["maker"]
        if wanted and maker not in wanted:
            continue
        cache = src / maker / "cache"
        pages_by = {}
        stencils = []
        for look in cfg["looks"]:
            if only and look["id"] not in only:
                continue
            st = look["stencil"]
            if st not in pages_by:
                pages_by[st] = stencil_pages(src / maker, cfg, st)
            found = []
            stencils.append(build_look(maker, cfg, look, pages_by[st], cache, check, found))
            print(f"  {stencils[-1]['id']:<58} {len(stencils[-1]['views'])} views, {len(look['models'])} models"
                  + (f", logos dropped: {', '.join(sorted(set(found)))}" if found else ""))
        if only:
            continue
        bundle = {"format": FORMAT, "maker": maker, "makerName": cfg["makerName"], "license": cfg["license"],
                  "source": cfg["url"], "stencils": stencils}
        (out / f"{maker}.json").write_text(json.dumps(bundle, separators=(",", ":")))
        print(f"wrote {out / (maker + '.json')} ({len(stencils)} looks)")


if __name__ == "__main__":
    main()
