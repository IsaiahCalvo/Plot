# Kuhl Corp LENS paging: V1 PCMSYS3 head end (Main Building), V2 Algo 8301 + TPU-250, V3 TPU-250 only, V4 Algo 8301 + TPU-100B; speakers V5 BDT30A, V6 MB8TSLVR, V7 SPT30A.
import json, copy
v13=json.load(open('k-v13.json'))
HE,ALG,TPU=[copy.deepcopy(p) for p in v13['parts']]
HE.update(byOthers=False,productId='Wall backboard',label='Paging Backboard',keyText='3/4 in. fire-rated plywood backboard (by others)'); HE['byOthers']=True
ALG.update(productId='Algo 8301',nameLines=['IP Paging Adapter and Scheduler','(Algo 8301)'],keyText='Algo, SIP Paging Adapter and Scheduler, PoE, 8301',label='IP Paging Adapter')
ALG['terminals']=[t for t in ALG['terminals'] if not t['name'].startswith('CH') and not t['name'].startswith('AI')]
def tpu(model,w):
    t=copy.deepcopy(TPU); t.update(productId=f'Bogen {model}',nameLines=['Paging Amplifier',f'(Bogen {model})'],keyText=f'Bogen, {w} W Telephone Paging Amplifier, 70 V, {model}',byOthers=False,role=None,keyed=True)
    t.pop('role',None); return t
UPS={"id":"UPS","kind":"ups","label":"UPS","keyText":"1500 VA UPS with Wall Mount Shelf","productId":"UPS 1500 VA","size":{"w":17,"h":3.5,"d":15},"mount":{"heightIn":18,"ref":"floor"},"slot":"backboard","face":"both","terminals":[],"byOthers":False}
A1={"id":"A1","code":"A1","label":"PA-yy-zz","home":"To PoE Switch (By Others)","plugTo":"ALG","conductors":[]}
AUD={"id":"AUD","code":"U4","label":"PA-yy-zz","conductors":[{"color":"Red","to":[{"part":"ALG","terminal":"LO+"},{"part":"TPU","terminal":"TEL T"}]},{"color":"Black","to":[{"part":"ALG","terminal":"LO-"},{"part":"TPU","terminal":"TEL R"}]}]}
Z={"id":"Z1","code":"U1","label":"ZN-yy-01","home":"To Zone Speakers","conductors":[{"color":"Red","to":[{"part":"TPU","terminal":"70V"}]},{"color":"Black","to":[{"part":"TPU","terminal":"COM"}]}]}
L=lambda *x:list(x)
def spec(code,sub,parts,cables,lines,order,notes,op=None):
    s={'code':code,'title':f'Paging Type {code} Detail','subtitle':sub,'font':'arial','context':{'kind':'av','ceilingIn':108,'plenumIn':24,'views':[{'mount':'backboard','caption':'Paging Backboard - Elevation','widthIn':60,'parts':[p['id'] for p in parts if p['id'] not in ('HE',)]}]},
       'deviceOrder':order,'parts':parts,'cables':cables,'avLines':lines,'labelLegend':['Cable Label:','yy-Building Number','zz-Port or Zone Number'],'notes':{'heading':'Notes:','paragraphs':notes}}
    if op: s['operation']={'heading':'Paging','paragraphs':op}
    json.dump(s,open(f'{code.lower()}.json','w'),indent=1)
lA1={'cable':'A1','drops':[{'part':'ALG','lands':['ETH']}]}
lAUD={'cable':'AUD','from':{'part':'ALG','lands':['LO+','LO-']},'drops':[{'part':'TPU','lands':['TEL T','TEL R']}]}
lZ={'cable':'Z1','from':{'part':'TPU','lands':['70V','COM']},'drops':[]}
# V1 head end
PCM=tpu('PCMSYS3',250); PCM.update(productId='Bogen PCMSYS3',nameLines=['Paging Head End with 250 W Amplifier','(Bogen PCMSYS3, LENS)'],keyText='Bogen, PCMSYS3 Paging Head End with 250 W Amplifier (LENS Paging Interface)',size={'w':19,'h':5.25,'d':12})
PCM['id']='TPU'
ZON={"id":"ZON","kind":"pagingInterface","label":"Zone Controller","nameLines":["Paging Zone Controller, 3 Zones","(Bogen PCMZPS / LENSPAGZON1)"],"keyText":"Bogen, Paging Zone Controller, 3 Zones, for PCMSYS3","productId":"Bogen PCMZPS","size":{"w":6,"h":2,"d":6},"mount":{"heightIn":60,"ref":"floor"},"slot":"backboard","face":"both","within":"HE","terminals":[]}
TAM={"id":"TAM","kind":"pagingInterface","label":"Telephone Access Module","nameLines":["Telephone Access Module","(Bogen PCMTAMB)"],"keyText":"Bogen, Telephone Access Module with Power Supply, PCMTAMB","productId":"Bogen PCMTAMB","size":{"w":6,"h":2,"d":6},"mount":{"heightIn":60,"ref":"floor"},"slot":"backboard","face":"both","within":"HE","terminals":[{"name":"TEL","text":"Trunk","jack":"rj11","role":"signal"}]}
BEL={"id":"BEL","kind":"other","label":"Bell Controller","nameLines":["Bell Controller, Wall Mount","(Sapling, LENSBELLWM)"],"keyText":"Sapling, Wall Mount Bell Controller","productId":"Sapling bell controller","size":{"w":10,"h":8,"d":3},"mount":{"heightIn":60,"ref":"floor"},"slot":"backboard","face":"both","within":"HE","terminals":[]}
for p in (ALG,PCM,UPS): p['within']='HE'
TEL={"id":"TEL","code":"","tickText":"RJ11 Line Cord","home":"From Phone System Paging Port (By Others)","plugTo":"TAM","conductors":[]}
spec('V1','LENS PCMSYS3 Paging Head End, Main Building',[HE,PCM,ZON,TAM,ALG,BEL,UPS],[A1,AUD,TEL,Z],[lA1,lAUD,{'cable':'TEL','drops':[{'part':'TAM','lands':['TEL']}]},lZ],['TPU','ZON','TAM','ALG','BEL'],
  ['1. The PCMSYS3 (250 W) feeds the Main Building speakers; its zone controller splits pages by building.','2. The Algo 8301 sends pages and the bell schedule over the network to the 8301 in each outbuilding (Types V2 and V4).','3. The telephone access module ties the phone system paging port into the head end.','4. Plug every line cord into the UPS on its wall shelf. Keep speaker lines out of any cable with phone or data pairs.'],
  ['A page from a phone or the bell controller plays in the Main Building from the PCMSYS3 and, over the network, in every outbuilding from its own 8301 and amplifier.'])
def amp(code,sub,model,w,algo):
    parts=[HE,copy.deepcopy(ALG),tpu(model,w),copy.deepcopy(UPS)] if algo else [HE,tpu(model,w)]
    cab=[A1,AUD,Z] if algo else [{"id":"AUD","code":"U4","label":"PA-yy-zz","home":"From the Algo 8301 on this backboard (Type V2)","conductors":[{"color":"Red","to":[{"part":"TPU","terminal":"TEL T"}]},{"color":"Black","to":[{"part":"TPU","terminal":"TEL R"}]}]},Z]
    ln=[lA1,lAUD,lZ] if algo else [{'cable':'AUD','drops':[{'part':'TPU','lands':['TEL T','TEL R']}]},lZ]
    spec(code,sub,parts,cab,ln,['ALG','TPU'] if algo else ['TPU'],
      ['1. The Algo 8301 joins the paging network and plays pages and bells into the amplifier TEL input.' if algo else '1. Takes the same page audio as the first amplifier on this backboard.',f'2. One 70 V zone per amplifier, 18/2 shielded (U1). Keep taps within 80% of {w} W.','3. Plug line cords into the UPS on its wall shelf.'])
amp('V2','Algo 8301 and Bogen TPU-250 Paging Amplifier','TPU-250',250,True)
amp('V3','Second Bogen TPU-250 Paging Amplifier','TPU-250',250,False)
amp('V4','Algo 8301 and Bogen TPU-100B Paging Amplifier','TPU-100B',100,True)
for src,code in (('k-v19.json','V5'),('k-v22.json','V6'),('k-v3.json','V7')):
    s=json.load(open(src)); s['code']=code; s['title']=f'Paging Type {code} Detail'
    if code=='V7':
        h=s['parts'][0]; h.update(productId='Bogen SPT30A',keyText='Bogen, Outdoor Paging Horn, 30 W, 25/70 V, SPT30A'); h['nameLines']=['Paging Horn, 30 W','(Bogen SPT30A)']; s['subtitle']='Outdoor Paging Horn, 30 W'
    json.dump(s,open(f'{code.lower()}.json','w'),indent=1)
print('ok')
