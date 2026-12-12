"""Master names of a Visio stencil, in the order vss2xhtml writes their pages (extract-vendor.py)."""
import re
import subprocess
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

V = "{http://schemas.microsoft.com/office/visio/2012/main}"


def master_names(f: Path, work: Path):
    if f.suffix.lower() in (".vssx", ".vsdx", ".vstx"):
        with zipfile.ZipFile(f) as z:
            root = ET.fromstring(z.read("visio/masters/masters.xml"))
        return [m.get("NameU") or m.get("Name") for m in root.iter(f"{V}Master")]
    # binary .vss: libvisio's vss2raw lists each master page as it opens
    raw = work / (f.name + ".raw.txt")
    if not raw.exists():
        with open(raw, "wb") as out:
            subprocess.run(["vss2raw", str(f)], stdout=out, stderr=subprocess.DEVNULL, check=True)
    names = []
    for line in raw.read_text(errors="replace").splitlines():
        m = re.search(r"startPage\((.*)\)", line)
        if m:
            nm = re.search(r"draw:name: ([^,)]*)", m.group(1))
            names.append(nm.group(1).strip() if nm else f"page {len(names) + 1}")
    return names
