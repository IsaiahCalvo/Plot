# Each design page: the plan picture's frame, every dome (Cross), panel (Triangle) and amp (WAP icon) inside it,
# matched to its nearest label; a dome with a TAP label within 0.8 in takes the tap Typical.
import json,math,re,sys
S=sys.argv[1]; W=sys.argv[2]
SITES={'demarest':('page3','212',False),'oldtappan':('page6','212',True),'boe':('page8','216',False)}
out={}
for site,(pg,img,rot) in SITES.items():
    d=json.load(open(f'{S}/{pg}.json'))
    I=[o for o in d if o['id']==img and o['img']][0]
    x0,x1=I['x']-I['w']/2,I['x']+I['w']/2; y0,y1=I['y']-I['h']/2,I['y']+I['h']/2
    inside=lambda o: x0<o['x']<x1 and y0<o['y']<y1
    def uv(o):
        u=(o['x']-x0)/I['w']; v=(y1-o['y'])/I['h']
        return [round(u,5),round(v,5)]
    icons={'dome':[o for o in d if o['master']=='5' and inside(o)],'panel':[o for o in d if o['master']=='2' and inside(o)],'amp':[o for o in d if o['master']=='9' and inside(o)]}
    labels={'dome':r'^INT-ANT-\d+$','panel':r'^INT-PAN-ANT-\d+$','amp':r'^WP-\d+$'}
    taps=[o for o in d if o['text']=='TAP' and inside(o)]
    devs=[]
    for k,pat in labels.items():
        L=[o for o in d if re.match(pat,o['text']) and inside(o)]
        if k=='amp' or not L: pairs=[(l,l) for l in L]
        else:
            from scipy.optimize import linear_sum_assignment
            C=[[math.dist((i['x'],i['y']),(l['x'],l['y'])) for i in icons[k]] for l in L]
            r,c=linear_sum_assignment(C); pairs=[(L[a],icons[k][b]) for a,b in zip(r,c)]
        for l,i in pairs:
            dist=math.dist((i['x'],i['y']),(l['x'],l['y']))
            tap=any(math.dist((t['x'],t['y']),(i['x'],i['y']))<0.8 for t in taps) if k=='dome' else False
            devs.append(dict(kind=k,tag=l['text'],uv=uv(i),dist=round(dist,2),tap=tap))
        print(site,k,len(L),'labels',len(icons[k]),'icons',max([x['dist'] for x in devs if x['kind']==k] or [0]))
    out[site]=dict(img=I['img'],rot=rot,w=I['w'],h=I['h'],taps=len(taps),devices=devs)
    print(site,'taps',len(taps),'domes with tap',sum(x['tap'] for x in devs))
json.dump(out,open(W+'/spots.json','w'),indent=1)
