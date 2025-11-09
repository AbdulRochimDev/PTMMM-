#!/usr/bin/env -S node --loader ts-node/esm
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE;

function sha256(s){ return crypto.createHash('sha256').update(s).digest('hex'); }

async function main(){
  const client = (SUPABASE_URL && SUPABASE_SERVICE_ROLE) ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE) : null;
  const exts = new Set(['.ts','.tsx','.sql','.md','.json','.yaml','.yml']);
  const roots = ['app','scripts','db'];
  const seenLocal = new Set();
  const hashes = [];

  for (const r of roots){
    if (!fs.existsSync(r)) continue;
    const stack=[r];
    while(stack.length){
      const cur=stack.pop();
      for (const f of fs.readdirSync(cur)){
        const p = path.join(cur,f);
        const st = fs.statSync(p);
        if (st.isDirectory()) stack.push(p);
        else {
          const ext = path.extname(p);
          if (exts.has(ext)){
            const content = fs.readFileSync(p,'utf8');
            const h = sha256(content);
            if (seenLocal.has(h)) { console.error('[dup] local hash duplicate:', p); process.exit(1); }
            seenLocal.add(h);
            hashes.push({kind: ext.slice(1), name: p, sha: h});
          }
        }
      }
    }
  }

  if (!client){ console.log('[warn] no supabase creds; remote check skipped'); return; }

  for (const it of hashes){
    const { data: d1 } = await client.from('generated_component_registry').select('id').eq('sha256', it.sha).limit(1);
    if (d1 && d1.length){ console.error('DUPLICATE_COMPONENT in registry:', it.name); process.exit(1); }
    const { data: d2 } = await client.from('generated_component_registry').select('id').eq('kind', it.kind).eq('name', it.name).limit(1);
    if (d2 && d2.length){ console.error('DUPLICATE_NAME in registry:', it.name); process.exit(1); }
  }
  console.log('Pre-generation validation passed');
}
main().catch(e=>{ console.error(e); process.exit(1); });
