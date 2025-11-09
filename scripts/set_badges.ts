// scripts/set_badges.ts
import fs from 'node:fs';

const owner = process.env.GITHUB_OWNER || 'your-org';
const repo = process.env.GITHUB_REPO || 'wms-logistik-ptm';
const files = ['CHANGELOG.md'];

for (const f of files) {
  if (!fs.existsSync(f)) continue;
  let s = fs.readFileSync(f, 'utf8');
  s = s.replace(/\{\{GITHUB_OWNER\}\}/g, owner).replace(/\{\{GITHUB_REPO\}\}/g, repo);
  fs.writeFileSync(f, s, 'utf8');
  console.log(`[badges] applied to ${f} with ${owner}/${repo}`);
}
