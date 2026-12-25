import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const PUBLIC_DIR = resolve(ROOT, 'public');
const DIST_DIR = resolve(ROOT, 'dist');

const ALL_ROUTES = [
  'index.html',
  'color-tile/index.html',
  'color-tile/play/index.html',
  'daily/index.html',
  'daily/play/index.html',
  'blitz/index.html',
  'blitz/play/index.html',
  'leaderboard/index.html',
  'profile/index.html',
  'how-to-play/index.html',
  'games/2048/index.html',
  'games/2048/play/index.html',
  'games/stack-tower-3d/index.html',
  'games/stack-tower-3d/play/index.html',
  'games/block-fit/index.html',
  'games/block-fit/play/index.html',
  'games/word-sprint/index.html',
  'games/word-sprint/play/index.html',
  'games/marble-tilt-3d/index.html',
  'games/marble-tilt-3d/play/index.html',
  'games/cube-runner-3d/index.html',
  'games/cube-runner-3d/play/index.html',
  'games/world-cricket-league/index.html',
  'games/world-cricket-league/play/index.html',
  'games/memory-pulse/index.html',
  'games/memory-pulse/play/index.html',
  'games/tile-match/index.html',
  'games/tile-match/play/index.html',
  'games/reaction-tap/index.html',
  'games/reaction-tap/play/index.html',
  'games/snake-zen/index.html',
  'games/snake-zen/play/index.html',
];

describe('static & built artifacts compliance', () => {
  it('validates public static files, gh-pages deploy script, workflow example, and absence of .github/workflows', () => {
    expect(existsSync(resolve(ROOT, '.github/workflows'))).toBe(false);
    expect(existsSync(resolve(ROOT, 'docs/deploy-pages.workflow.yml.example'))).toBe(true);
    expect(existsSync(resolve(ROOT, 'scripts/deploy-gh-pages.sh'))).toBe(true);
    expect(existsSync(resolve(PUBLIC_DIR, '.nojekyll'))).toBe(true);

    const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));
    expect(pkg.version).toBe('5.52.0');
    expect(pkg.description).toContain('Two Minute Break');

    const deployScript = readFileSync(resolve(ROOT, 'scripts/deploy-gh-pages.sh'), 'utf8');
    expect(deployScript).toContain('G-MCNWDRV68J');
    expect(deployScript).toContain('VITE_H5_ADS_ENABLED:-true');
    expect(deployScript).toContain('https://api.rajchandra.me');
    expect(deployScript).toContain('gh-pages');
    expect(deployScript).toContain('.nojekyll');
    expect(deployScript).toContain('dist/${required}');
    expect(deployScript).toContain('deploy: Two Minute Break v${VERSION_STR}');
    for (const r of ALL_ROUTES) {
      expect(deployScript).toContain(r);
    }

    expect(readFileSync(resolve(PUBLIC_DIR, 'CNAME'), 'utf8').trim()).toBe('games.rajchandra.me');
    expect(readFileSync(resolve(PUBLIC_DIR, 'ads.txt'), 'utf8').trim()).toBe(
      'google.com, pub-8598751574376549, DIRECT, f08c47fec0942fa0'
    );
    expect(existsSync(resolve(PUBLIC_DIR, 'favicon.ico'))).toBe(true);
    expect(existsSync(resolve(PUBLIC_DIR, 'favicon-32x32.png'))).toBe(true);
    expect(existsSync(resolve(PUBLIC_DIR, 'favicon-16x16.png'))).toBe(true);
    expect(existsSync(resolve(PUBLIC_DIR, 'apple-touch-icon.png'))).toBe(true);
    expect(existsSync(resolve(PUBLIC_DIR, 'images/og-study-break.png'))).toBe(true);
    expect(existsSync(resolve(PUBLIC_DIR, '.well-known/llms.txt'))).toBe(true);
    for (const ogSlug of [
      'gaming-hub',
      'two-minute-break',
      'two-minutes-break',
      'leaderboard',
      'profile',
      'how-to-play',
      'cube-runner-3d',
      'snake-zen',
      '2048',
      'stack-tower-3d',
      'word-sprint',
      'color-tile',
      'daily',
      'blitz',
      'marble-tilt-3d',
      'world-cricket-league',
      'block-fit',
      'tile-match',
      'memory-pulse',
      'reaction-tap',
    ]) {
      expect(existsSync(resolve(PUBLIC_DIR, `images/og/${ogSlug}.png`))).toBe(true);
    }
    for (const slug of [
      'cube-runner-3d',
      'snake-zen',
      '2048',
      'stack-tower-3d',
      'word-sprint',
      'color-tile',
      'marble-tilt-3d',
      'world-cricket-league',
      'block-fit',
      'tile-match',
      'memory-pulse',
      'reaction-tap',
    ]) {
      expect(existsSync(resolve(PUBLIC_DIR, `images/app-icons/${slug}.webp`))).toBe(true);
    }

    const robots = readFileSync(resolve(PUBLIC_DIR, 'robots.txt'), 'utf8');
    expect(robots).toContain('Sitemap: https://games.rajchandra.me/sitemap.xml');
    expect(robots).toContain('OAI-SearchBot');
    expect(robots).toContain('PerplexityBot');
    expect(robots).toContain('ClaudeBot');
    expect(robots).toContain('GPTBot');

    const llms = readFileSync(resolve(PUBLIC_DIR, 'llms.txt'), 'utf8');
    expect(llms).toContain('# Two Minute Break');
    expect(llms).toContain('https://games.rajchandra.me/games/snake-zen/');
    expect(llms).toContain('https://games.rajchandra.me/games/stack-tower-3d/');
    expect(llms).toContain('https://games.rajchandra.me/games/marble-tilt-3d/');
    expect(llms).toContain('https://games.rajchandra.me/games/cube-runner-3d/');
    expect(llms).toContain('https://games.rajchandra.me/games/world-cricket-league/');

    const llmsFull = readFileSync(resolve(PUBLIC_DIR, 'llms-full.txt'), 'utf8');
    expect(llmsFull).toContain('Two Minute Break — Full Game Rules, Controls & Reference');

    const manifest = JSON.parse(readFileSync(resolve(PUBLIC_DIR, 'manifest.json'), 'utf8'));
    expect(manifest.name).toBe('Two Minute Break');
    expect(manifest.short_name).toBe('2MB');
    expect(manifest.start_url).toBe('/?pwa_launch=homescreen');
    expect(manifest.shortcuts.map((s) => s.url)).toEqual([
      '/games/snake-zen/?pwa_launch=shortcut_snake',
      '/games/2048/?pwa_launch=shortcut_2048',
      '/games/stack-tower-3d/?pwa_launch=shortcut_stack_tower',
      '/games/block-fit/?pwa_launch=shortcut_block_fit',
    ]);
    expect(JSON.stringify(manifest)).not.toMatch(/utm_/i);

    const sw = readFileSync(resolve(PUBLIC_DIR, 'serviceWorker.js'), 'utf8');
    expect(sw).toContain("const CACHE_NAME = 'two-minute-break-v5.52.0'");
    expect(sw).toContain("key.startsWith('color-tile-')");
    expect(sw).toContain("key.startsWith('study-break-')");
    expect(sw).toContain("key.startsWith('gaming-hub-')");
    expect(sw).toContain("key.startsWith('two-minutes-break-')");
    expect(sw).toContain("key.startsWith('two-minute-break-')");
    expect(sw).toContain('/color-tile/');
    expect(sw).toContain('/leaderboard/');
    expect(sw).toContain('/profile/');
    expect(sw).toContain('/games/2048/');
    expect(sw).toContain('/games/stack-tower-3d/');
    expect(sw).toContain('/games/block-fit/');
    expect(sw).toContain('/games/word-sprint/');
    expect(sw).toContain('/games/marble-tilt-3d/');
    expect(sw).toContain('/games/cube-runner-3d/');
    expect(sw).toContain('/games/world-cricket-league/');
    expect(sw).toContain('/games/memory-pulse/');
    expect(sw).toContain('/games/tile-match/');
    expect(sw).toContain('/games/reaction-tap/');
    expect(sw).toContain('/games/snake-zen/');
    expect(sw).toContain('api.rajchandra.me');

    const sitemap = readFileSync(resolve(PUBLIC_DIR, 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<lastmod>2026-12-25</lastmod>');
    expect(sitemap).toContain('https://games.rajchandra.me/');
    expect(sitemap).toContain('https://games.rajchandra.me/color-tile/');
    expect(sitemap).toContain('https://games.rajchandra.me/daily/');
    expect(sitemap).toContain('https://games.rajchandra.me/blitz/');
    expect(sitemap).toContain('https://games.rajchandra.me/leaderboard/');
    expect(sitemap).toContain('https://games.rajchandra.me/profile/');
    expect(sitemap).toContain('https://games.rajchandra.me/how-to-play/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/2048/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/stack-tower-3d/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/block-fit/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/word-sprint/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/marble-tilt-3d/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/cube-runner-3d/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/world-cricket-league/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/memory-pulse/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/tile-match/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/reaction-tap/');
    expect(sitemap).toContain('https://games.rajchandra.me/games/snake-zen/');
  });

  it('validates all 18 built routes, SEO/AEO tags, JSON-LD, fallback DOM, and bundle hygiene when dist/ exists', () => {
    if (!existsSync(resolve(DIST_DIR, 'index.html'))) {
      return;
    }

    for (const r of ALL_ROUTES) {
      const html = readFileSync(resolve(DIST_DIR, r), 'utf8');
      expect(html).toContain('https://api.rajchandra.me');
      expect(html).toContain('https://games.rajchandra.me/');
      expect(html).toContain('Baloo+2');
      expect(html).toContain('Nunito+Sans');
      expect(html).not.toContain('UA-99147431-10');
      expect(html.toLowerCase()).not.toContain('smartlook');
      expect(html.toLowerCase()).not.toContain('mixpanel');

      // Single non-duplicated SEO tags
      expect(html.match(/<title>/gi)?.length).toBe(1);
      expect(html.match(/<link rel="canonical"/gi)?.length).toBe(1);
      expect(html.match(/<meta name="description"/gi)?.length).toBe(1);
      expect(html.match(/<link rel="apple-touch-icon"/gi)?.length).toBe(1);
      expect(html).toContain('/favicon.ico');
      expect(html).toContain('/apple-touch-icon.png');
      expect(html).toContain('/images/og/');
      expect(html).toContain('?v=2"');
      expect(html).toContain('<meta property="og:site_name" content="Two Minute Break" />');
      expect(html).toContain('content="summary_large_image"');
      expect(html).toContain('type="text/plain" href="https://games.rajchandra.me/llms.txt"');

      // Parseable Schema.org JSON-LD graph
      const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
      expect(ldMatch).not.toBeNull();
      const jsonLd = JSON.parse(ldMatch[1]);
      expect(jsonLd['@context']).toBe('https://schema.org');
      expect(Array.isArray(jsonLd['@graph']) && jsonLd['@graph'].length).toBeGreaterThanOrEqual(2);

      // Non-empty visible first-byte static fallback inside #root + no-flash guard
      expect(html).toContain('html.gh-js .gh-static-fallback{display:none!important}');
      expect(html).toContain("document.documentElement.classList.add('gh-js')");
      expect(html).toContain('<div id="root"><main class="gh-static-fallback"');
      expect(html).toContain('<h1');
      expect(html).toContain('<a href="/games/snake-zen/">');
    }

    expect(existsSync(resolve(DIST_DIR, '.nojekyll'))).toBe(true);
    expect(existsSync(resolve(DIST_DIR, 'llms.txt'))).toBe(true);
    expect(existsSync(resolve(DIST_DIR, '.well-known/llms.txt'))).toBe(true);
    expect(existsSync(resolve(DIST_DIR, 'llms-full.txt'))).toBe(true);
    expect(existsSync(resolve(DIST_DIR, 'images/og-study-break.png'))).toBe(true);
    expect(existsSync(resolve(DIST_DIR, 'images/og/gaming-hub.png'))).toBe(true);
    expect(existsSync(resolve(DIST_DIR, 'images/og/leaderboard.png'))).toBe(true);
    expect(existsSync(resolve(DIST_DIR, 'images/og/profile.png'))).toBe(true);
    expect(existsSync(resolve(DIST_DIR, 'images/og/how-to-play.png'))).toBe(true);
    expect(existsSync(resolve(DIST_DIR, 'images/og/world-cricket-league.png'))).toBe(true);
    expect(readFileSync(resolve(DIST_DIR, 'CNAME'), 'utf8').trim()).toBe('games.rajchandra.me');
    expect(readFileSync(resolve(DIST_DIR, 'ads.txt'), 'utf8').trim()).toContain('pub-8598751574376549');

    const version = JSON.parse(readFileSync(resolve(DIST_DIR, 'version.json'), 'utf8'));
    expect(version.version).toBe('5.52.0');

    const assetFiles = readdirSync(resolve(DIST_DIR, 'assets')).filter((f) => f.endsWith('.js'));
    const allJs = assetFiles.map((f) => readFileSync(resolve(DIST_DIR, 'assets', f), 'utf8')).join('\n');
    expect(allJs).toContain('G-MCNWDRV68J');
    expect(allJs).not.toContain('UA-99147431-10');
    expect(allJs.toLowerCase()).not.toContain('smartlook');
    expect(allJs.toLowerCase()).not.toContain('mixpanel');
  });
});
