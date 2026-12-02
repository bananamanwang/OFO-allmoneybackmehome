from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
from lxml import etree
from docx import Document
from docx.shared import Inches,Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH,WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
ROOT=Path(__file__).resolve().parents[2]
TITLE='財團法人老五老基金會附設雲林縣私立老五老綜合長照機構'
with ZipFile(ROOT/'public/templates/cover.docx') as z:logo=z.read('word/media/image1.jpeg')
for key in ['basic']:
 path=ROOT/f'public/templates/{key}.docx';d=Document(path);p=d.paragraphs[0]
 # Replace only the existing organization banner, leaving document titles and tables intact.
 if key=='cover' and len(d.paragraphs)>1 and d.paragraphs[1].text==TITLE:
  extra=d.paragraphs[1]._p;extra.getparent().remove(extra)
 for x in list(p._p):p._p.remove(x)
 p.alignment=WD_ALIGN_PARAGRAPH.LEFT
 p.paragraph_format.space_before=Pt(0);p.paragraph_format.space_after=Pt(0);p.paragraph_format.line_spacing=Pt(18)
 p.paragraph_format.tab_stops.add_tab_stop(Inches(.96))
 r=p.add_run();shape=r.add_picture(BytesIO(logo),width=Inches(.82))
 inline=shape._inline
 anchor=OxmlElement('wp:anchor')
 for attr,val in {'distT':'0','distB':'0','distL':'0','distR':'0','simplePos':'0','relativeHeight':'0','behindDoc':'0','locked':'0','layoutInCell':'1','allowOverlap':'1'}.items():anchor.set(attr,val)
 simple=OxmlElement('wp:simplePos');simple.set('x','0');simple.set('y','0');anchor.append(simple)
 for axis,ref,offset in [('H','column','0'),('V','paragraph','-152400')]:
  pos=OxmlElement('wp:position'+axis);pos.set('relativeFrom',ref);off=OxmlElement('wp:posOffset');off.text=offset;pos.append(off);anchor.append(pos)
 for child in list(inline):
  if child.tag==qn('wp:docPr'):anchor.append(OxmlElement('wp:wrapNone'))
  anchor.append(child)
 inline.getparent().replace(inline,anchor)
 p.add_run('\t')
 r=p.add_run(TITLE);r.bold=True;r.font.name='標楷體';r.font.size=Pt(13)
 r._r.get_or_add_rPr().rFonts.set(qn('w:eastAsia'),'標楷體')
 pos=OxmlElement('w:position');pos.set(qn('w:val'),'12');r._r.get_or_add_rPr().append(pos)
 # Save only changed XML/media parts, keeping every unrelated original part byte-identical.
 out=BytesIO();d.save(out)
 with ZipFile(path) as old,ZipFile(out) as new:
  items={i.filename:(i,old.read(i.filename)) for i in old.infolist()}
  for i in new.infolist():
   if i.filename in ['word/document.xml','word/_rels/document.xml.rels','[Content_Types].xml'] or i.filename not in items:items[i.filename]=(i,new.read(i.filename))
 with ZipFile(path,'w') as z:
  for i,b in items.values():z.writestr(i,b)
print('Three organization banners use the same original OFO logo and exact organization name.')

from pathlib import Path
from zipfile import ZipFile
from io import BytesIO
from docx import Document
from docx.shared import Inches,Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
ROOT=Path(__file__).resolve().parents[2]
TITLE='財團法人老五老基金會附設雲林縣私立老五老綜合長照機構'
with ZipFile(ROOT/'public/templates/cover.docx') as z:logo=z.read('word/media/image1.jpeg')
def plain(p,text,size):
 for x in list(p._p):p._p.remove(x)
 p.alignment=WD_ALIGN_PARAGRAPH.CENTER;p.paragraph_format.space_before=Pt(0);p.paragraph_format.space_after=Pt(0);p.paragraph_format.line_spacing=Pt(size+4)
 r=p.add_run(text);r.bold=True;r.font.size=Pt(size);r.font.name='標楷體';r._r.get_or_add_rPr().rFonts.set(qn('w:eastAsia'),'標楷體')
for key in ['cover','dispatch']:
 path=ROOT/f'public/templates/{key}.docx';d=Document(path);p=d.paragraphs[0]
 if key=='cover':
  if len(d.paragraphs)>1 and d.paragraphs[1].text==TITLE:
   extra=d.paragraphs[1]._p;extra.getparent().remove(extra)
  for x in list(p._p):p._p.remove(x)
  p.alignment=WD_ALIGN_PARAGRAPH.CENTER;p.paragraph_format.space_before=Pt(0);p.paragraph_format.space_after=Pt(0);p.paragraph_format.line_spacing=None
  p.add_run().add_picture(BytesIO(logo),width=Inches(.65))
  org=d.add_paragraph();plain(org,TITLE,16);p._p.addnext(org._p)
 else:
  plain(p,TITLE,13)
  title=next(x for x in d.paragraphs if x.text=='居家服務派案單')
  plain(title,'居家服務派案單',13);p._p.addnext(title._p)
 out=BytesIO();d.save(out)
 with ZipFile(path) as old,ZipFile(out) as new:
  items={i.filename:(i,old.read(i.filename)) for i in old.infolist()}
  for i in new.infolist():
   if i.filename in ['word/document.xml','word/_rels/document.xml.rels','[Content_Types].xml'] or i.filename not in items:items[i.filename]=(i,new.read(i.filename))
 with ZipFile(path,'w') as z:
  for i,b in items.values():z.writestr(i,b)
