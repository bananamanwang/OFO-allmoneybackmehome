"""Match the supplied basic-information form without changing its table grid."""
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as E
ROOT=Path(__file__).resolve().parents[2]
p=ROOT/'public/templates/basic.docx'
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';ns={'w':W};w='{'+W+'}'
with ZipFile(p) as z:items=[(i,z.read(i.filename)) for i in z.infolist()]
with ZipFile(p,'w') as z:
 for info,b in items:
  if info.filename=='word/document.xml':
   d=E.fromstring(b);body=d.find(w+'body');paragraphs=body.findall(w+'p')
   # Keep the original OFO logo to the left and align the organization name beside it.
   for position in paragraphs[0].xpath('.//w:position',namespaces=ns):position.getparent().remove(position)
   # Explicit preserved spacing keeps the floating logo clear in both Word and web previews.
   for tab in paragraphs[0].xpath('.//w:tab',namespaces=ns):tab.getparent().remove(tab)
   for text in paragraphs[0].xpath('.//w:t',namespaces=ns):
    if '財團法人' in (text.text or ''):
     text.text='　'*6+text.text.lstrip();text.set('{http://www.w3.org/XML/1998/namespace}space','preserve')
   table=body.findall(w+'tbl')[0];rows=table.findall(w+'tr')
   # Keep two-line labels inside the template's original row heights across font fallbacks.
   for paragraph in table.xpath('.//w:p',namespaces=ns):
    pp=paragraph.find(w+'pPr')
    if pp is None:pp=E.Element(w+'pPr');paragraph.insert(0,pp)
    spacing=pp.find(w+'spacing')
    if spacing is None:spacing=E.SubElement(pp,w+'spacing')
    for a,v in [('line','360'),('lineRule','exact'),('before','0'),('after','0')]:spacing.set(w+a,v)
    snap=pp.find(w+'snapToGrid')
    if snap is None:snap=E.SubElement(pp,w+'snapToGrid')
    snap.set(w+'val','false')
   for row_index,row in enumerate(rows[:5]):
    for run in row.xpath('.//w:r[w:t]',namespaces=ns):
     # Match the template's 14 pt field text and 12 pt administrative line.
     rp=run.find(w+'rPr')
     if rp is None:rp=E.SubElement(run,w+'rPr');run.insert(0,rp)
     for tag in ['sz','szCs']:
      size=rp.find(w+tag)
      if size is None:size=E.SubElement(rp,w+tag)
      size.set(w+'val',('20' if '開案日期' in ''.join(run.xpath('.//w:t/text()',namespaces=ns)) else '24') if row_index==0 else '28')
   for t in rows[1].xpath('.//w:t',namespaces=ns):
    if t.text:t.text=t.text.replace('{{BIRTH_DATE}}','{{BASIC_BIRTH_DATE}}')
   b=E.tostring(d,encoding='UTF-8',xml_declaration=True,standalone=True)
  z.writestr(info,b)
print('Basic form reference layout applied.')
