# Riverdale library board AV: rack (V1), pendant pair (V2), PTZ camera (V3), from the ClickUp task's locked route.
import json
def T(name,text,role,jack=None,**k):
    t=dict(name=name,text=text,role=role,**k)
    if jack: t['jack']=jack
    return t
def rk(id,label,lines,key,prod,size,h,terms,kind='other'):
    return dict(id=id,kind=kind,label=label,nameLines=lines,keyText=key,productId=prod,size=size,mount=dict(heightIn=h,ref='floor'),slot='backboard',face='both',within='RACK',terminals=terms,byOthers=False)
def remote(id,label,lines,key,prod,size,terms,by=False,h=30):
    return dict(id=id,kind='other',label=label,nameLines=lines,keyText=key,productId=prod,size=size,mount=dict(heightIn=h,ref='floor'),slot='backboard',face='both',role='remote',keyed=True,terminals=terms,byOthers=by)
ETH=lambda n='ETH',t='RJ45':T(n,t,'data','rj45'); AC=T('AC','Line Cord','mains','cord')
RACK=dict(id='RACK',kind='mountKit',label='Wall Cabinet',keyText='APC, NetShelter WX 12U Wall Cabinet, AR112',productId='APC AR112',size=dict(w=24,h=24,d=24),mount=dict(heightIn=60,ref='floor'),slot='backboard',face='both',role='enclosure',terminals=[],byOthers=False)
MX=rk('MX','Presentation Matrix / Mixer',['Hybrid Matrix, Mixer and Amplifier','(WyreStorm MX-1007-HYB)'],'WyreStorm, 10x7 Hybrid Presentation Matrix with Dante, DSP and Amplifier, MX-1007-HYB','WyreStorm MX-1007-HYB',dict(w=19,h=1.75,d=12),62,
  [T('HI2','HDMI IN 2','signal','hdmi',strip='HDMI'),T('HI3','HDMI IN 3','signal','hdmi'),T('HI4','HDMI IN 4','signal','hdmi'),T('HO1','HDMI OUT 1','signal','hdmi'),T('HO3','HDMI OUT 3','signal','hdmi'),T('HO4','HDMI OUT 4','signal','hdmi'),
   T('MIC1','MIC 1','audioIn','xlr',blockStart=True),T('LO','LINE OUT','audioOut'),T('Z1+','AMP Z1 +','audioOut',blockStart=True),T('Z1-','AMP Z1 −','audioOut'),ETH('DAN','DANTE'),ETH('LAN','LAN'),AC])
SWP=rk('SWP','Wireless Presentation',['Wireless Presentation Gateway','(WyreStorm SW-620)'],'WyreStorm, Wireless Presentation Gateway, 2 HDMI Outputs, SW-620','WyreStorm SW-620',dict(w=8,h=1.5,d=6),58,[T('O1','HDMI OUT 1','signal','hdmi'),T('O2','HDMI OUT 2','signal','hdmi'),ETH(),AC])
PRL=rk('PRL','Recorder / Streamer',['Streaming and Recording Encoder','(Epiphan Pearl)'],'Epiphan, Pearl Streaming and Recording System (Picture-in-Picture, SD Recording)','Epiphan Pearl',dict(w=8,h=2,d=8),58,[T('I1','HDMI IN 1','signal','hdmi'),T('I2','HDMI IN 2','signal','hdmi'),T('AI','AUDIO IN','audioIn'),ETH(),AC])
NSW=rk('NSW','AV Switch',['26-Port AV Line PoE+ Switch','(Netgear M4250-26G4XF-PoE+)'],'Netgear, AV Line M4250-26G4XF-PoE+ Managed Switch, GSM4230PX-100NAS','Netgear GSM4230PX-100NAS',dict(w=17.3,h=1.75,d=10),54,[ETH(f'P{n}',f'Port {n}') for n in range(1,9)]+[AC],kind='networkSwitch')
RX=rk('RX','Wireless Mic Receiver',['Wireless Mic Receiver, 4 Desk + 1 Handheld','(Model per Final Mic Selection)'],'Wireless Microphone Receiver for 4 Push-to-Talk Desk Mics and 1 Handheld (model to confirm)','Wireless mic receiver',dict(w=19,h=1.75,d=10),50,[T(f'X{n}',f'XLR {n}','audioOut','xlr') for n in range(1,6)]+[AC])
DA1=rk('DA1','Dante Adapter',['Dante Analog Input Adapter, Mics 1-2','(Audinate ADP-DAI-AU-2X0)'],'Audinate, Dante AVIO 2-Ch Analog Input Adapter, ADP-DAI-AU-2X0','Audinate ADP-DAI-AU-2X0',dict(w=2,h=1,d=4),48,[T('A','IN 1','audioIn','xlr'),T('B','IN 2','audioIn','xlr'),ETH()])
DA2=dict(DA1,id='DA2',nameLines=['Dante Analog Input Adapter, Mics 3-4','(Audinate ADP-DAI-AU-2X0)'])
UPS=rk('UPS','UPS',['UPS, 2U'],'CyberPower, 2U Rackmount UPS','CyberPower 2U UPS',dict(w=19,h=3.5,d=16),18,[],kind='ups')
SHF=rk('SHF','Shelf',['Cantilever Shelf'],'APC, 1U Cantilever Shelf (Pearl and SW-620)','Rack shelf 1U',dict(w=19,h=1.75,d=14),60,[])
PK=remote('PK','Share Pucks',['USB-C Share Buttons (2)','(WyreStorm, with SW-620)'],'WyreStorm, USB-C Wireless Share Button for SW-620 (2)','WyreStorm SW-620 USB-C puck',dict(w=3,h=1,d=3),[])
TP=remote('TP','Control Tablet',['Control Tablet','(WyreStorm Synergy, Meeting Page)'],'Tablet with WyreStorm Synergy Control App (Meeting page)','Control tablet',dict(w=10,h=7,d=1),[])
DSP=remote('DSP','Library Display',['Existing Library Display','(By Others)'],'Existing Library LCD Display (by others)','Existing display',dict(w=50,h=30,d=3),[T('HI','HDMI IN','signal','hdmi')],by=True,h=60)
MICS=remote('MICS','Wireless Mics',['Wireless Mics: 4 Push-to-Talk Desk, 1 Handheld on Podium Stand'],'Wireless Microphones: 4 Push-to-Talk Desk Mics and 1 Handheld with Podium Stand (model to confirm)','Wireless mics',dict(w=4,h=10,d=4),[])
parts=[RACK,MX,SWP,PRL,NSW,RX,DA1,DA2,UPS,SHF,PK,TP,MICS,DSP]
cords=[]; lines=[]
def cord(id,tick,fr,fl,to,tl):
    cords.append(dict(id=id,code='',tickText=tick,**{'from':fr},plugTo=to,inRack=True,conductors=[]))
    lines.append(dict(cable=id,**{'from':dict(part=fr,lands=fl)},drops=[dict(part=to,lands=tl)]))
cord('H1','HDMI Cord','SWP',['O1'],'MX',['HI2']); cord('H2','HDMI Cord','SWP',['O2'],'MX',['HI3'])
cord('H3','HDMI Cord','MX',['HO3'],'PRL',['I1']); cord('H4','HDMI Cord','MX',['HO4'],'PRL',['I2'])
cord('LA','Audio Cord','MX',['LO'],'PRL',['AI'])
cord('X1','XLR Cord','RX',['X1','X2'],'DA1',['A','B']); cord('X2','XLR Cord','RX',['X3','X4'],'DA2',['A','B']); cord('X5','XLR Cord','RX',['X5'],'MX',['MIC1'])
for i,(p,l) in enumerate([('MX','DAN'),('DA1','ETH'),('DA2','ETH'),('MX','LAN'),('SWP','ETH'),('PRL','ETH')]):
    cord(f'PC{i+2}','CAT6 Patch Cord','NSW',[f'P{i+2}'],p,[l])
cables=cords+[
 dict(id='UP',code='A1',label='AV-yy-01',home='To District Network Port (By Others)',plugTo='NSW',conductors=[]),
 dict(id='CAM',code='A1',label='AV-yy-07',home='To PTZ Camera, PoE (Type V3)',plugTo='NSW',conductors=[]),
 dict(id='DSPH',code='',tickText='Optical HDMI Cable (field run)',home='To Existing Library Display',plugTo='MX',conductors=[]),
 dict(id='CAMH',code='',tickText='Optical HDMI Cable (field run)',home='From PTZ Camera HDMI (Type V3)',plugTo='MX',conductors=[]),
 dict(id='SPK',code='U1',label='SPK-yy-01',home='To Pendant Speakers, Zone 1 (Type V2)',conductors=[dict(color='Red',to=[]),dict(color='Black',to=[])])]
lines+=[dict(cable='UP',drops=[dict(part='NSW',lands=['P1'])]),dict(cable='CAM',drops=[dict(part='NSW',lands=['P7'])]),
 dict(cable='DSPH',drops=[dict(part='MX',lands=['HO1'])]),dict(cable='CAMH',drops=[dict(part='MX',lands=['HI4'])]),
 dict(cable='SPK',**{'from':dict(part='MX',lands=['Z1+','Z1-'])},drops=[])]
layout=[[dict(part='NSW',words='M4250-26G4XF-PoE+',w=17.3,h=1.75)],[dict(part='MX',words='MX-1007-HYB',w=19,h=1.75)],[dict(part='RX',words='Wireless Mic Receiver',w=19,h=1.75)],
 [dict(part='SWP',words='SW-620',w=8,h=1.5),dict(part='PRL',words='Pearl',w=8,h=1.75)],[dict(part='DA1',words='ADP-DAI x2',w=6,h=1.75),dict(words='1U Vent',w=12,h=1.75)],[dict(part='UPS',words='CyberPower 2U UPS',w=19,h=3.5)]]
v1=dict(code='V1',title='AV Type V1 Detail',leadPart='MX',subtitle='Board Room AV Wall Cabinet',font='arial',
 context=dict(kind='av',ceilingIn=108,plenumIn=24,views=[dict(mount='cabinet',caption='AV Wall Cabinet (APC AR112, 12U) - Front Elevation, Door Removed',widthIn=60,parts=['RACK'],layout=layout)]),
 deviceOrder=['MX','SWP','PRL','NSW','RX','DA1','DA2','PK','TP','MICS','DSP'],parts=parts,cables=cables,avLines=lines,
 labelLegend=['Cable Label:','yy-Cabinet Number','zz-Port or Zone Number'],
 operation=dict(heading='Board Meeting AV',paragraphs=['Every video path lands in the MX-1007-HYB matrix. The SW-620 brings two shared computers (HDMI 2 and 3); the PTZ camera arrives on HDMI 4. HDMI out 1 shows the selected computer full frame on the library display; outs 3 and 4 feed the Pearl, which builds the picture-in-picture, records it to SD and streams it. Desk mics reach the mixer over Dante, the handheld on Mic 1; one fixed line mix feeds the Pearl. The tablet Meeting page selects Computer 1 or 2, camera presets, and mutes the mic bus.']),
 notes=dict(heading='Notes:',paragraphs=['1. Dante audio profile on switch ports 2-4 only; PoE on ports 3, 4, 5 and 7. Port 1 is the district network (by others); ports 15-26 spare.',
  '2. The pendant pair lands on amplifier zone 1 only, 8 ohm. The volume control moves the pendants only.',
  '3. The panel mutes the mic bus; it does not mute one microphone or switch Pearl layouts.',
  '4. Pearl and SW-620 sit on the shelf. Plug every line cord into the UPS.',
  '5. District provides the stream destination and the network connection on port 1. Cable lengths are allowances until paths are measured.']))
json.dump(v1,open('v1.json','w'),indent=1)
cam=dict(id='CAM',kind='camera',label='PTZ Camera',nameLines=['PTZ Camera','(WyreStorm CAM-210)'],keyText='WyreStorm, PTZ Camera, HDMI and PoE, CAM-210',productId='WyreStorm CAM-210',size=dict(w=6,h=7,d=7),mount=dict(heightIn=96,ref='floor'),slot='wall',face='both',terminals=[T('HO','HDMI OUT','signal','hdmi'),ETH('ETH','RJ45 PoE')],byOthers=False)
wm=dict(id='WM',kind='mountKit',label='Wall Mount',keyText='PTZ Camera Wall Mount',productId='PTZ wall mount',size=dict(w=6,h=2,d=8),mount=dict(heightIn=94,ref='floor'),slot='wall',face='both',terminals=[],byOthers=False)
v3=dict(code='V3',title='AV Type V3 Detail',leadPart='CAM',subtitle='PTZ Meeting Camera',font='arial',
 context=dict(kind='av',ceilingIn=108,plenumIn=24,views=[dict(mount='wall',caption='Wall Mounted - Facing the Board Table',parts=['CAM','WM'])]),
 deviceOrder=['CAM'],parts=[cam,wm],
 cables=[dict(id='NET',code='A1',label='AV-yy-07',home='To AV Switch Port 7, PoE (Type V1)',plugTo='CAM',conductors=[]),dict(id='HD',code='',tickText='Optical HDMI Cable (field run)',home='To Matrix HDMI IN 4 (Type V1)',plugTo='CAM',conductors=[])],
 avLines=[dict(cable='NET',drops=[dict(part='CAM',lands=['ETH'])]),dict(cable='HD',drops=[dict(part='CAM',lands=['HO'])])],
 labelLegend=['Cable Label:','yy-Cabinet Number','zz-Port Number'],
 notes=dict(heading='Notes:',paragraphs=['1. Picture path is HDMI to the matrix; PoE and control on the AV switch.','2. Camera recall from the tablet only if the Synergy driver supports the CAM-210.','3. Aim to frame the board table and the podium; store presets Board, Podium, Room.']))
json.dump(v3,open('v3.json','w'),indent=1); print('ok')
