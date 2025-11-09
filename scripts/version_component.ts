#!/usr/bin/env -S node --loader ts-node/esm
import fs from 'node:fs'; import crypto from 'node:crypto';
const file = process.argv[2]; if(!file||!fs.existsSync(file)){ console.error('Usage: pnpm tsx scripts/version_component.ts <file>'); process.exit(1); }
const content = fs.readFileSync(file,'utf8'); const hash=crypto.createHash('sha256').update(content).digest('hex');
console.log(`${Date.now()}-${hash.slice(0,8)}`);
