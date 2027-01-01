# Data outlets (phone drops, green triangles) and existing head-end gear for job 132.
import json
phones={'B01':[(18.64,9.97),(5.96,13.47),(8.36,13.47),(13.79,13.47),(16.25,13.47)],
 'B02':[(21.3,10.85),(21.93,10.85),(27.33,10.96),(21.93,14.23),(21.3,14.23)],
 'B03':[(21.35,10.01),(22.44,10.01),(9.91,10.13),(16.9,14.45),(18.08,14.45),(10.39,14.34)],
 'B04':[(5.28,7.99),(8.72,7.99),(5.28,8.67),(8.73,8.67),(7.11,16.09),(21.16,16.2)]}
rows=[]
for s,pts in phones.items():
  for p in pts: rows.append({"block":"Data outlet","sheet":s,"at":list(p),"location":"Classroom wall phone, near door (surface box + wiremold, owner phone)"})
json.dump(rows,open('/mnt/project-files/clickup-rebuilds/132-elmwood-park/work/rows.json','w'),indent=1)
print(len(rows))
