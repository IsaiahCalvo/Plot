import json, sys
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
im = Image.open(sys.argv[1]); dev = json.load(open(sys.argv[2])); out = sys.argv[3]
S = 5; sm = im.resize((im.width // S, im.height // S)); d = ImageDraw.Draw(sm)
col = {'NDEB': (0, 200, 255), 'AD400': (255, 0, 255), 'GWE': (0, 255, 0), 'WHUB': (255, 255, 0), 'DPRP': (0, 0, 255), '1DR': (255, 128, 0), 'NODE': (128, 0, 255), 'SVR': (0, 0, 0)}
for n, v in enumerate(dev):
    x, y = v['x'] / S, v['y'] / S; c = col.get(v['kind'], (255, 0, 0))
    d.ellipse((x - 14, y - 14, x + 14, y + 14), outline=c, width=3)
    d.text((x + 15, y - 18), f"{n}:{v['kind'][:2]}" + ('' if v['tag'] else '?'), fill=c)
w, h = sm.size
for qi, (x0, y0) in enumerate([(0, 0), (w // 2 - 100, 0), (0, h // 2 - 100), (w // 2 - 100, h // 2 - 100)]):
    sm.crop((x0, y0, x0 + w // 2 + 100, y0 + h // 2 + 100)).save(f'{out}-{qi}.png')
