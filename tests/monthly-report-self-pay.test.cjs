const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),root=__dirname+'/..';
global.JSZip=require(root+'/excel-checker/assets/jszip.min.js');vm.runInThisContext(fs.readFileSync(root+'/admin-tools/monthly-report/core.js','utf8'));const C=MonthlyCore;
const template=JSON.parse(fs.readFileSync(root+'/admin-tools/monthly-report/template.json','utf8'));global.fetch=async()=>({ok:true,json:async()=>template});vm.runInThisContext(fs.readFileSync(root+'/admin-tools/monthly-report/export.js','utf8'));const E=MonthlyExport;
(async()=>{
 for(const code of ['BA07自費','BA07（自費）','BA07 (自費)','自費 BA07','（自費）BA07'])assert.deepEqual(C.parseServiceCode(code),{code:'BA07',selfPay:true});
 assert.deepEqual(C.parseServiceCode('BA07'),{code:'BA07',selfPay:false});assert(C.isSelfPay(C.service({code:'ZA15-1'})));
 const subsidy=C.service({code:'BA07',description:'協助沐浴與洗頭',frequency:'每週六次',quota:'27',actual:'7'}),self=C.service({code:'BA07自費',description:'協助沐浴與洗頭',frequency:'自費',quota:'0',actual:'3'});
 const client=C.client({name:'測試個案',caseNo:'DEMO',cms:'6',welfare:'一般戶',services:[subsidy,self]}),r=C.report({name:'格式測試員',clients:[client]});
 assert.notEqual(C.serviceKey(subsidy),C.serviceKey(self));assert.equal(C.serviceLabel(self),'BA07（自費）');assert.equal(self.code,'BA07');assert.equal(self.selfPay,true);
 assert(!C.issues(r,'2026-12').some(x=>x.key==='code'));
 const duplicated=C.clone(r);duplicated.clients[0].services.push(C.service({code:'BA07',selfPay:true}));assert(C.issues(duplicated,'2026-12').some(x=>x.key==='code'&&x.required));
 const scheduleCells=new Map([['A3','班表年月: 202612 員工姓名: 格式測試員 員工編號: DEMO'],['F3','總工時: 60分鐘'],['C5','12/1(星期二)'],['C8','測試個案(60) 09:00~10:00(0)\nBA07[1] BA07自費[2] （自費）BA07[3]']]);
 const schedule=C.schedule(scheduleCells,'self-pay.xlsx');assert.equal(schedule.clients[0].services.length,2);assert.equal(schedule.clients[0].services[0].planned,1);assert.equal(schedule.clients[0].services[1].planned,5);assert.equal(schedule.clients[0].services[1].selfPay,true);
 const diff=C.compare(r,schedule,'2026-12');assert.equal(diff.changes.length,0);const applied=C.apply(r,diff,{});
 assert.deepEqual(applied.clients[0].services.map(s=>[s.quota,s.actual,s.planned]),[['27','7',1],['0','3',5]]);
 assert.equal(C.compare(applied,schedule,'2026-12').changes.length,0);
 const onlySub={...schedule,clients:[C.client({name:'測試個案',services:[schedule.clients[0].services[0]]})]};const reduction=C.compare(applied,onlySub,'2026-12');assert.equal(reduction.changes.length,1);assert.equal(reduction.changes[0].kind,'removeService');assert.equal(reduction.changes[0].serviceId,self.id);assert(reduction.changes[0].detail.includes('自費'));
 const kept=C.apply(applied,reduction,{[reduction.changes[0].id]:'keep'});assert.equal(kept.clients[0].services.length,2);
 const noSelf=C.clone(r);noSelf.clients[0].services.pop();const addition=C.compare(noSelf,schedule,'2026-12');assert.equal(addition.changes.length,1);assert.equal(addition.changes[0].kind,'addService');assert.equal(addition.changes[0].data.selfPay,true);
 const sheet=E.worksheet(r,'2026-12',template),cells=new Map();for(const m of sheet.matchAll(/<c\b[^>]*r="([A-Z]+\d+)"[^>]*?(?:\/>|>([\s\S]*?)<\/c>)/g)){if(!m[2])continue;const t=m[2].match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1],v=m[2].match(/<v>(.*?)<\/v>/)?.[1];if(t!==undefined||v!==undefined)cells.set(m[1],C.decodeExcelText(t??v));}
 const imported=C.monthly(cells,[...sheet.matchAll(/<mergeCell ref="([^"]+)"/g)].map(x=>x[1]),'roundtrip.xlsx','格式測試員');assert.equal(imported.clients[0].services.length,2);assert.equal(imported.clients[0].services[1].selfPay,true);assert.equal(imported.clients[0].services[1].quota,'0');assert.equal(imported.clients[0].services[1].actual,'3');assert.equal(imported.clients[0].services[0].selfPay,false);
 cells.set('E6','BA07');assert.equal(C.monthly(cells,['B5:B6'],'frequency-selfpay.xlsx','格式測試員').clients[0].services[1].selfPay,true);
 const zip=await JSZip.loadAsync(await E.xlsx(r,'2026-12'));const xml=await zip.file('xl/worksheets/sheet1.xml').async('string');assert(xml.includes('BA07（自費）'));assert(E.paper(r,'2026-12').includes('BA07（自費）'));assert.equal(await zip.file('xl/styles.xml').async('string'),template.styles);
 const backup=C.normalize({schema:1,month:'2026-12',periods:[{month:'2026-12',reports:[r]}]});assert.equal(backup.periods[0].reports[0].clients[0].services[1].selfPay,true);
 const blankSelf=C.report({name:'格式測試員',clients:[C.client({name:'測試',services:[C.service({code:'BA07',selfPay:true})]})]});assert(!C.issues(blankSelf,'2026-12').some(x=>x.key==='quota'));
 console.log('Self-pay controls, code suffix parsing, separate subsidy/self-pay units, matching/decisions, unchanged counts, XLSX/preview markers and import round-trip verified.');
})().catch(e=>{console.error(e);process.exitCode=1;});
