# swap stored picture bytes for a picture K times the pixel size; scales the pixel crop (clip) by K too
import json,sys,base64,cv2
plt,key,new,K=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4])
raw=open(plt,encoding='utf-8').read(); d=json.loads(raw)
im=cv2.imread(new); h,w=im.shape[:2]; n=0
def walk(o):
    global n
    if isinstance(o,dict):
        s=o.get('source')
        if isinstance(s,dict) and s.get('bytesBase64')=='plot-file:'+key:
            assert (s['width']*K,s['height']*K)==(w,h),(s['width'],s['height'],w,h)
            s['width']=w;s['height']=h;s['fileName']=new.split('/')[-1];s['mimeType']='image/png'
            if 'clip' in o: o['clip']={a:b*K for a,b in o['clip'].items()}
            print(key,'clip',o.get('clip')); n+=1
        for v in o.values(): walk(v)
    elif isinstance(o,list):
        for v in o: walk(v)
walk(d); assert n==1,n
d['files'][key]=base64.b64encode(open(new,'rb').read()).decode()
indent=2 if raw.startswith('{\n') else None
s=json.dumps(d,ensure_ascii=False,indent=indent,separators=None if indent else (',',':'))
if raw.endswith('\n'): s+='\n'
open(plt,'w',encoding='utf-8').write(s)
