"""Measure title-block layout in headless Chrome. Throwaway."""
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path

ROOT = Path(r"C:\Users\icalvo\Projects\Plot\prototype")
CHROME = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")
PORT = 9224


def rpc(ws_url, method, params=None, msg_id=1):
    # Prefer HTTP /json/runtime/evaluate if available; else websocket.
    raise NotImplementedError


def main():
    from PIL import Image

    for name in ("plot-sheet-verify.png", "plot-title-flat-verify.png", "plot-title-horizontal-final.png"):
        p = ROOT / "ref" / name
        if not p.exists():
            print("missing", name)
            continue
        im = Image.open(p)
        print(name, im.size, im.mode)

    proc = subprocess.Popen(
        [
            str(CHROME),
            "--headless=new",
            f"--remote-debugging-port={PORT}",
            "--disable-gpu",
            "http://127.0.0.1:8766/sheet-sketch.html?title=1&measure=1",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(1.2)
    try:
        tabs = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json").read())
        print("tabs", [(t.get("type"), t.get("url")) for t in tabs])
        ws = next(t["webSocketDebuggerUrl"] for t in tabs if t.get("type") == "page")
        print("ws", ws)
        import websocket

        sock = websocket.create_connection(ws, suppress_origin=True)
        sock.send(json.dumps({"id": 0, "method": "Page.enable"}))
        time.sleep(0.8)
        expr = "({title: document.title, measure: (document.getElementById('measure')||{}).textContent, err: window.__plotErr || null})"
        sock.send(json.dumps({
            "id": 1,
            "method": "Runtime.evaluate",
            "params": {"expression": expr, "returnByValue": True},
        }))
        while True:
            msg = json.loads(sock.recv())
            if msg.get("id") == 1:
                print(msg["result"]["result"].get("value"))
                break
        sock.close()
    finally:
        proc.terminate()


if __name__ == "__main__":
    # server assumed running; start one if needed
    server = subprocess.Popen(
        ["python", "-m", "http.server", "8766"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(0.4)
    try:
        main()
    finally:
        server.terminate()
