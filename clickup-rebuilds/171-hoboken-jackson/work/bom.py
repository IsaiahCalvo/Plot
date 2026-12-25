# Print a job's Bill of Materials (`plot schedule show <job> bom` JSON) one line a row, by group.
# usage: python3 -I bom.py bom.json
import json, sys
d = json.load(open(sys.argv[1]))['result']
for g in d['groups']:
    print('##', g.get('heading'))
    for r in g['rows']:
        c = r['cells']
        print(f"  {c.get('Qty', ''):>6}  {c.get('Manufacturer', ''):<14} {c.get('Part Number', ''):<28} {c.get('Description', '')[:80]}")
