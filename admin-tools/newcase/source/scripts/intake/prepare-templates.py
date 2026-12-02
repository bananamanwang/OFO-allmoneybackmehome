from pathlib import Path
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt
from copy import deepcopy
ROOT=Path(__file__).resolve().parents[2];SRC=Path('/workspace/scratch/60c2069ddbc5/tmp/newcase-docs')
def tok(k):return '{{'+k+'}}'
def put(p,text,size=None):
 rp=deepcopy(p.runs[0]._r.rPr) if p.runs and p.runs[0]._r.rPr is not None else None
 for r in list(p._p):
  if r.tag!=qn('w:pPr'):p._p.remove(r)
 r=p.add_run(text)
 if rp is not None:r._r.insert(0,rp)
 if size:r.font.size=Pt(size)
 r.font.name='標楷體';r._element.get_or_add_rPr().rFonts.set(qn('w:eastAsia'),'標楷體')
 return p

def cell(t,r,c):return t._tbl.findall(qn('w:tr'))[r].findall(qn('w:tc'))[c]
def paragraphs(c):return c.findall(qn('w:p'))
def setcell(t,r,c,text,size=11):
 tc=cell(t,r,c);ps=paragraphs(tc)
 from docx.text.paragraph import Paragraph
 p=Paragraph(ps[0],t);put(p,text,size)
 for other in ps[1:]:tc.remove(other)

def replacepara(d,old,new):
 for t in d.tables:
  seen=set()
  for row in t.rows:
   for c in row.cells:
    if c._tc in seen:continue
    seen.add(c._tc)
    for p in c.paragraphs:
     if old in p.text:put(p,p.text.replace(old,new))

def append_blank(t,r,c,text,size=10):
 tc=cell(t,r,c);p=OxmlElement('w:p');tc.append(p)
 from docx.text.paragraph import Paragraph
 pa=Paragraph(p,t);put(pa,text,size)
 pa.paragraph_format.space_before=Pt(0);pa.paragraph_format.space_after=Pt(0)

for file,key in [('01-封面-個案資料明細總表.docx','cover'),('02-個案基本資料表.docx','basic'),('05-00-居家服務派案單.docx','dispatch')]:
 d=Document(SRC/file);t=d.tables[0]
 if key=='cover':
  replacepara(d,'個案姓名：','個案姓名：'+tok('NAME'));replacepara(d,'案號：','案號：'+tok('CASE_NO'))
  replacepara(d,'開案日期：       \u3000\u3000\u3000服務類型：■居家服務  □居家喘息','開案日期：'+tok('COVER_OPEN_DATE')+' 服務類型：'+tok('TYPE_HOME')+'居家服務  '+tok('TYPE_RESPITE')+'居家喘息')
  for row in t.rows:
   for ce in row.cells:
    if '開案日期' in ce.text:
     for pp in ce.paragraphs:
      for rr in pp.runs:rr.font.size=Pt(18)
 elif key=='basic':
  for pp in d.paragraphs:
   for rr in pp.runs:
    if '雲林縣西螺區' in rr.text:rr.text=rr.text.replace('雲林縣西螺區','雲林縣　　區')
  setcell(t,0,0,'服務類型：'+tok('TYPE_HOME')+'居家服務'+tok('TYPE_RESPITE')+'居家喘息',11)
  setcell(t,0,1,'開案日期：'+tok('OPEN_DATE'),11);setcell(t,0,2,'案號：'+tok('CASE_NO'),11)
  for r,c,k in [(1,1,'NAME'),(1,3,'SEX'),(1,5,'BIRTH_DATE'),(2,1,'REG_ADDRESS'),(3,1,'ADDRESS'),(4,1,'PHONE'),(4,3,'ID')]:setcell(t,r,c,tok(k),11)
  for r,k in [(5,'EDU'),(6,'MARRIAGE'),(7,'LANGUAGE'),(8,'RELIGION'),(9,'LIVING'),(10,'HOUSING')]:
   for p in __import__('docx').table._Cell(cell(t,r,1),t).paragraphs:
    if p.text:
     import re
     counter=[0]
     def check(m):
      value=tok(k+'_CHECK'+str(counter[0]));counter[0]+=1;return value
     start=0
     if k=='HOUSING' and '違建' in p.text:start=3
     counter[0]=start
     put(p,re.sub('□',check,p.text))
  # Keep each welfare line, replacing only its variable values and check marks.
  c=__import__('docx').table._Cell(cell(t,11,1),t)
  for p in c.paragraphs:
   s=p.text
   if '身心障礙手冊' in s:put(p,tok('DISABILITY'),11)
   elif 'CMS等級' in s:put(p,tok('CMS'),11)
  for row,n in [(13,1),(14,2),(15,3)]:
   for col,k in [(1,'REL'),(2,'NAME'),(3,'PHONE'),(4,'ADDRESS'),(5,'NOTE')]:setcell(t,row,col,tok(f'CONTACT{n}_{k}'),10)
  a=d.tables[1]
  c=a.cell(1,0)
  replacements={'（一）生理':'HEALTH','（二）心理':'MENTAL','（三）經濟':'ECONOMIC','（四）人際':'SOCIAL'}
  for i,p in enumerate(c.paragraphs):
   for mark,k in replacements.items():
    if p.text.startswith(mark):
     if i+1<len(c.paragraphs):put(c.paragraphs[i+1],tok(k),9)
  append_blank(a,2,0,tok('FAMILY'),10);# Resources and map are always left blank.

  append_blank(a,4,0,tok('PLAN'),10)
  replacepara(d,'居服督導員：','居服督導員：'+tok('SUPERVISOR'))
 elif key=='dispatch':
  for r,c,label,k in [(0,0,'案號：','CASE_NO'),(0,1,'案主姓名：','NAME'),(1,0,'主責居督：','SUPERVISOR'),(1,1,'居服員姓名：','WORKER'),(2,0,'案家住址：','ADDRESS'),(3,0,'案家電話：','PHONE'),(4,0,'緊急聯絡人：','CONTACT1_NAME'),(4,1,'電話：','CONTACT1_PHONE')]:setcell(t,r,c,label+tok(k),11)
  setcell(t,5,0,tok('AGE_GROUP'),11);setcell(t,6,0,tok('DISPATCH_WELFARE'),11);setcell(t,7,0,'CMS：第'+tok('LEVEL')+'級',11)
  setcell(t,8,0,tok('DISEASES'),11)
  setcell(t,9,0,'服務內容：'+tok('SERVICE_TEXT'),13)
  for num in cell(t,10,0).findall('.//'+qn('w:numPr')):num.getparent().remove(num)
  setcell(t,12,0,'派案日期：'+tok('DISPATCH_DATE'),11)
 d.save(ROOT/f'public/templates/{key}.docx')
__import__('runpy').run_path(str(ROOT/'scripts/intake/apply-dispatch-header.py'))
__import__('runpy').run_path(str(ROOT/'scripts/intake/apply-organization-header.py'))
__import__('runpy').run_path(str(ROOT/'scripts/intake/apply-basic-reference.py'))
print('TEMPLATES_READY')
