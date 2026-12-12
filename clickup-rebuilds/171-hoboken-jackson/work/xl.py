# Dump every non-empty cell of one or more workbooks (values, not formulas), sheet by sheet.
# usage: python3 -I xl.py a.xlsx [b.xlsm ...] [--sheet NAME]
import sys, openpyxl
args = sys.argv[1:]; only = None
if '--sheet' in args:
    i = args.index('--sheet'); only = args[i + 1]; args = args[:i] + args[i + 2:]
for f in args:
    wb = openpyxl.load_workbook(f, data_only=True)
    for ws in wb.worksheets:
        if only and ws.title != only: continue
        print('=====', f, ws.title, ws.max_row, ws.max_column)
        for row in ws.iter_rows():
            vals = [(c.coordinate, c.value) for c in row if c.value not in (None, '')]
            if vals: print(' | '.join(f'{k}={v}' for k, v in vals))
