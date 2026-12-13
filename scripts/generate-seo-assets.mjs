import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
} from '../src/config/seoMetadata.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(__dirname, '..', 'public');
mkdirSync(publicDir, { recursive: true });

const files = [
  ['llms.txt', buildLlmsTxt()],
  ['llms-full.txt', buildLlmsFullTxt()],
  ['robots.txt', buildRobotsTxt()],
  ['sitemap.xml', buildSitemapXml()],
];

for (const [filename, content] of files) {
  const outPath = resolve(publicDir, filename);
  writeFileSync(outPath, content, 'utf8');
  console.log(`[seo-assets] wrote ${outPath}`);
}
