import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const PUBLIC_DIR = resolve(ROOT, 'public');
const DIST_DIR = resolve(ROOT, 'dist');

describe('static & built artifacts compliance', () => {
  it('validates public static files, gh-pages deploy script, workflow example, and absence of .github/workflows', () => {
    expect(existsSync(resolve(ROOT, '.github/workflows'))).toBe(false);
    expect(existsSync(resolve(ROOT, 'docs/deploy-pages.workflow.yml.example'))).toBe(true);
    expect(existsSync(resolve(ROOT, 'scripts/deploy-gh-pages.sh'))).toBe(true);
    expect(existsSync(resolve(PUBLIC_DIR, '.nojekyll'))).toBe(true);

    const deployScript = readFileSync(resolve(ROOT, 'scripts/deploy-gh-pages.sh'), 'utf8');
    expect(deployScript).toContain('G-MCNWDRV68J');
    expect(deployScript).toContain('VITE_H5_ADS_ENABLED:-true');
    expect(deployScript).toContain('https://api.rajchandra.me');
    expect(deployScript).toContain('gh-pages');
    expect(deployScript).toContain('.nojekyll');
    expect(deployScript).toContain('dist/${required}');

    expect(readFileSync(resolve(PUBLIC_DIR, 'CNAME'), 'utf8').trim()).toBe('color-tile.rajchandra.me');
    expect(readFileSync(resolve(PUBLIC_DIR, 'ads.txt'), 'utf8').trim()).toBe(
      'google.com, pub-8598751574376549, DIRECT, f08c47fec0942fa0'
    );

    const manifest = JSON.parse(readFileSync(resolve(PUBLIC_DIR, 'manifest.json'), 'utf8'));
    expect(manifest.start_url).toBe('/?pwa_launch=homescreen');
    expect(manifest.shortcuts.map((s) => s.url)).toEqual([
      '/daily/?pwa_launch=shortcut_daily',
      '/blitz/?pwa_launch=shortcut_blitz',
    ]);
    expect(JSON.stringify(manifest)).not.toMatch(/utm_/i);

    const sw = readFileSync(resolve(PUBLIC_DIR, 'serviceWorker.js'), 'utf8');
    expect(sw).toContain("const CACHE_NAME = 'color-tile-v2.6.3'");
    expect(sw).toContain("key.startsWith('color-tile-')");
    expect(sw).toContain('api.rajchandra.me');
  });

  it('validates all 5 built routes and bundle hygiene when dist/ exists', () => {
    if (!existsSync(resolve(DIST_DIR, 'index.html'))) {
      return;
    }

    const routes = [
      'index.html',
      'daily/index.html',
      'blitz/index.html',
      'leaderboard/index.html',
      'how-to-play/index.html',
    ];
    for (const r of routes) {
      const html = readFileSync(resolve(DIST_DIR, r), 'utf8');
      expect(html).toContain('https://api.rajchandra.me');
      expect(html).not.toContain('UA-99147431-10');
      expect(html.toLowerCase()).not.toContain('smartlook');
      expect(html.toLowerCase()).not.toContain('mixpanel');
    }

    expect(existsSync(resolve(DIST_DIR, '.nojekyll'))).toBe(true);
    expect(readFileSync(resolve(DIST_DIR, 'CNAME'), 'utf8').trim()).toBe('color-tile.rajchandra.me');
    expect(readFileSync(resolve(DIST_DIR, 'ads.txt'), 'utf8').trim()).toContain('pub-8598751574376549');

    const version = JSON.parse(readFileSync(resolve(DIST_DIR, 'version.json'), 'utf8'));
    expect(version.version).toBe('2.6.3');

    const assetFiles = readdirSync(resolve(DIST_DIR, 'assets')).filter((f) => f.endsWith('.js'));
    const allJs = assetFiles.map((f) => readFileSync(resolve(DIST_DIR, 'assets', f), 'utf8')).join('\n');
    expect(allJs).toContain('G-MCNWDRV68J');
    expect(allJs).not.toContain('UA-99147431-10');
    expect(allJs.toLowerCase()).not.toContain('smartlook');
    expect(allJs.toLowerCase()).not.toContain('mixpanel');
  });
});
