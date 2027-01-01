import openpyxl,sys,glob
for f in sorted(glob.glob('/mnt/project-files/clickup-rebuilds/13-englewood-parks/originals/*.xlsm')):
    wb=openpyxl.load_workbook(f,data_only=True,read_only=True)
    print('=====',f.split('/')[-1], wb.sheetnames)
    for sn in wb.sheetnames:
        if 'Bill' not in sn and 'BOM' not in sn: continue
        ws=wb[sn]
        for r in ws.iter_rows(values_only=True):
            v=[str(x) for x in r if x not in (None,'',0)]
            if v: print('  ',' | '.join(v)[:200])
