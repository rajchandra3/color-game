import { describe, expect, it } from 'vitest';
import {
  BRAND_ICON_512_URL,
  GUIDE_GAME_SUMMARIES,
  HOW_TO_PLAY_FAQS,
  HUB_FAQS,
  OG_IMAGE_URL,
  ORGANIZATION_ENTITY,
  PLAY_ROUTE_PARENTS,
  ROUTE_SEO,
  SITE_NAME,
  SITE_ORIGIN,
  SITE_SHORT_NAME,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildRobotsTxt,
  buildRouteJsonLd,
  buildSeoHeadTags,
  buildSitemapXml,
  buildStaticFallbackHtml,
  escapeHtml,
  getRouteAppIconUrl,
  getRouteOgImageUrl,
  isPlaySubrouteKey,
  resolveCanonicalRouteKey,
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
    expect(SITE_NAME).toBe('Two Minute Break');
    expect(SITE_SHORT_NAME).toBe('2MB');
    expect(BRAND_ICON_512_URL).toBe('https://games.rajchandra.me/images/icons/icon-512x512.png');
    expect(ORGANIZATION_ENTITY['@type']).toBe('Organization');
    expect(getRouteOgImageUrl('leaderboard/index.html')).toBe('https://games.rajchandra.me/images/og/leaderboard.png');
    expect(getRouteOgImageUrl('profile/index.html')).toBe('https://games.rajchandra.me/images/og/profile.png');
    expect(getRouteOgImageUrl('how-to-play/index.html')).toBe('https://games.rajchandra.me/images/og/how-to-play.png');
    expect(getRouteOgImageUrl('unknown')).toBe('https://games.rajchandra.me/images/og/gaming-hub.png');
    expect(getRouteAppIconUrl('games/cube-runner-3d/index.html')).toBe(
      'https://games.rajchandra.me/images/app-icons/cube-runner-3d.webp'
    );
    expect(getRouteAppIconUrl('index.html')).toBe(BRAND_ICON_512_URL);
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
    expect(hubTypes).toContain('Organization');
    expect(hubTypes).toContain('WebSite');
    expect(hubTypes).toContain('CollectionPage');
    expect(hubTypes).toContain('ItemList');
    expect(hubTypes).toContain('FAQPage');
    expect(hubTypes).toContain('BreadcrumbList');

    const websiteNode = hub['@graph'].find((n) => n['@type'] === 'WebSite');
    expect(websiteNode.potentialAction['@type']).toBe('SearchAction');
    expect(websiteNode.potentialAction.target.urlTemplate).toBe(
      'https://games.rajchandra.me/?q={search_term_string}'
    );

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
    expect(cricketFaq.mainEntity).toHaveLength(3);

    const prism = buildRouteJsonLd('games/cube-runner-3d/index.html');
    const prismVideo = prism['@graph'].find((n) => Array.isArray(n['@type']) && n['@type'].includes('VideoGame'));
    expect(prismVideo.name).toBe('Prism Rush');
    expect(prismVideo.alternateName).toBe('Cube Runner 3D');
    expect(prismVideo.thumbnailUrl).toBe('https://games.rajchandra.me/images/app-icons/cube-runner-3d.webp');

    const leaderboard = buildRouteJsonLd('leaderboard/index.html');
    expect(leaderboard['@graph'][0]['@type']).toBe('CollectionPage');
    expect(leaderboard['@graph'][0].primaryImageOfPage.url).toBe(
      'https://games.rajchandra.me/images/og/leaderboard.png'
    );
    const profile = buildRouteJsonLd('profile/index.html');
    expect(profile['@graph'][0]['@type']).toBe('ProfilePage');
    expect(profile['@graph'][0].primaryImageOfPage.url).toBe(
      'https://games.rajchandra.me/images/og/profile.png'
    );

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
      expect(head).toContain('type="text/plain" href="https://games.rajchandra.me/llms-full.txt"');
      expect(head).toContain('<link rel="icon" href="/favicon.ico" sizes="48x48 32x32 16x16" />');
      expect(head).toContain('<link rel="icon" type="image/svg+xml" href="/images/logo.svg" />');
      expect(head).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />');
      expect(head).toContain(`${expectedOg}?v=2`);
      expect(head).toContain('<meta property="og:site_name" content="Two Minute Break" />');
      expect(head).not.toContain('content="Two Minutes Break"');
      expect(head).toContain('<meta name="twitter:site" content="@raj_chandra3" />');
      expect(head).toContain('html.gh-js .gh-static-fallback{display:none!important}');
      expect(head).toContain("document.documentElement.classList.add('gh-js')");
      expect(head).toContain('<script type="application/ld+json">');

      const fallback = buildStaticFallbackHtml(key);
      expect(fallback).toContain('<main class="gh-static-fallback"');
      expect(fallback).toContain('Two Minute Break — Free Browser Games');
      expect(fallback).not.toContain('Two Minutes Break');
      expect(fallback).toContain('<h1');
      expect(fallback).toContain('/games/snake-zen/');
      expect(fallback).toContain('/how-to-play/');
    }

    const llms = buildLlmsTxt();
    expect(llms).toContain('# Two Minute Break');
    expect(llms).toContain('twelve instant-play games (five in 3D)');
    expect(llms).toContain('Prism Rush (formerly Cube Runner 3D)');
    expect(llms).toContain('https://games.rajchandra.me/leaderboard/');
    expect(llms).toContain('https://games.rajchandra.me/profile/');
    expect(llms).toContain('https://games.rajchandra.me/games/snake-zen/');
    expect(llms).toContain('https://games.rajchandra.me/games/stack-tower-3d/');
    expect(llms).toContain('https://games.rajchandra.me/games/marble-tilt-3d/');
    expect(llms).toContain('https://games.rajchandra.me/games/cube-runner-3d/');
    expect(llms).toContain('https://games.rajchandra.me/games/world-cricket-league/');
    expect(llms).toContain('https://games.rajchandra.me/llms-full.txt');

    const llmsFull = buildLlmsFullTxt();
    expect(llmsFull).toContain('# Two Minute Break — Full Game Rules, Controls & Reference');
    expect(llmsFull).toContain('### Snake Zen');
    expect(llmsFull).toContain('### World Cricket League');
    expect(llmsFull).toContain('## Frequently Asked Questions');
    expect(llmsFull).toContain('What is Two Minute Break?');

    const robots = buildRobotsTxt();
    expect(robots).toContain('# Two Minute Break — Search, Social Preview & AI Answer Engine Crawl Policy');
    expect(robots).toContain('User-agent: OAI-SearchBot');
    expect(robots).toContain('User-agent: PerplexityBot');
    expect(robots).toContain('User-agent: ClaudeBot');
    expect(robots).toContain('User-agent: Twitterbot');
    expect(robots).toContain('User-agent: WhatsApp');
    expect(robots).toContain('Sitemap: https://games.rajchandra.me/sitemap.xml');

    const sitemap = buildSitemapXml();
    for (const key of EXPECTED_ROUTES) {
      expect(sitemap).toContain(`<loc>${SITE_ORIGIN}${ROUTE_SEO[key].path}</loc>`);
      expect(sitemap).toContain(`<image:loc>${getRouteOgImageUrl(key)}</image:loc>`);
    }
    expect(sitemap).toContain('<lastmod>2026-12-25</lastmod>');
    expect(OG_IMAGE_URL).toBe('https://games.rajchandra.me/images/og/gaming-hub.png');

    // Direct /play/ subroutes inherit rich OG cards while canonicalizing to parent game routes
    expect(Object.keys(PLAY_ROUTE_PARENTS)).toHaveLength(14);
    expect(isPlaySubrouteKey('games/snake-zen/play/index.html')).toBe(true);
    expect(isPlaySubrouteKey('games/snake-zen/index.html')).toBe(false);
    expect(resolveCanonicalRouteKey('games/snake-zen/play/index.html')).toBe(
      'games/snake-zen/index.html'
    );
    for (const [playKey, parentKey] of Object.entries(PLAY_ROUTE_PARENTS)) {
      const playHead = buildSeoHeadTags(playKey);
      const parentPath = ROUTE_SEO[parentKey].path;
      expect(playHead).toContain(`<link rel="canonical" href="${SITE_ORIGIN}${parentPath}" />`);
      expect(playHead).toContain(`<meta property="og:url" content="${SITE_ORIGIN}${parentPath}play/" />`);
      expect(playHead).toContain('content="noindex, follow, max-image-preview:large');
      expect(playHead).toContain(`${getRouteOgImageUrl(parentKey)}?v=2`);
      expect(buildStaticFallbackHtml(playKey)).toContain(escapeHtml(ROUTE_SEO[parentKey].h1));
      expect(buildRouteJsonLd(playKey)['@context']).toBe('https://schema.org');
      // Sitemap excludes /play/ subroutes so Google indexes only canonical game pages
      expect(sitemap).not.toContain(`<loc>${SITE_ORIGIN}${parentPath}play/</loc>`);
    }
  });
});
