import fitz
for f in ['church','mercy']:
    d=fitz.open(f'../originals/{f}-plan.pdf'); p=d[0]
    n=0
    for a in list(p.annots()):
        p.delete_annot(a); n+=1
    d.save(f'{f}-clean.pdf'); print(f,n)
    p.get_pixmap(dpi=50).save(f'/tmp/claude-0/-home-user/4744babf-c125-5966-bad9-1627dfb4bc20/scratchpad/spc-{f}.png')
