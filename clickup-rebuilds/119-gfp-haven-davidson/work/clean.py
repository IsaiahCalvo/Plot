# Haven at Davidson site plan picture (xref 8) as placed on the design page; camera and IDF spots from the symbols.
import pymupdf as f, json
d=f.open('../originals/design.pdf'); p=d[0]; R=f.Rect(324,466,2107,975)
n=f.open(); q=n.new_page(width=R.width,height=R.height)
pix=f.Pixmap(d,8)
if pix.alpha: pix=f.Pixmap(pix,0)
q.insert_image(q.rect,pixmap=pix); n.save('plan.pdf'); n[0].get_pixmap(dpi=40).save('plan.png')
cams={'C-1-01':((945.5,575.5),270,'CB63-TE'),'C-1-02':((1667.8,576.5),45,'CH63-E'),'C-1-03':((1667.8,837.0),135,'CH63-E'),'C-1-04':((828.5,845.5),225,'CH63-E'),
 'C-1-05':((936.5,704.5),90,'CD53-E'),'C-1-06':((1134.5,713.5),90,'CD53-E'),'C-1-07':((1568.5,736.0),270,'CD53-E'),'C-1-08':((1950.5,760.5),90,'CY63-E')}
idf={'Guest/Clubhouse IDF':(908,720),'Building A IDF':(1041,586),'Building D IDF':(1639,694),'Back Building IDF':(1923,758)}
J=lambda pt:[round(pt[0]-R.x0,1),round(pt[1]-R.y0,1)]
json.dump({'cams':{k:dict(pt=J(v[0]),heading=v[1],model=v[2]) for k,v in cams.items()},'idf':{k:J(v) for k,v in idf.items()},'w':R.width,'h':R.height},open('spots.json','w'),indent=1)
