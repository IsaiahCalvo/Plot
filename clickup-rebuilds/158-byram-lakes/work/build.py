import json
k=0.031594
at=lambda x,y:f"{0.926+x*k:.3f},{-9.041+y*k:.3f}"
M={1:(282.5,482.5,'o'),2:(265,503.8,'o'),3:(365,505,'b'),4:(532.5,497.5,'b'),5:(574,477,'o'),6:(593.8,436,'o'),7:(583.8,598.8,'b'),8:(710.6,436,'b'),9:(612.5,575.6,'b'),10:(790,593.8,'o'),11:(675.6,707.5,'b'),12:(803.8,704.4,'o'),13:(788.8,724.4,'o'),14:(593.2,730.2,'b'),15:(602.5,820.6,'b'),16:(617.5,828.8,'o'),17:(594.4,921.9,'o'),18:(614.4,893.8,'o'),19:(581,732.5,'o'),20:(585.6,830,'o'),21:(478.8,831.9,'o'),22:(282.5,830.6,'o'),23:(300,938.8,'o'),24:(278.8,913.8,'b'),25:(528.8,601,'b'),26:(758.8,798.8,'b'),27:(571.3,915,'o')}
rows=[dict(block='BP',sheet='B01',at=at(700.6,759.4),closet='MDF',location='IDP-001 by A014 (Main office)',oldTag='IDP-001')]
for n,(x,y,c) in sorted(M.items()):
    rows.append(dict(block='MS',sheet='B01',at=at(x,y),closet='MDF',oldTag=f'MTN-{n:03d}',location='Corridor motion'+(' (blue layer)' if c=='b' else '')))
rows.append(dict(block='IC',sheet='B01',at=at(627,945),closet='MDF',typical='library:A9',location='Main entrance (A2), all-in-one reader controller'))
json.dump(rows,open('/mnt/project-files/clickup-rebuilds/158-byram-lakes/work/rows.json','w'),indent=1)
print(len(rows), at(690,750))
