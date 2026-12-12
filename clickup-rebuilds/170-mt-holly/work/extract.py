# EDC's pictures from the Mt Holly design: each school's aerial and the closet photos, as the JPEGs EDC placed.
# usage: python3 -I extract.py design.pdf outdir
# Each is written as its own JPEG bytes. Decoding them to PNG made the job 13.8 MB and the set 14 MB (gap 18).
# The build places them as .jpg; a picture that is not a plain RGB JPEG is saved as a JPEG at quality 90.
import sys, pymupdf
d = pymupdf.open(sys.argv[1]); out = sys.argv[2]
NAMES = {28: 'aerial-brainerd', 33: 'aerial-folwell', 43: 'aerial-holbein',
         35: 'photo-folwell-loc2', 36: 'photo-folwell-loc1', 42: 'photo-holbein-loc1'}
for xref, name in NAMES.items():
    info = d.extract_image(xref)
    if info['ext'] in ('jpeg', 'jpg') and info.get('cs-name', 'DeviceRGB') in ('DeviceRGB', 'DeviceGray'):
        open(f'{out}/{name}.jpg', 'wb').write(info['image'])
        print(name, info['width'], info['height'], 'jpeg')
        continue
    pix = pymupdf.Pixmap(d, xref)
    if pix.n > 3 or pix.alpha: pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    pix.save(f'{out}/{name}.jpg', jpg_quality=90)
    print(name, pix.width, pix.height)
