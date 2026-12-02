"""Keep the dispatch form in the supplied single-header reference format."""
from pathlib import Path
from docx import Document
from docx.shared import Pt
from docx.oxml.ns import qn
ROOT=Path(__file__).resolve().parents[2]
path=ROOT/'public/templates/dispatch.docx'
d=Document(path); table=d.tables[0]
# Remove the cover-only row that an earlier revision inserted into this form.
for row in list(table.rows):
 if '開案日期：' in row.cells[0].text and '服務類型：' in row.cells[0].text:
  table._tbl.remove(row._tr)
def put(cell,text,bold=False):
 p=cell.paragraphs[0]
 for child in list(p._p):
  if child.tag!=qn('w:pPr'):p._p.remove(child)
 for extra in cell.paragraphs[1:]:cell._tc.remove(extra._p)
 r=p.add_run(text);r.font.name='標楷體';r.font.size=Pt(13);r.bold=bold
 r._r.get_or_add_rPr().rFonts.set(qn('w:eastAsia'),'標楷體')
# Restore the original first-row borders hidden by the cover-style header.
from docx.oxml import OxmlElement
for tc in table.rows[0]._tr.findall(qn('w:tc')):
 pr=tc.get_or_add_tcPr();borders=pr.find(qn('w:tcBorders'))
 if borders is None:borders=OxmlElement('w:tcBorders');pr.append(borders)
 for side in ['top','left','bottom','right']:
  e=borders.find(qn('w:'+side))
  if e is None:e=OxmlElement('w:'+side);borders.append(e)
  for a,v in [('val','single'),('sz','4'),('color','000000')]:e.set(qn('w:'+a),v)
# Access physical cells because the source table has merged grid columns.
from docx.table import _Cell
def cell(row,col):return _Cell(table.rows[row]._tr.findall(qn('w:tc'))[col],table)
for row,col,text in [
 (0,0,'案號：{{CASE_NO}}'),(0,1,'案主姓名：{{NAME}}'),
 (1,0,'主責居督：{{SUPERVISOR}}'),(1,1,'居服員姓名：{{WORKER}}'),
 (2,0,'案家住址：{{ADDRESS}}'),(3,0,'案家電話：{{PHONE}}'),
 (4,0,'緊急聯絡人：{{CONTACT1_NAME}}'),(4,1,'電話：{{CONTACT1_PHONE}}'),
 (5,0,'{{AGE_GROUP}}'),(6,0,'{{DISPATCH_WELFARE}}'),
 (7,0,'CMS：第 {{LEVEL}} 級'),(8,0,'{{DISEASES}}'),
 (9,0,'服務內容：{{SERVICE_TEXT}}'),(12,0,'派案日期：{{DISPATCH_DATE}}')]:put(cell(row,col),text)
put(cell(10,0),'其他注意事項：')
r=cell(10,0).paragraphs[0].add_run('派案單請勿給第三者看');r.bold=True;r.font.name='標楷體';r.font.size=Pt(13);r._r.get_or_add_rPr().rFonts.set(qn('w:eastAsia'),'標楷體')
d.save(path)
print('Dispatch reference format applied.')
