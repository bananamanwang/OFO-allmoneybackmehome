import {cpSync,copyFileSync,mkdirSync,readdirSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
// Stamp the published footer at build time using the Taiwan calendar date.
const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
const revisionDate=`${Number(parts.year)-1911}.${parts.month}.${parts.day}`;
const appPath=root+'public/intake-app.js';
const app=readFileSync(appPath,'utf8');
const credit=/網站製作人 王瑄葆 \d{2,3}\.\d{2}\.\d{2}/;
if(!credit.test(app))throw new Error('Cannot find the website footer revision date.');
writeFileSync(appPath,app.replace(credit,`網站製作人 王瑄葆 ${revisionDate}`));
mkdirSync(root+'dist',{recursive:true});
for(const entry of readdirSync(root+'dist'))rmSync(root+'dist/'+entry,{recursive:true,force:true});
cpSync(root+'public',root+'dist',{recursive:true});
copyFileSync(root+'public/intake.html',root+'dist/index.html');
console.log('Static intake site built; no runtime API or patient data.');
