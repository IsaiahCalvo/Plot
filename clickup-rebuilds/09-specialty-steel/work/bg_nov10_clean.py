# Specialty Steel plant plan (phone photo of the owner's printed evacuation map): take the paper tone off.
# In: plans/plant-plan-clean.jpg (2225 x 2601). Out: same size. Removed: wrinkle shadows and grey paper cast,
# the clip shadow above the plan, the grey strip under it, paper specks. Kept as the print has them: walls,
# room names, machine blocks and their numbers, route arrows, stars, numbered boxes. Nothing is drawn.
import numpy as np, cv2, sys
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
g=np.array(Image.open(src).convert('L'))
H,W=g.shape
# mild unsharp mask: the photo is soft
bl=cv2.GaussianBlur(g,(0,0),2.2)
sh=np.clip(g.astype(np.float32)*1.9-bl.astype(np.float32)*0.9,0,255).astype(np.uint8)
# paper = where the neighbourhood is light (lightest machine fill reads 172-206, wrinkle shadow 215-247)
med=cv2.medianBlur(g,21)
paper=med>=211
out=sh.copy()
out[paper&(g>=198)]=255
# stretch what is left on paper so thin lines print black, not grey
lines=paper&(g<198)
out[lines]=np.clip((sh[lines].astype(np.float32)-40)*255/150,0,255).astype(np.uint8)
# specks on paper
d=((out<215)&paper).astype(np.uint8)
k,l,st,c=cv2.connectedComponentsWithStats(d,connectivity=8)
small=np.isin(l,np.nonzero(st[:,4]<=9)[0])&(l>0)
out[small]=255
# clip shadow above the plan, paper left of the Office box, strip under the plan
out[0:140,810:W]=255; out[0:150,0:125]=255; out[2574:H,:]=255
Image.fromarray(out).save(dst,quality=93)
print('paper share',round(float(paper.mean()),3),'specks',int((st[1:,4]<=9).sum()))
