"""Render sheet-sketch.html for visual check. Throwaway."""
import os
import subprocess
import time
from pathlib import Path

ROOT = Path(r"C:\Users\icalvo\Projects\Plot\prototype")
OUT = ROOT / "ref"


def find_chrome():
    candidates = [
        Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
        Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"),
        Path(os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe")),
        Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
    ]
    for p in candidates:
        if p.exists():
            return p
    raise SystemExit("No Chrome/Edge found")


def shot(browser, url, dest, width, height):
    if dest.exists():
        dest.unlink()
    cmd = [
        str(browser),
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--force-device-scale-factor=1",
        f"--window-size={width},{height}",
        f"--screenshot={dest}",
        url,
    ]
    subprocess.run(cmd, check=True)
    print("wrote", dest.name, dest.stat().st_size)


def main():
    browser = find_chrome()
    server = subprocess.Popen(
        ["python", "-m", "http.server", "8766"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(0.5)
    try:
        shot(browser, "http://127.0.0.1:8766/sheet-sketch.html", OUT / "plot-sheet-verify.png", 1920, 1080)
        shot(
            browser,
            "http://127.0.0.1:8766/sheet-sketch.html?title=1",
            OUT / "plot-title-flat-verify.png",
            2300,
            360,
        )
    finally:
        server.terminate()


if __name__ == "__main__":
    main()
