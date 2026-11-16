import json, re, subprocess, numpy as np, pymupdf as fitz
from PIL import Image
spk=json.load(open('/tmp/claude-0/sr/spk-clean.json'))
R={0:(81.8912,173.1166,1331.2585,1067.0499),1:(81.8912,173.9133,1331.2585,1066.2532),2:(81.8912,173.9133,1331.2585,1066.2532)}
imgs={p:Image.open(f'/tmp/claude-0/sr/clean{p}.png') for p in range(3)}
NUM=re.compile(r'^([A-Z]-?\d{2,3}[A-Z]?|\d{3}[A-Z]?|[A-Z]\d{2}[A-Z]?)$')
for i,s in enumerate(spk):
    x0,y0,x1,y1=R[s['page']]; im=imgs[s['page']]
    cx=(s['px']-x0)/(x1-x0)*im.width; cy=(s['py']-y0)/(y1-y0)*im.height
    s['rx'],s['ry']=cx,cy
    W,H=320,260
    box=(int(cx-W),int(cy-H),int(cx+W),int(cy+H))
    crop=im.crop(box).resize((4*W,4*H))
    crop.save('/tmp/claude-0/sr/w.png')
    out=subprocess.run(['tesseract','/tmp/claude-0/sr/w.png','-','--psm','11','tsv'],capture_output=True,text=True).stdout
    words=[]
    for ln in out.splitlines()[1:]:
        f=ln.split('\t')
        if len(f)<12 or not f[11].strip() or float(f[10])<40: continue
        x=int(f[6])/2+int(f[8])/4; y=int(f[7])/2+int(f[9])/4  # crop px*... -> crop coords /2? fix below
        words.append((f[11].strip(), int(f[6])/4+box[0], int(f[7])/4+box[1], int(f[8])/4, int(f[9])/4))
    s['words']=words
    print(i, s['page'], s['model'], ' '.join(w[0] for w in words)[:160], flush=True)
json.dump(spk,open('/tmp/claude-0/sr/spk-words.json','w'))
