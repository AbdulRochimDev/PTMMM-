#!/usr/bin/env -S node --loader ts-node/esm
import fs from 'node:fs'; import path from 'node:path';
function list(d, acc=[]){ if(!fs.existsSync(d)) return acc; for(const f of fs.readdirSync(d)){ const p=path.join(d,f); const s=fs.statSync(p); s.isDirectory()? list(p,acc): acc.push(p);} return acc;}
const files=[...list('app'),...list('db'),...list('scripts')];
const md = '# AUTO-GENERATED COMPONENTS\n\n' + files.map(x=>'- '+x).join('\n') + '\n';
fs.writeFileSync('AUTO_COMPONENTS.md', md, 'utf8');
console.log('[docs] updated', files.length, 'entries');
