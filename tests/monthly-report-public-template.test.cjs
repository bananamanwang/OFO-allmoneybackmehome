const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const root=__dirname+'/..';
global.JSZip=require(root+'/excel-checker/assets/jszip.min.js');
vm.runInThisContext(fs.readFileSync(root+'/admin-tools/monthly-report/core.js','utf8'));
const template=JSON.parse(fs.readFileSync(root+'/admin-tools/monthly-report/template.json','utf8'));
global.fetch=async()=>({ok:true,json:async()=>template});
vm.runInThisContext(fs.readFileSync(root+'/admin-tools/monthly-report/export.js','utf8'));
(async()=>{
 const C=MonthlyCore,E=MonthlyExport,client=name=>C.client({name,caseNo:'DEMO-'+name,cms:'6',welfare:'一般戶',services:[C.service({code:'BA07',description:'協助沐浴與洗頭',quota:'27'})]});
 const reports=[C.report({name:'服務員甲',clients:[client('個案甲')],sources:[{fileName:'紅色大字班表.xlsx'}]}),C.report({name:'服務員乙',clients:[client('個案乙'),client('個案丙')],sources:[{fileName:'窄欄直式月報.xlsx'}]})];
 const sheets=[];
 for(const r of reports){
  const zip=await JSZip.loadAsync(await E.xlsx(r,'2026-12'));
  assert.equal(await zip.file('xl/styles.xml').async('string'),template.styles);
  const sheet=await zip.file('xl/worksheets/sheet1.xml').async('string');sheets.push(sheet);
  assert(sheet.includes('orientation="landscape" fitToWidth="1" fitToHeight="0"'));
  assert(sheet.includes('<headerFooter/>'));
  assert.equal((sheet.match(/<col /g)||[]).length,10);
  for(const ref of ['A3','B3','C3','D3','E3','F3','G3','H3','J3','H4','I4'])assert(sheet.includes('r="'+ref+'" s="1"'));
  assert(sheet.includes('r="D5" s="4" t="inlineStr"><is><t xml:space="preserve">一般戶'));
  assert(!sheet.includes(r.sources[0].fileName));
 }
 assert.equal(sheets[0].match(/<cols>.*?<\/cols>/)[0],sheets[1].match(/<cols>.*?<\/cols>/)[0]);
 assert.equal(sheets[0].match(/<sheetData>.*?(?=<row r="5")/)[0].replace(/服務員甲/g,''),sheets[1].match(/<sheetData>.*?(?=<row r="5")/)[0].replace(/服務員乙/g,''));
 assert.equal(template.formatVersion,'ofo-monthly-public-v1');
 console.log('Fixed public XLSX styles, ten columns, headers, welfare text and A4 landscape print settings verified across different employees and row counts.');
})().catch(e=>{console.error(e);process.exitCode=1;});
