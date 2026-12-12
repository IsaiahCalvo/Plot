# Library plan: the two stacked plan pictures from the design page, no markup; spots read off the design page by eye at 200 dpi.
import pymupdf as f, json
d=f.open('../originals/design.pdf'); p=d[0]; R=f.Rect(310,113,885,612)
n=f.open(); q=n.new_page(width=R.width,height=R.height)
for x in (4,5):
    b=[k for k in p.get_image_info(xrefs=True) if k['xref']==x][0]['bbox']
    pix=f.Pixmap(d,x)
    if pix.alpha: pix=f.Pixmap(pix,0)
    q.insert_image(f.Rect(b[0]-R.x0,b[1]-R.y0,b[2]-R.x0,b[3]-R.y0),pixmap=pix)
n.save('plan.pdf'); n[0].get_pixmap(dpi=50).save('plan.png')
S={'D-1-01':(744.8,267.5),'D-1-02':(713.5,212.4),'D-1-03':(648.7,204.5),'D-1-04':(648.3,261.7),'GW-1-01':(679.3,236.9),'GW-1-02':(672.8,217.4),'ACP':(717.8,242.3),'MDF':(503.5,137)}
json.dump({k:[round(a-R.x0,1),round(b-R.y0,1)] for k,(a,b) in S.items()}|{'w':R.width,'h':R.height},open('spots.json','w'),indent=1)
