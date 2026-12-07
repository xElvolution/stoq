// Copies the section art that exists into public/art and writes a manifest the pages read.
// Missing art is fine: pages fall back to the drawn Strata band.
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.env.STOQ_ART_DIR || '/workspace/stoq-art/sections';
const OUT = path.join(process.cwd(), 'public', 'art');
const SECTIONS = ['docs-header','coupons','splits','pools','farms','vaults','fixed-yield','loans','pre-ipo','dividend-floor','copy-trading','perps','onboarding','portfolio','markets','home-hero'];
fs.mkdirSync(OUT, { recursive: true });
const manifest = {};
for (const s of SECTIONS) {
  manifest[s] = {};
  for (const kind of ['banner', 'card']) {
    for (const ext of ['png', 'webp', 'jpg']) {
      const f = path.join(SRC, s, `${kind}.${ext}`);
      if (fs.existsSync(f) && fs.statSync(f).size > 1000) {
        const name = `${s}-${kind}.${ext}`;
        fs.copyFileSync(f, path.join(OUT, name));
        manifest[s][kind] = `/art/${name}`;
        break;
      }
    }
  }
}
fs.writeFileSync(path.join(process.cwd(), 'lib', 'art-manifest.json'), JSON.stringify(manifest, null, 2));
const have = Object.entries(manifest).flatMap(([s, v]) => Object.keys(v).map((k) => `${s}/${k}`));
console.log(`art synced: ${have.length} files`, have.join(', '));
