# EDC's closet callouts as plan notes, each with its marker at the closet circle (run from the repo root).
# usage: PLOT_JOBS_ROOT=... python3 -I notes.py <work dir>
# Words are EDC's, with "devises" spelt right and Holbein's "new AC62" (a copy slip, its closets get AC42s) put right.
import json, subprocess, sys
W = sys.argv[1]; J = 'Mt Holly Schools'
def plot(*a):
    r = subprocess.run(['node', 'bin/plot.mjs', *a], capture_output=True, text=True)
    out = json.loads(r.stdout or '{}')
    if not out.get('ok'): print(' '.join(a[:4]), out.get('error')); sys.exit(1)
    return out['result']
REUSE = ("Existing door wiring is reused. Land each door's existing cables on the new controller, "
         "and label both ends of each cable with its cable tag.")
EXIT = ("Exit devices reuse their existing in-rush power supplies: EDC provides only a contact to trigger each "
        "supply. The new {c} powers the other doors.")
TROVE = ("{loc}: {seen}{n} doors are controlled through this room. Exit readers are disabled and left unused when "
         "the system is migrated. EDC removes the old {old} and installs {new} here.")
SUREFI = " {k} Replace it with a new Sure-Fi Access Pro Controller Interface that supports OSDP."
NOTES = {
    'B01': [('Trove Location', TROVE.format(loc='Existing Trove location', seen='16 readers were seen wired to this one room. ',
             n=9, old='access controllers labeled "S2"', new='a new AC62')), (None, EXIT.format(c='AC62'))],
    'B02': [('Trove Location 1', TROVE.format(loc='Existing Trove Location 1', seen='14 readers were seen wired here. About ',
             n=8, old='access controllers labeled "S2"', new='a new AC62') + SUREFI.format(k='Two Sure-Fi Controller Interfaces (G1, G2) are here.')),
            ('Trove Location 2', TROVE.format(loc='Existing Trove Location 2', seen='14 readers were seen wired here. About ',
             n=8, old='access controllers labeled "S2"', new='a new AC62') + SUREFI.format(k='One Sure-Fi Controller Interface (G3) is here.')),
            (None, EXIT.format(c='AC62s'))],
    'B03': [(None, "Existing PSU and Sure-Fi remote location: a power supply here powers the 3 garage doors and stays as it is. "
             "Replace the 3 Sure-Fi Remote Interface units with OSDP Sure-Fi Access Pro Remote Interfaces. "
             "All power supplies and wiring are reused.")],
    'B04': [(f'Trove Location {i}', TROVE.format(loc=f'Existing Trove Location {i}', seen='About ', n=n, old=old, new='2 new AC42 4-door controllers'))
            for i, n, old in ((1, 6, '2-door access controllers'), (2, 7, '2-door access controllers'), (3, 8, '2 S2 Troves with their controllers'))]
            + [(None, EXIT.format(c='AC42s'))],
}
closets = {(c['sheet'], c['name']): c['at'] for c in json.load(open(f'{W}/closets.json'))}
for sheet, notes in NOTES.items():
    plot('sheet', 'notes', J, sheet, '--edit', '1', '--text', REUSE)
    for closet, words in notes:
        res = plot('sheet', 'notes', J, sheet, '--add', words)
        n = len(plot('sheet', 'notes', J, sheet, '--list')['notes'])
        if closet:
            x, y = map(float, closets[(sheet, closet)].split(','))
            plot('sheet', 'notes', J, sheet, '--marker', str(n), '--at', f'{x - 0.6:.3f},{y - 0.6:.3f}')
    plot('sheet', 'notes', J, sheet, '--add', 'Every reader is replaced with an AD34 on the exterior side only.')
    print(sheet, 'notes', len(plot('sheet', 'notes', J, sheet, '--list')['notes']))
