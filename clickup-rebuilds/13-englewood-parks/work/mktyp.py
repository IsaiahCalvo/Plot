import json,copy,sys
W='/mnt/project-files/clickup-rebuilds/13-englewood-parks/work/typ/'
CAM={'CD43':('Fixed Dome Camera','vkCD43'),'CD43-E':('Outdoor Dome Camera','vkCD43E'),'CD63-E':('Outdoor Dome Camera','vkCD63E'),
     'CY63-E':('Dual-Sensor Camera',None),'CH63-E':('Multisensor Camera','vkCH53E'),'CB62-TE':('Telephoto Bullet Camera','vkCB63TE'),'CM42':('Mini Dome Camera','vkCM42')}
MNT={'ACC-MNT-CJBOX-1':('Circle Junction Box Mount','vkCJBox'),'ACC-MNT-HPEND-1':('Pendant Cap','vkHPend'),'ACC-MNT-XLARM-1':('Large Arm Mount','vkXLArm'),
     'ACC-MNT-ARM-1':('Arm Mount','vkArm'),'ACC-MNT-MJBOX-1':('Mini Junction Box Mount','vkMJBox'),'ACC-MNT-SJBOX-1':('Square Junction Box Mount','vkSJBox')}
def setcam(s,model,keep_art=False):
  for p in s['parts']:
    if p['id']=='CAM':
      what,art=CAM[model]; p['productId']='Verkada '+model; p['keyText']=f'Verkada, {what}, {model}'
      if art and not keep_art: p['art']=art
def setmnt(s,pid,model):
  for p in s['parts']:
    if p['id']==pid:
      what,art=MNT[model]; p['productId']='Verkada '+model; p['keyText']=f'Verkada, {what}, {model}'; p['art']=art
def setpart(s,pid,product,key,label=None):
  for p in s['parts']:
    if p['id']==pid:
      p['productId']=product; p['keyText']=key
      if label: p['label']=label
def L(c): return json.load(open(W+c+'.json'))
out={}
s=L('n16'); setcam(s,'CD63-E',keep_art=True); out['cd63e-lbrac']=s
s=L('r7'); setcam(s,'CY63-E',keep_art=True); out['cy63e-yjbox']=s
s=L('r8'); setcam(s,'CY63-E',keep_art=True); out['cy63e-corner']=s
for m in ['CD43','CD43-E','CD63-E']:
  s=L('n1'); setcam(s,m); setmnt(s,'MK','ACC-MNT-CJBOX-1'); out[m.lower()+'-cjbox']=s
s=L('n12'); setcam(s,'CH63-E'); setmnt(s,'MK1','ACC-MNT-HPEND-1'); setmnt(s,'MK2','ACC-MNT-XLARM-1')
setpart(s,'S2','Gridless GS2-000-4','Gridless, Sentry 2 All-in-One Battery Kit, GS2-000-4, with Pole Mount Kit GSX-001','Gridless Sentry 2')
setpart(s,'JB','Gridless GSX-5G-EXT','Gridless, 5G Modem Add-On, GSX-5G-EXT (Data SIM by Client)','5G Modem')
out['ch63e-pole-gridless']=s
s=L('n13'); setcam(s,'CH63-E'); setmnt(s,'MK1','ACC-MNT-HPEND-1')
setpart(s,'NW','Altronix NetWay4E1BTWPX','Altronix, Hardened Outdoor PoE++ Switch, NetWay4E1BTWPX','Altronix NetWay4E1BTWPX, Outdoor Enclosure')
out['ch63e-pole-netway']=s
s=L('q4'); setcam(s,'CB62-TE'); out['cb62te-wall']=s
for k,v in out.items(): json.dump(v,open(W+'out/'+k+'.json','w'),indent=1)
print(list(out))
