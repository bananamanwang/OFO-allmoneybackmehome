from pathlib import Path
import fitz
ROOT=Path(__file__).resolve().parents[2]
for kind,page,rect in [('home',13,(370,766,545,839.24)),('respite',2,(335,744,545,835.51))]:
 d=fitz.open(ROOT/f'scripts/intake/pdf-originals/{kind}.pdf')
 d[page].insert_image(fitz.Rect(*rect),filename=str(ROOT/f'scripts/intake/stamps/{kind}.png'),keep_proportion=True)
 d.save(ROOT/f'public/assets/{kind}.pdf',deflate=True)
 print(kind,'stamp inserted on page',page+1)
