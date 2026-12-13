import { trackPromotionSelected, trackPromotionViewed } from './analytics.js';

export const PERSONAL_PROMOS_ENABLED = false;

export const FIRST_PARTY_PROMOS = Object.freeze([
  Object.freeze({
    id: 'promo-day20',
    name: 'Day20',
    badge: 'Personal Finance',
    title: 'Plan monthly budgets & cashflow with Day20',
    body: 'Track planned expenses, recurring templates, and real-time runway by Raj Chandra.',
    ctaLabel: 'Open Day20',
    ctaUrl: 'https://day20.rajchandra.me/?utm_source=color-tile&utm_medium=promo_shuffle&utm_campaign=own_apps',
    affiliation: 'raj_chandra',
    accent: '#2F9E66',
  }),
  Object.freeze({
    id: 'promo-forkfolio',
    name: 'ForkFolio',
    badge: 'Portfolio Studio',
    title: 'Analyze equities & crypto holdings with ForkFolio',
    body: 'Unified net-worth analytics, XIRR tracking, and AI market insights across brokers.',
    ctaLabel: 'Explore ForkFolio',
    ctaUrl: 'https://forkfolio.rajchandra.me/?utm_source=color-tile&utm_medium=promo_shuffle&utm_campaign=own_apps',
    affiliation: 'raj_chandra',
    accent: '#2563EB',
  }),
  Object.freeze({
    id: 'promo-cgpa',
    name: 'CGPA Calculator',
    badge: 'Student Utility',
    title: 'Calculate GPA, CGPA & target grades instantly',
    body: 'Trusted by 1M+ university students for fast semester and cumulative grade planning.',
    ctaLabel: 'Try CGPA Calculator',
    ctaUrl: 'https://cgpa-calculator.rajchandra.me/?utm_source=color-tile&utm_medium=promo_shuffle&utm_campaign=own_apps',
    affiliation: 'raj_chandra',
    accent: '#E5484D',
  }),
  Object.freeze({
    id: 'promo-lia',
    name: 'Lia',
    badge: 'LinkedIn Studio',
    title: 'Grow consistently on LinkedIn with Lia',
    body: 'Voice-matched post drafting, series scheduling, and engagement analytics.',
    ctaLabel: 'Open Lia',
    ctaUrl: 'https://lia.rajchandra.me/?utm_source=color-tile&utm_medium=promo_shuffle&utm_campaign=own_apps',
    affiliation: 'raj_chandra',
    accent: '#0284C7',
  }),
  Object.freeze({
    id: 'promo-interact',
    name: 'Interact',
    badge: 'Live Polls & Q&A',
    title: 'Run live interactive rooms & Q&A with Interact',
    body: 'Real-time audience polls, sessions, and feedback boards built for fast talks.',
    ctaLabel: 'Open Interact',
    ctaUrl: 'https://interact.rajchandra.me/?utm_source=color-tile&utm_medium=promo_shuffle&utm_campaign=own_apps',
    affiliation: 'raj_chandra',
    accent: '#D97706',
  }),
  Object.freeze({
    id: 'promo-rajchandra',
    name: 'rajchandra.me',
    badge: 'Creator Studio',
    title: 'More tools & engineering notes by Raj Chandra',
    body: 'Discover open-source utilities, product experiments, and interactive web apps.',
    ctaLabel: 'Visit rajchandra.me',
    ctaUrl: 'https://rajchandra.me/?utm_source=color-tile&utm_medium=promo_shuffle&utm_campaign=own_apps',
    affiliation: 'raj_chandra',
    accent: '#18191D',
  }),
]);

export function resolvePromoLinkRel(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (host === 'rajchandra.me' || host.endsWith('.rajchandra.me')) {
      return 'noopener';
    }
  } catch {
    // Fallback
  }
  return 'noopener noreferrer';
}

export function createShuffledDeck(items = FIRST_PARTY_PROMOS, random = Math.random) {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const roll = Math.min(Math.max(Number(random()) || 0, 0), 0.999999999);
    const j = Math.floor(roll * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function pickPromo({ index, lastId = '', random = Math.random } = {}) {
  if (typeof index === 'number' && Number.isInteger(index) && index >= 0) {
    return FIRST_PARTY_PROMOS[index % FIRST_PARTY_PROMOS.length];
  }
  const pool = FIRST_PARTY_PROMOS.filter((p) => p.id !== lastId);
  const candidates = pool.length > 0 ? pool : FIRST_PARTY_PROMOS;
  const roll = Math.min(Math.max(Number(random()) || 0, 0), 0.999999999);
  return candidates[Math.floor(roll * candidates.length)];
}

export function reportPromoViewed(promo, context = {}, env = {}) {
  return trackPromotionViewed(promo, context, env);
}

export function reportPromoSelected(promo, context = {}, env = {}) {
  return trackPromotionSelected(promo, context, env);
}
