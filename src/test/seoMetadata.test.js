import { describe, expect, it } from 'vitest';
import {
  GUIDE_GAME_SUMMARIES,
  HOW_TO_PLAY_FAQS,
  HUB_FAQS,
  OG_IMAGE_URL,
  ROUTE_SEO,
  SITE_NAME,
  SITE_ORIGIN,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildRobotsTxt,
  buildRouteJsonLd,
  buildSeoHeadTags,
  buildSitemapXml,
  buildStaticFallbackHtml,
  escapeHtml,
  getRouteOgImageUrl,
  safeJsonLdStringify,
} from '../config/seoMetadata.js';

const EXPECTED_ROUTES = [
  'index.html',
  'color-tile/index.html',
  'daily/index.html',
  'blitz/index.html',
  'leaderboard/index.html',
  'profile/index.html',
  'how-to-play/index.html',
  'games/2048/index.html',
  'games/stack-tower-3d/index.html',
  'games/block-fit/index.html',
  'games/word-sprint/index.html',
  'games/marble-tilt-3d/index.html',
  'games/cube-runner-3d/index.html',
  'games/world-cricket-league/index.html',
  'games/memory-pulse/index.html',
  'games/tile-match/index.html',
  'games/reaction-tap/index.html',
  'games/snake-zen/index.html',
];

describe('seoMetadata registry, structured data, AEO fallbacks, and llms.txt builders', () => {
  it('defines SEO/AEO metadata for all 18 routes without exclamation marks or oversized titles', () => {
    expect(SITE_NAME).toBe('Two Minutes Break');
    expect(Object.keys(ROUTE_SEO).sort()).toEqual([...EXPECTED_ROUTES].sort());
    expect(HUB_FAQS).toHaveLength(6);
    expect(HOW_TO_PLAY_FAQS).toHaveLength(3);
    expect(GUIDE_GAME_SUMMARIES).toHaveLength(12);
    expect(GUIDE_GAME_SUMMARIES.map((g) => g.id)).toEqual([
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
    ]);

    for (const [key, entry] of Object.entries(ROUTE_SEO)) {
      expect(entry.title.length, `${key} title`).toBeGreaterThanOrEqual(25);
      expect(entry.title.length, `${key} title`).toBeLessThanOrEqual(70);
      expect(entry.description.length, `${key} description`).toBeGreaterThanOrEqual(90);
      expect(entry.description.length, `${key} description`).toBeLessThanOrEqual(175);
      expect(entry.title).not.toContain('!');
      expect(entry.description).not.toContain('!');
      expect(entry.path.startsWith('/')).toBe(true);
      expect(entry.path.endsWith('/')).toBe(true);
      expect(entry.breadcrumbs.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('builds valid Schema.org JSON-LD @graph across hub, games, guide, and leaderboard routes', () => {
    const hub = buildRouteJsonLd('index.html');
    expect(hub['@context']).toBe('https://schema.org');
    const hubTypes = hub['@graph'].map((n) => n['@type']);
    expect(hubTypes).toContain('WebSite');
    expect(hubTypes).toContain('CollectionPage');
    expect(hubTypes).toContain('ItemList');
    expect(hubTypes).toContain('FAQPage');
    expect(hubTypes).toContain('BreadcrumbList');

    const faqNode = hub['@graph'].find((n) => n['@type'] === 'FAQPage');
    expect(faqNode.mainEntity).toHaveLength(HUB_FAQS.length);

    const snake = buildRouteJsonLd('games/snake-zen/index.html');
    const snakeTypes = snake['@graph'].flatMap((n) => (Array.isArray(n['@type']) ? n['@type'] : [n['@type']]));
    expect(snakeTypes).toContain('VideoGame');
    expect(snakeTypes).toContain('WebApplication');
    expect(snakeTypes).toContain('HowTo');
    expect(snakeTypes).toContain('FAQPage');
    expect(snakeTypes).toContain('BreadcrumbList');
    const snakeVideo = snake['@graph'].find((n) => Array.isArray(n['@type']) && n['@type'].includes('VideoGame'));
    expect(snakeVideo.image).toBe('https://games.rajchandra.me/images/og/snake-zen.png');
    expect(snakeVideo.potentialAction['@type']).toBe('PlayAction');

    const cricket = buildRouteJsonLd('games/world-cricket-league/index.html');
    const cricketTypes = cricket['@graph'].flatMap((n) => (Array.isArray(n['@type']) ? n['@type'] : [n['@type']]));
    expect(cricketTypes).toContain('VideoGame');
    expect(cricketTypes).toContain('WebApplication');
    expect(cricketTypes).toContain('HowTo');
    expect(cricketTypes).toContain('FAQPage');
    expect(cricketTypes).toContain('BreadcrumbList');
    const cricketFaq = cricket['@graph'].find((n) => n['@type'] === 'FAQPage');
    expect(cricketFaq.mainEntity).toHaveLength(2);

    const guide = buildRouteJsonLd('how-to-play/index.html');
    const guideFaq = guide['@graph'].find((n) => n['@type'] === 'FAQPage');
    expect(guideFaq.mainEntity).toHaveLength(HOW_TO_PLAY_FAQS.length);

    expect(() => buildRouteJsonLd('missing.html')).toThrow('Unknown SEO route key');
    expect(() => buildSeoHeadTags('missing.html')).toThrow('Unknown SEO route key');
    expect(() => buildStaticFallbackHtml('missing.html')).toThrow('Unknown SEO route key');
  });

  it('builds escaped head tags, semantic first-byte #root fallback HTML, llms.txt, robots.txt, and sitemap.xml', () => {
    expect(escapeHtml(`<a "'&>`)).toBe('&lt;a &quot;&#39;&amp;&gt;');
    expect(escapeHtml(null)).toBe('');
    expect(safeJsonLdStringify({ html: '<script>' })).toBe('{"html":"\\u003cscript>"}');

    for (const key of EXPECTED_ROUTES) {
      const head = buildSeoHeadTags(key);
      const expectedOg = getRouteOgImageUrl(key);
      expect(head).toContain(`<link rel="canonical" href="${SITE_ORIGIN}${ROUTE_SEO[key].path}" />`);
      expect(head).toContain(expectedOg);
      expect(head).toContain('<meta property="og:image:type" content="image/png" />');
      expect(head).toContain('content="summary_large_image"');
      expect(head).toContain('type="text/plain" href="https://games.rajchandra.me/llms.txt"');
      expect(head).toContain('html.gh-js .gh-static-fallback{display:none!important}');
      expect(head).toContain("document.documentElement.classList.add('gh-js')");
      expect(head).toContain('<script type="application/ld+json">');

      const fallback = buildStaticFallbackHtml(key);
      expect(fallback).toContain('<main class="gh-static-fallback"');
      expect(fallback).toContain('Two Minutes Break — Free Browser Games');
      expect(fallback).toContain('<h1');
      expect(fallback).toContain('/games/snake-zen/');
      expect(fallback).toContain('/how-to-play/');
    }

    const llms = buildLlmsTxt();
    expect(llms).toContain('# Two Minutes Break');
    expect(llms).toContain('twelve quiet browser games (five in 3D)');
    expect(llms).toContain('https://games.rajchandra.me/games/snake-zen/');
    expect(llms).toContain('https://games.rajchandra.me/games/stack-tower-3d/');
    expect(llms).toContain('https://games.rajchandra.me/games/marble-tilt-3d/');
    expect(llms).toContain('https://games.rajchandra.me/games/cube-runner-3d/');
    expect(llms).toContain('https://games.rajchandra.me/games/world-cricket-league/');
    expect(llms).toContain('https://games.rajchandra.me/llms-full.txt');

    const llmsFull = buildLlmsFullTxt();
    expect(llmsFull).toContain('# Two Minutes Break — Full Game Rules, Controls & Reference');
    expect(llmsFull).toContain('### Snake Zen');
    expect(llmsFull).toContain('### World Cricket League');
    expect(llmsFull).toContain('## Frequently Asked Questions');
    expect(llmsFull).toContain('What is Two Minutes Break?');

    const robots = buildRobotsTxt();
    expect(robots).toContain('# Two Minutes Break — Search & AI Answer Engine Crawl Policy');
    expect(robots).toContain('User-agent: OAI-SearchBot');
    expect(robots).toContain('User-agent: PerplexityBot');
    expect(robots).toContain('User-agent: ClaudeBot');
    expect(robots).toContain('Sitemap: https://games.rajchandra.me/sitemap.xml');

    const sitemap = buildSitemapXml();
    for (const key of EXPECTED_ROUTES) {
      expect(sitemap).toContain(`<loc>${SITE_ORIGIN}${ROUTE_SEO[key].path}</loc>`);
      expect(sitemap).toContain(`<image:loc>${getRouteOgImageUrl(key)}</image:loc>`);
    }
    expect(sitemap).toContain('<lastmod>2026-12-15</lastmod>');
    expect(OG_IMAGE_URL).toBe('https://games.rajchandra.me/images/og/gaming-hub.png');
  });
});
