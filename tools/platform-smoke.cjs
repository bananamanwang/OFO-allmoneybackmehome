'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const pages=['admin-tools/index.html','admin-tools/receipts/index.html','excel-checker/index.html','excel-checker/hourly/index.html','index.html','admin-tools/newcase/index.html','admin-tools/newcase/intake.html','admin-tools/monthly-report/index.html'];
const read=p=>fs.readFileSync(p,'utf8');
const extract=(s,a,b)=>{let i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j)};
for(const p of pages){const s=read(p);assert(s.includes('ofo-shared-brand'),p+' brand');assert(s.includes('ofo-shared-nav'),p+' navigation');assert(s.includes('data-ofo-page="monthly"'),p+' monthly nav');
 for(const m of s.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))if(m[1].trim())new vm.Script(m[1],{filename:p});
 for(const m of s.matchAll(/(?:src|href)="([^"]+)"/g)){const raw=m[1];if(!/platform\.(?:css|js)|ofo-official-logo\.png/.test(raw)||raw.startsWith('https:'))continue;assert(fs.existsSync(path.resolve(path.dirname(p),raw.split('?')[0])),p+' resource missing');}
}
for(const p of ['admin-tools/shared/platform.js','excel-checker/app.js','excel-checker/hourly/app.js','excel-checker/excel-parser.js','admin-tools/newcase/intake-app.js','admin-tools/newcase/intake-core.js','admin-tools/newcase/intake-documents.js','admin-tools/newcase/contract-core.js','admin-tools/monthly-report/core.js','admin-tools/monthly-report/app.js','admin-tools/monthly-report/export.js','admin-tools/monthly-report/workflow.js'])new vm.Script(read(p),{filename:p});
const h=read('admin-tools/index.html'),reg=extract(h,'function registryData(w)','function sourceData');
const r=new Function('const norm=v=>String(v??"").trim(),aoa=(w,n)=>w.Sheets[n],idstr=v=>/^\\d{1,5}$/.test(norm(v))?norm(v).padStart(5,"0"):"";'+reg+';return registryData')();
const sheet='新光代碼(D為日照)',wb=rows=>({SheetNames:[sheet],Sheets:{[sheet]:[['收費編號','姓名'],...rows]}});
let x=r(wb([['1','測試甲'],['2',''],['3','測試乙D']]));assert.equal(x.errors.length,0);assert.equal(x.reserved,1);assert.equal(x.byName.size,1);assert.equal(r(wb([['1','測試甲'],['1','']])).errors.length,1);assert(r(wb([['bad','']])).errors.length);
const core=read('admin-tools/monthly-report/core.js'),match=extract(core,'function matchWorkers','function pairSources'),pair=new Function('const str=v=>String(v??"").trim();'+match+';return matchWorkers')();
const a={name:'測試甲',employeeId:'001'},b={name:'測試甲',employeeId:'002'};assert.equal(pair([a,b],[b,a])[0][1].employeeId,'001');assert.throws(()=>pair([a],[b]));assert.equal(pair([a],[{name:'測試甲'}]).length,1);assert.throws(()=>pair([a,b],[{name:'測試甲'},b]));
const hourly=read('excel-checker/hourly/app.js'),sum=new Function(extract(hourly,'function summarize','function status')+';return summarize')();assert.equal(sum([{work:600,transport:30}]).adjustedTransport,-120);assert.equal(sum([{work:440,transport:100}]).over,60);
assert(h.includes('const wfLabels=["匯入原始明細","下載核對用明細","收據製作","匯入及確認差異","銀行代收"]'));
console.log('PASS: 8 pages, shared assets, 12 scripts, reserved IDs, identity matching, hourly formulas and workflow order.');
