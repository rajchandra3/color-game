import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import {
  DEFAULT_APP_SHARE_URL,
  DEFAULT_APP_SHARE_TITLE,
  DEFAULT_APP_SHARE_TEXT,
  isRunningAsInstalledPwa,
  isIosDevice,
  getInstallInstructions,
  resolveShareUrl,
  shareTwoMinuteBreak,
} from '../services/pwaInstall';
import { AppShell } from '../components/AppShell';

function mockDisplayMode(mode) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: mode ? query === `(display-mode: ${mode})` : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

describe('pwaInstall helpers', () => {
  it('detects installed PWA display modes and iOS standalone flag', () => {
    expect(isRunningAsInstalledPwa(null)).toBe(false);
    expect(isRunningAsInstalledPwa({ navigator: {}, matchMedia: () => ({ matches: false }) })).toBe(false);
    expect(isRunningAsInstalledPwa({ navigator: { standalone: true } })).toBe(true);
    expect(
      isRunningAsInstalledPwa({
        navigator: {},
        matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }),
      })
    ).toBe(true);
    expect(
      isRunningAsInstalledPwa({
        navigator: {},
        matchMedia: (q) => ({ matches: q === '(display-mode: fullscreen)' }),
      })
    ).toBe(true);
    expect(
      isRunningAsInstalledPwa({
        navigator: {},
        matchMedia: (q) => ({ matches: q === '(display-mode: window-controls-overlay)' }),
      })
    ).toBe(true);
    expect(
      isRunningAsInstalledPwa({
        navigator: {},
        matchMedia: () => {
          throw new Error('unsupported');
        },
      })
    ).toBe(false);
  });

  it('detects iOS devices and returns platform-specific install instructions', () => {
    expect(isIosDevice({ navigator: { userAgent: '' } })).toBe(false);
    expect(isIosDevice({ navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' } })).toBe(true);
    expect(isIosDevice({ navigator: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 5 } })).toBe(true);
    expect(isIosDevice({ navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 } })).toBe(false);

    expect(
      getInstallInstructions({ navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' } })
    ).toContain('Safari');
    expect(
      getInstallInstructions({ navigator: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' } })
    ).toContain('Install app');
  });

  it('strips pwa_launch and agent_bypass when resolving share URL', () => {
    expect(resolveShareUrl(null)).toBe(DEFAULT_APP_SHARE_URL);
    expect(resolveShareUrl({ location: { href: '' } })).toBe(DEFAULT_APP_SHARE_URL);
    expect(resolveShareUrl({ location: { href: 'not-a-valid-url' } })).toBe(DEFAULT_APP_SHARE_URL);
    expect(
      resolveShareUrl({
        location: { href: 'https://games.rajchandra.me/?pwa_launch=homescreen&agent_bypass=true&view=3d' },
      })
    ).toBe('https://games.rajchandra.me/?view=3d');
  });

  it('uses native navigator.share, handles AbortError cancel, falls back to clipboard, or returns none', async () => {
    const shareFn = vi.fn().mockResolvedValue(undefined);
    const nativeRes = await shareTwoMinuteBreak({
      win: { location: { href: 'https://games.rajchandra.me/?pwa_launch=homescreen' } },
      nav: { share: shareFn },
    });
    expect(nativeRes).toEqual({
      ok: true,
      method: 'native',
      url: 'https://games.rajchandra.me/',
    });
    expect(shareFn).toHaveBeenCalledWith({
      title: DEFAULT_APP_SHARE_TITLE,
      text: DEFAULT_APP_SHARE_TEXT,
      url: 'https://games.rajchandra.me/',
    });

    const abortErr = Object.assign(new Error('cancelled'), { name: 'AbortError' });
    const abortRes = await shareTwoMinuteBreak({
      url: 'https://games.rajchandra.me/games/2048/',
      nav: { share: vi.fn().mockRejectedValue(abortErr) },
    });
    expect(abortRes).toEqual({
      ok: false,
      cancelled: true,
      method: 'native',
      url: 'https://games.rajchandra.me/games/2048/',
    });

    const writeText = vi.fn().mockResolvedValue(undefined);
    const fallbackRes = await shareTwoMinuteBreak({
      url: 'https://games.rajchandra.me/',
      nav: {
        share: vi.fn().mockRejectedValue(new Error('failed')),
        clipboard: { writeText },
      },
    });
    expect(fallbackRes).toEqual({ ok: true, method: 'clipboard', url: 'https://games.rajchandra.me/' });
    expect(writeText).toHaveBeenCalledWith('https://games.rajchandra.me/');

    const clipFailRes = await shareTwoMinuteBreak({
      url: 'https://games.rajchandra.me/',
      nav: { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } },
    });
    expect(clipFailRes).toEqual({ ok: false, method: 'clipboard', url: 'https://games.rajchandra.me/' });

    const noneRes = await shareTwoMinuteBreak({
      url: 'https://games.rajchandra.me/',
      nav: {},
    });
    expect(noneRes).toEqual({ ok: false, method: 'none', url: 'https://games.rajchandra.me/' });
  });
});

describe('AppShell PWA install and share CTAs', () => {
  const originalMatchMedia = window.matchMedia;
  const originalClipboard = navigator.clipboard;
  const originalShare = navigator.share;

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    mockDisplayMode(null);
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true, writable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    Object.defineProperty(navigator, 'share', { value: originalShare, configurable: true, writable: true });
    Object.defineProperty(navigator, 'clipboard', { value: originalClipboard, configurable: true, writable: true });
    vi.unstubAllGlobals();
  });

  it('shows install and share CTAs in browser mode, hides header share, and shows manual hint when no prompt', async () => {
    render(
      <AppShell routeKey="hub" contentGroup="gaming_hub" showVaultRail={false}>
        <div>Hub</div>
      </AppShell>
    );

    expect(screen.getByTestId('footer-install-app-btn')).toBeInTheDocument();
    expect(screen.getByTestId('footer-share-app-btn')).toBeInTheDocument();
    expect(screen.queryByTestId('header-share-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mobile-header-share-btn')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('footer-install-app-btn'));
    expect(screen.getByTestId('mobile-menu-drawer')).toBeInTheDocument();
    expect(screen.getByTestId('drawer-install-app-btn')).toBeInTheDocument();
    expect(screen.getByTestId('drawer-install-hint')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('drawer-share-app-btn'));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
      expect(screen.getByTestId('drawer-share-app-btn')).toHaveTextContent('Link Copied');
    });
  });

  it('invokes deferred beforeinstallprompt and hides install CTAs after acceptance', async () => {
    render(
      <AppShell routeKey="hub" contentGroup="gaming_hub" showVaultRail={false}>
        <div>Hub</div>
      </AppShell>
    );

    const promptEvent = new Event('beforeinstallprompt');
    promptEvent.prompt = vi.fn().mockResolvedValue(undefined);
    promptEvent.userChoice = Promise.resolve({ outcome: 'accepted' });

    act(() => {
      window.dispatchEvent(promptEvent);
    });

    fireEvent.click(screen.getByTestId('footer-install-app-btn'));
    await waitFor(() => {
      expect(promptEvent.prompt).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.queryByTestId('footer-install-app-btn')).not.toBeInTheDocument();
    });
  });

  it('shows header share buttons and hides install CTAs when running as installed PWA', async () => {
    mockDisplayMode('standalone');
    const shareFn = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: shareFn, configurable: true, writable: true });

    render(
      <AppShell routeKey="hub" contentGroup="gaming_hub" showVaultRail={false}>
        <div>Hub</div>
      </AppShell>
    );

    expect(screen.queryByTestId('footer-install-app-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('header-share-btn')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-header-share-btn')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('header-share-btn'));
    await waitFor(() => {
      expect(shareFn).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    expect(screen.queryByTestId('drawer-install-app-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('drawer-share-app-btn')).toBeInTheDocument();
  });
});
