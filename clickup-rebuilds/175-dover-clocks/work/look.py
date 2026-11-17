"""Print what ic.sh needs to judge the set: check and issue results, BOM rows, cable totals; render pages at 60 dpi.
usage: python3 -I look.py <out dir holding check.json, issue.json, bom.json, cable.json, set.pdf>"""
import json, re, sys
import pymupdf

o = sys.argv[1]
t = json.load(open(f"{o}/typicals.json")).get("result", {})
print("typicals pass", t.get("pass"), t.get("failing"))
c = json.load(open(f"{o}/check.json"))
ck = c.get("result", {}).get("checks", {})
print("job check", c.get("result", {}).get("ok"), {k: v.get("failing", False) for k, v in ck.items() if not v.get("ok")})
i = json.load(open(f"{o}/issue.json"))
print("warnings", json.dumps(i.get("result", {}).get("warnings"))[:3000])
for g in json.load(open(f"{o}/bom.json"))["result"].get("groups", []):
    print("==", g.get("heading"))
    for r in g["rows"]:
        print("  ", " | ".join(str(v) for v in r["cells"].values() if v not in ("", None)))
runs = {}
for g in json.load(open(f"{o}/cable.json"))["result"]["groups"]:
    for r in g["rows"]:
        m = re.match(r"([\d.]+)", r["cells"].get("Length", ""))
        if m:
            runs.setdefault(r["cells"]["Cable"], []).append(float(m.group(1)))
for code, v in runs.items():
    print("cable", code, len(v), "runs", round(sum(v)), "ft, average", round(sum(v) / len(v)), "ft, longest", max(v))
d = pymupdf.open(f"{o}/set.pdf")
print("pages", len(d))
for n, p in enumerate(d, 1):
    p.get_pixmap(dpi=60).save(f"{o}/p{n:02d}.png")
