import json,copy,sys
W=sys.argv[1]
base=json.load(open(W+'/n18.json'))
def mk(name,model,desc,art,size):
    s=copy.deepcopy(base); s.pop('code',None)
    for p in s['parts']:
        if p['id']=='CAM':
            p['keyText']=f'Verkada, {desc}, {model}'; p['productId']=f'Verkada {model}'; p['art']=art
            p['size']={'w':size[0],'h':size[0],'d':size[1]}
        if p['id']=='JB':
            p['keyText']='Verkada, Square Junction Box Mount, ACC-MNT-SJBOX-1'; p['label']='Square Junction Box Mount'; p['productId']='Verkada ACC-MNT-SJBOX-1'
    json.dump(s,open(f'{W}/{name}.json','w'),indent=1)
mk('cm42','CM42','Mini Dome Camera','vkCM42',(4.9,2.8))
mk('cd62','CD62-E','Outdoor Dome Camera','vkCD63Ebare',(6.1,4.5))
mk('cd42','CD42-E-F','Outdoor Dome Camera','vkCD63Ebare',(6.1,4.39))
