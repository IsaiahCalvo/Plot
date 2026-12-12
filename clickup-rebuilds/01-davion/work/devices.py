import json
M=json.load(open('matched.json'))
BOX=(0.136,0.667); PI=0.024242; CROP=(0,0)
def sheet(vx,vy):
    ax=193+(vx-300)*0.636; ay=121+(vy-300)*0.636
    return [round(BOX[0]+(ax-CROP[0])*PI,3), round(BOX[1]+(ay-CROP[1])*PI,3)]
model={'IPC-1':'Verkada CM42','IPC-2':'Verkada CD43','IPC-3':'Verkada CY53-E','IPC-4':'Verkada CH53-E'}
rows=[]
doors={'AC-1':('Lobby 132',None),'AC-2':('Room 101',None),'AC-3':('Label Room 104',None),'AC-4':('Label Room 104',None),
 'AC-5':('Vestibule/Gowning 106',(402,842)),'AC-6':('Lobby 112',None),'AC-7':('Office Hall',None),'AC-8':('Air Lock 116',None),
 'AC-9':('QA/Production Office 143',None),'AC-10':('Laboratory 131',None)}
pos={m['label']:m['at'] for m in M}
pos['AC-4']=(400,800)
order=sorted([m['label'] for m in M if m['label'].startswith('IPC')], key=lambda s:(int(s.split('-')[1]),int(s.split('-')[2])))
for l in order:
    x,y=pos[l]
    if x>2090: continue
    rows.append({'block':model[l[:5]],'sheet':'B01','at':sheet(x,y),'description':l})
for l,(loc,p) in doors.items():
    x,y=p or pos[l]
    r={'block':'CR','sheet':'B01','at':sheet(x,y),'location':loc,'door':loc}
    if l=='AC-6': r['typical']='A9'
    rows.append(r)
json.dump(rows,open('devices-b01.json','w'),indent=0)
print(len(rows))
