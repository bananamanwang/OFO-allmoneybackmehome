"use strict";
async function parseWorkbook(file) {
  const zip=await JSZip.loadAsync(await file.arrayBuffer());
  const readXml=async path => {
    const entry=zip.file(path); if(!entry) throw new Error(`缺少 ${path}`);
    return new DOMParser().parseFromString(await entry.async('text'),'application/xml');
  };
  const workbook=await readXml('xl/workbook.xml');
  const rels=await readXml('xl/_rels/workbook.xml.rels');
  const relMap=new Map([...rels.getElementsByTagNameNS('*','Relationship')].map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
  let shared=[];
  if(zip.file('xl/sharedStrings.xml')) {
    const ss=await readXml('xl/sharedStrings.xml');
    shared=[...ss.getElementsByTagNameNS('*','si')].map(si=>[...si.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join(''));
  }
  const sheets=[...workbook.getElementsByTagNameNS('*','sheet')];
  if(!sheets.length) throw new Error('找不到工作表');
  for(const sheetInfo of sheets) {
    const relId=sheetInfo.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id') || sheetInfo.getAttribute('r:id');
    let target=relMap.get(relId); if(!target) continue;
    target=target.replace(/^\//,''); if(!target.startsWith('xl/')) target=`xl/${target.replace(/^\.\//,'')}`;
    const sheet=await readXml(target);
    const cells=new Map();
    for(const c of sheet.getElementsByTagNameNS('*','c')) {
      const ref=c.getAttribute('r'), type=c.getAttribute('t');
      const v=c.getElementsByTagNameNS('*','v')[0];
      let value='';
      if(type==='s' && v) value=shared[Number(v.textContent)] || '';
      else if(type==='inlineStr') value=[...c.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('');
      else value=v?.textContent || '';
      if(value) cells.set(ref,value);
    }
    if([...cells.values()].some(value=>/班表年月\s*[:：]/.test(value))) return parseCells(cells,file.name);
  }
  throw new Error('所有工作表都找不到「班表年月」');
}

function parseCells(cells,fileName) {
  const values=[...cells.values()];
  const metaText=values.join('\n');
  const ym=metaText.match(/班表年月\s*[:：]\s*(\d{4})(\d{2})(\d{2})?(?!\d)/);
  if(!ym) throw new Error('找不到「班表年月」');
  const year=+ym[1], month=+ym[2];
  if(month<1 || month>12) throw new Error('班表月份無效');
  const reportStart=new Date(Date.UTC(year,month-1,ym[3]?+ym[3]:1));
  if(reportStart.getUTCMonth()!==month-1) throw new Error('班表起始日期無效');
  const reportEnd=ym[3]?new Date(+reportStart+27*86400000):new Date(Date.UTC(year,month,0));
  const employeeMatch=metaText.match(/員工姓名\s*[:：]\s*(.*?)\s+員工編號\s*[:：]/);
  const employeeIdMatch=metaText.match(/員工編號\s*[:：]\s*([^\s]+)/);
  const headerWorkMatch=metaText.match(/總工時\s*[:：]\s*([\d,]+)\s*分鐘/);
  const headerTransportMatch=metaText.match(/總交通\s*[:：]\s*([\d,]+)\s*分鐘/);
  const toMinutes = match => +(match?.[1]?.replaceAll(',','') || 0);
  const employee=employeeMatch?.[1]?.trim() || '未辨識';
  const employeeId=employeeIdMatch?.[1] || '—';
  const headerWork=toMinutes(headerWorkMatch);
  const headerTransport=toMinutes(headerTransportMatch);
  const employeeLeave=toMinutes(metaText.match(/員工請假總工時\s*[:：]\s*([\d,]+)\s*分鐘/));
  const clientLeave=toMinutes(metaText.match(/個案請假總工時\s*[:：]\s*([\d,]+)\s*分鐘/));
  const metadataWarnings=[];
  if(!employeeMatch?.[1]?.trim()) metadataWarnings.push('找不到員工姓名');
  if(!employeeIdMatch?.[1]) metadataWarnings.push('找不到員工編號');
  if(!headerWorkMatch) metadataWarnings.push('找不到表頭總工時');
  if(!headerTransportMatch) metadataWarnings.push('找不到表頭總交通');
  const records=[];
  for(const [ref,value] of cells) {
    const dm=value.match(/^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\(\s*星期[一二三四五六日]\s*\)\s*$/);
    if(!dm) continue;
    const pos=ref.match(/^([A-Z]+)(\d+)$/); if(!pos) continue;
    const col=pos[1], row=+pos[2];
    const workText=cells.get(`${col}${row+1}`) || '';
    const transportText=cells.get(`${col}${row+2}`) || '';
    const workMatch=workText.match(/工時\s*([\d,]+)\s*分鐘/);
    const transportMatch=transportText.match(/交通\s*([\d,]+)\s*分鐘/);
    if(workText && !workMatch) throw new Error(`無法辨識 ${value} 的工時欄`);
    if(transportText && !transportMatch) throw new Error(`無法辨識 ${value} 的交通欄`);
    const work=toMinutes(workMatch), transport=toMinutes(transportMatch);
    let recordYear=year;
    if(ym[3] && +dm[1]<month) recordYear++;
    const date=iso(new Date(Date.UTC(recordYear,+dm[1]-1,+dm[2])));
    if(date!==recordYear+'-'+pad(+dm[1])+'-'+pad(+dm[2])) throw new Error('每日日期無效：'+value);
    if(utcDate(date)<reportStart || utcDate(date)>reportEnd) throw new Error('每日日期超出報表期間：'+date);
    records.push({date,work,transport});
  }
  if(!records.length) throw new Error('找不到每日工時資料');
  records.sort((a,b)=>a.date.localeCompare(b.date));
  const sumWork=records.reduce((n,r)=>n+r.work,0), sumTransport=records.reduce((n,r)=>n+r.transport,0);
  return {name:fileName,year,month,reportStart:iso(reportStart),reportEnd:iso(reportEnd),employee,employeeId,headerWork,headerTransport,employeeLeave,clientLeave,metadataWarnings,records,sumWork,sumTransport,
    reconciled:headerWork===sumWork && headerTransport===sumTransport};
}


