(function(root){'use strict';
const C=root.MonthlyCore,xml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const headers={A3:'編號',B3:'補助對象',C3:'CMS等級',D3:'身分別',E3:'照顧編號',F3:'照顧組合',G3:'服務頻率',H3:'居家服務',J3:'備註',H4:'核定補助次數',I4:'服務次數'};
let templatePromise;
function template(){if(!templatePromise)templatePromise=fetch('template.json?v='+encodeURIComponent(root.MonthlyVersion||'20261203-opt-1')).then(r=>{if(!r.ok)throw Error('月報表格式載入失敗。');return r.json();}).catch(e=>{templatePromise=null;throw e;});return templatePromise;}
function cell(ref,value,style){const attr=' r="'+ref+'" s="'+style+'"';if(value===''||value===null||value===undefined)return '<c'+attr+'/>';if(/^[CDHI][5-9]$|^[CDHI]\d{2,}$/.test(ref)&&/^\d+(?:\.\d+)?$/.test(String(value)))return '<c'+attr+'><v>'+Number(value)+'</v></c>';return '<c'+attr+' t="inlineStr"><is><t xml:space="preserve">'+xml(C.encodeExcelText(value))+'</t></is></c>';}
function rowHeight(values,widths){return Math.max(25,...values.map((value,i)=>{let lines=0;for(const line of String(value??'').split('\n')){const length=[...line].reduce((n,c)=>n+(/[^\x00-\x7f]/.test(c)?2:1),0);lines+=Math.max(1,Math.ceil(length/Math.max(4,widths[i]-2)));}return lines*15+8;}));}
const widths=[10,12,8,8,12,18,14,14,12,18],pageBudget=400;
function layout(r){const pages=[[]],warnings=[],breaks=[];let used=0,rowIndex=4;
 for(const c of r.clients){const services=c.services.length?c.services:[C.service()],heights=services.map(s=>rowHeight([c.caseNo,c.name,c.cms,c.welfare,C.serviceLabel(s),s.description,s.frequency,s.quota,s.actual,s.note],widths)),total=heights.reduce((a,b)=>a+b,0);
  if(used&&total<=pageBudget&&used+total>pageBudget){pages.push([]);breaks.push(rowIndex);used=0;}
  let chunk=null;
  services.forEach((s,i)=>{if(used&&used+heights[i]>pageBudget){pages.push([]);breaks.push(rowIndex);used=0;chunk=null;if(i)warnings.push(c.name+' 的服務跨頁，續頁會重複個案基本資料。');}
   if(!chunk){chunk={...C.clone(c),services:[],heights:[]};pages.at(-1).push(chunk);}chunk.services.push(C.clone(s));chunk.heights.push(heights[i]);used+=heights[i];rowIndex++;
   if(heights[i]>pageBudget)warnings.push(c.name+'｜'+C.serviceLabel(s)+' 文字較長，請檢查分頁或拆分備註。');
  });
 }
 return {pages,warnings:[...new Set(warnings)],breaks};
}
function pages(r,month){const plan=layout(r);return {html:plan.pages.map((clients,i)=>'<section class="report-page"><p class="page-label">第 '+(i+1)+'／'+plan.pages.length+' 頁</p>'+paper({...r,clients},month)+'</section>').join(''),count:plan.pages.length,warnings:plan.warnings};}
function worksheet(r,month,t){
 const plan=layout(r);const values={...headers,A1:C.labelMonth(month)+' 月報表',H1:r.name},merges=['A1:G2','H1:J2','A3:A4','B3:B4','C3:C4','D3:D4','E3:E4','F3:F4','G3:G4','H3:I3','J3:J4'];
 let rows=t.header.map(row=>'<row '+Object.entries(row.attrs).map(([k,v])=>k+'="'+xml(v)+'"').join(' ')+'>'+row.cells.map(c=>cell(c.r,values[c.r]||'',c.s)).join('')+'</row>').join(''),index=5;
 const widths=t.cols.map(c=>+c.width);
 for(const c of r.clients){const services=c.services.length?c.services:[C.service()],start=index,sameNote=services.every(s=>s.note===services[0].note);
  for(let i=0;i<services.length;i++){const s=services[i],v=[i?'':c.caseNo,i?'':c.name,i?'':c.cms,i?'':c.welfare,C.serviceLabel(s),s.description,s.frequency,s.quota,s.actual,sameNote&&i?'':s.note],height=rowHeight([c.caseNo,c.name,c.cms,c.welfare,C.serviceLabel(s),s.description,s.frequency,s.quota,s.actual,s.note],widths);if(height>409)throw Error(c.name+'的文字超過單列可列印高度，請分開備註後匯出。');rows+='<row r="'+index+'" ht="'+height+'" customHeight="1">'+v.map((x,j)=>cell(String.fromCharCode(65+j)+index,x,t.bodyStyles[j])).join('')+'</row>';index++;}
  if(index-start>1)for(const col of ['A','B','C','D',...(sameNote?['J']:[])])merges.push(col+start+':'+col+(index-1));
 }
 const last=Math.max(4,index-1),cols='<cols>'+t.cols.map(c=>'<col '+Object.entries(c).map(([k,v])=>k+'="'+xml(v)+'"').join(' ')+'/>').join('')+'</cols>';
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="'+C.NS+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:J'+last+'"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="25"/>'+cols+'<sheetData>'+rows+'</sheetData><mergeCells count="'+merges.length+'">'+merges.map(ref=>'<mergeCell ref="'+ref+'"/>').join('')+'</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.23622" right="0.23622" top="0.23622" bottom="0.23622" header="0" footer="0"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter/>'+ (plan.breaks.length?'<rowBreaks count="'+plan.breaks.length+'" manualBreakCount="'+plan.breaks.length+'">'+plan.breaks.map(id=>'<brk id="'+id+'" min="0" max="16383" man="1"/>').join('')+'</rowBreaks>':'')+'</worksheet>';
}
async function xlsx(r,month){
 const errors=C.issues(r,month).filter(x=>x.required);if(errors.length)throw Error(errors[0].message);const t=await template(),z=new root.JSZip();
 const name=r.name.replace(/[\\/*?:\[\]]/g,'').slice(0,31)||'月報表';
 z.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/></Types>');
 z.file('_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 z.file('xl/workbook.xml','<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="'+C.NS+'" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="'+xml(C.encodeExcelText(name))+'" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">&apos;'+xml(name.replaceAll("'","''"))+'&apos;!$A$1:$J$'+(4+r.clients.reduce((n,c)=>n+Math.max(1,c.services.length),0))+'</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">&apos;'+xml(name.replaceAll("'","''"))+'&apos;!$1:$4</definedName></definedNames><calcPr calcMode="auto" fullCalcOnLoad="1"/></workbook>');
 z.file('xl/_rels/workbook.xml.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>');
 z.file('xl/styles.xml',t.styles);z.file('xl/theme/theme1.xml',t.theme);z.file('xl/worksheets/sheet1.xml',worksheet(r,month,t));return z.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
const esc=xml;
function paper(r,month){return '<div class="paper"><div class="paper-title"><strong>'+esc(C.labelMonth(month))+' 月報表</strong><b>'+esc(r.name)+'</b></div><table class="report-table"><colgroup>'+[10,12,8,8,12,18,14,14,12,18].map(w=>'<col style="width:'+w+'%">').join('')+'</colgroup><thead><tr><th rowspan="2">編號</th><th rowspan="2">補助對象</th><th rowspan="2">CMS等級</th><th rowspan="2">身分別</th><th rowspan="2">照顧編號</th><th rowspan="2">照顧組合</th><th rowspan="2">服務頻率</th><th colspan="2">居家服務</th><th rowspan="2">備註</th></tr><tr><th>核定補助次數</th><th>服務次數</th></tr></thead><tbody>'+r.clients.map(c=>{const rows=c.services.length?c.services:[C.service()],n=rows.length,sameNote=rows.every(x=>x.note===rows[0].note);return rows.map((s,i)=>'<tr'+(c.heights?' style="height:'+c.heights[i]+'pt"':'')+'>'+(i?'':[c.caseNo,c.name,c.cms,c.welfare].map(v=>'<td rowspan="'+n+'">'+esc(v)+'</td>').join(''))+[C.serviceLabel(s),s.description,s.frequency,s.quota,s.actual].map((v,j)=>'<td'+(j===3?' class="quota-cell"':'')+'>'+esc(v).replaceAll('\n','<br>')+'</td>').join('')+(sameNote?(i?'':'<td rowspan="'+n+'">'+esc(s.note).replaceAll('\n','<br>')+'</td>'):'<td>'+esc(s.note).replaceAll('\n','<br>')+'</td>')+'</tr>').join('');}).join('')+'</tbody></table></div>';}
root.MonthlyExport={xlsx,paper,worksheet,pages,layout,rowHeight};
})(typeof window==='undefined'?globalThis:window);


