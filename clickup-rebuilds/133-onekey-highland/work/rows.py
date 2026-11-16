# Job 133 Gateway Commons Highland: spots from the site plan picture (30 dpi PNG px -> page pt x2.4 -> Viewport in).
import json
def at(px,py):
    X,Y=px*2.4,py*2.4
    return [round(-0.149+X*0.017759,3), round(-1.066+Y*0.017759,3)]
rows=[]
bl={1:(128,212),2:(230,318),3:(387,470),4:(488,575)}
for b,(x0,x1) in bl.items():
    w=x1-x0
    for i,(fx,y) in enumerate([(0.25,300),(0.75,300),(0.25,400),(0.75,400),(0.25,480),(0.75,480)]):
        rows.append({"block":"i-PRO WV-U2540LA","sheet":"B01","at":at(x0+fx*w,y),"location":f"Building {b}, parking level / common corridor (field locate)"})
rows.append({"block":"i-PRO WV-U2540LA","sheet":"B01","at":at(678,178),"location":"Clubhouse, interior"})
for p,loc in [((330,140),"North parking lot, Building 2 corner"),((110,545),"Southwest corner, Building 1 at Route 9W"),((590,545),"Southeast corner, Building 4 at Route 9W")]:
    rows.append({"block":"i-PRO WV-U65301-Z1","sheet":"B01","at":at(*p),"location":loc})
rows.append({"block":"i-PRO WV-S1536LA","sheet":"B01","at":at(712,222),"location":"Roberto Ave entry gate, plate capture"})
for b,(x0,x1) in bl.items():
    rows.append({"block":"CR","sheet":"B01","at":at((x0+x1)/2,522),"location":f"Building {b} main entry (owner-supplied pre-electrified lock)","typical":"A1"})
rows.append({"block":"CR","sheet":"B01","at":at(668,186),"location":"Clubhouse entry (owner-supplied pre-electrified lock)","typical":"A1"})
rows.append({"block":"IC","sheet":"B01","at":at(690,186),"location":"Package room door, Aiphone IX-DV, remote release via intercom","typical":"A23"})
rows.append({"block":"IC","sheet":"B01","at":at(660,170),"location":"Main entrance station, Aiphone IXG-DM7-HIDA (surface box)"})
json.dump(rows,open('/mnt/project-files/clickup-rebuilds/133-onekey-highland/work/rows.json','w'),indent=1)
print(len(rows))
