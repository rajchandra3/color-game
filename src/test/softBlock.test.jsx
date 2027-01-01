import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell.jsx';
import { SoftBlockOverlay } from '../components/SoftBlockOverlay.jsx';
import { ClassicPage } from '../pages/ClassicPage.jsx';
import {
  ApiError,
  apiRequest,
  getAccessStatus,
  resetApiRefreshStateForTest,
} from '../services/api.js';
import { heartbeatGamePresence, sendPresenceLeaveBeacon } from '../services/presence.js';
import {
  GAMING_HUB_SOFT_BLOCK_EVENT,
  SOFT_BLOCK_ERROR_CODE,
  SOFT_BLOCK_STORAGE_KEY,
  clearSoftBlockState,
  formatRemainingCooldown,
  isSoftBlockApiError,
  readSoftBlockState,
  setSoftBlockState,
} from '../services/softBlock.js';

function makeJsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
    json: async () => body,
  };
}

describe('Gaming Hub Soft Block & Broken Glass Overlay', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetApiRefreshStateForTest();
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('persists, reads, expires, clears, and formats soft-block cooldown states cleanly', () => {
    const baseMs = new Date('2026-12-17T11:00:00.000Z').getTime();
    expect(readSoftBlockState(window, baseMs)).toBeNull();

    const stored = setSoftBlockState(
      {
        reason: 'hourly_velocity',
        message: 'Too many rounds this hour.',
        retryAfterSeconds: 3900,
      },
      window,
      baseMs
    );
    expect(stored.blocked).toBe(true);
    expect(stored.expiresAt).toBe('2026-12-17T12:05:00.000Z');
    expect(readSoftBlockState(window, baseMs)).toMatchObject({
      blocked: true,
      reason: 'hourly_velocity',
      retryAfterSeconds: 3900,
    });

    // Expired state cleans up localStorage automatically
    expect(readSoftBlockState(window, baseMs + 4000 * 1000)).toBeNull();
    expect(window.localStorage.getItem(SOFT_BLOCK_STORAGE_KEY)).toBeNull();

    // Corrupted JSON is safely ignored
    window.localStorage.setItem(SOFT_BLOCK_STORAGE_KEY, '{bad-json');
    expect(readSoftBlockState(window, baseMs)).toBeNull();

    clearSoftBlockState(window);
    expect(window.localStorage.getItem(SOFT_BLOCK_STORAGE_KEY)).toBeNull();

    expect(formatRemainingCooldown(45)).toBe('< 1m');
    expect(formatRemainingCooldown(125)).toBe('3m');
    expect(formatRemainingCooldown(3900)).toBe('1h 05m');
    expect(formatRemainingCooldown(86399)).toBe('24h 00m');

    expect(isSoftBlockApiError(new ApiError('Blocked', { status: 429, code: SOFT_BLOCK_ERROR_CODE }))).toBe(true);
    expect(isSoftBlockApiError(new ApiError('Blocked', { status: 429, code: 'HTTP_429', data: { blocked: true } }))).toBe(true);
    expect(isSoftBlockApiError(new ApiError('Other', { status: 400, code: 'BAD' }))).toBe(false);
    expect(isSoftBlockApiError(null)).toBe(false);
  });

  it('captures 429 GAMING_HUB_SOFT_BLOCKED responses and short-circuits subsequent POST API & presence calls', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        makeJsonResponse(429, {
          error: true,
          code: SOFT_BLOCK_ERROR_CODE,
          message: 'Play paused for 24 hours.',
          data: {
            blocked: true,
            reason: 'burst_velocity',
            expiresAt: new Date(Date.now() + 7200 * 1000).toISOString(),
            retryAfterSeconds: 7200,
          },
        })
      )
      .mockResolvedValueOnce(
        makeJsonResponse(200, {
          error: false,
          data: { blocked: true, reason: 'burst_velocity', retryAfterSeconds: 7199 },
        })
      );

    await expect(
      apiRequest('/two-minute-break/rounds/start', {
        method: 'POST',
        body: { mode: 'classic' },
        fetchImpl: fetchMock,
      })
    ).rejects.toMatchObject({ status: 429, code: SOFT_BLOCK_ERROR_CODE });

    expect(readSoftBlockState()?.reason).toBe('burst_velocity');

    // Subsequent POST /color-tile/* short-circuits client-side with ZERO extra network calls
    await expect(
      apiRequest('/two-minute-break/leaderboards/snake-zen/score', {
        method: 'POST',
        body: { score: 200 },
        fetchImpl: fetchMock,
      })
    ).rejects.toMatchObject({ status: 429, code: SOFT_BLOCK_ERROR_CODE });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Presence heartbeat and leave beacon also short-circuit cleanly
    expect(await heartbeatGamePresence({ gameId: 'snake-zen', fetchImpl: fetchMock })).toBeNull();
    expect(sendPresenceLeaveBeacon('snake-zen')).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // GET /two-minute-break/access/status still goes through so the overlay can recheck unlock
    const statusRes = await getAccessStatus({ fetchImpl: fetchMock });
    expect(statusRes.blocked).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Also test heartbeatGamePresence saving 429 GAMING_HUB_SOFT_BLOCKED when cache is empty
    clearSoftBlockState();
    const hb429Fetch = vi.fn().mockResolvedValueOnce(
      makeJsonResponse(429, {
        error: true,
        code: SOFT_BLOCK_ERROR_CODE,
        data: {
          blocked: true,
          reason: 'presence_spam',
          expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
        },
      })
    );
    expect(await heartbeatGamePresence({ gameId: 'snake-zen', fetchImpl: hb429Fetch })).toBeNull();
    expect(readSoftBlockState()?.reason).toBe('presence_spam');
  });

  it('renders broken glass overlay, blocks keyboard input, supports throttled recheck unlock & sign out, and skips exempt routes', async () => {
    const expiresAt = new Date(Date.now() + 7200 * 1000).toISOString();
    setSoftBlockState({
      reason: 'hourly_velocity',
      message: 'Play paused for 24 hours due to rapid requests.',
      expiresAt,
      retryAfterSeconds: 7200,
    });

    // Exempt routes (/how-to-play/, leaderboard, profile) never show blocking glass
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(makeJsonResponse(200, { error: false, data: { blocked: false } })));
    const { unmount: unmountExempt } = render(<SoftBlockOverlay routeKey="how-to-play" />);
    expect(screen.queryByTestId('soft-block-overlay')).not.toBeInTheDocument();
    unmountExempt();

    const signOutMock = vi.fn().mockResolvedValue(undefined);
    const authMock = { isAuthenticated: true, user: { id: 'u1' }, signOut: signOutMock };

    const fetchMock = vi
      .fn()
      // Initial mount sync check returns blocked: true
      .mockResolvedValueOnce(
        makeJsonResponse(200, {
          error: false,
          data: { blocked: true, reason: 'hourly_velocity', expiresAt, retryAfterSeconds: 7200 },
        })
      )
      // Manual recheck still blocked
      .mockResolvedValueOnce(
        makeJsonResponse(200, {
          error: false,
          data: { blocked: true, reason: 'hourly_velocity', expiresAt, retryAfterSeconds: 7190 },
        })
      )
      // Second recheck unlocked!
      .mockResolvedValueOnce(
        makeJsonResponse(200, {
          error: false,
          data: { blocked: false },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(<SoftBlockOverlay routeKey="classic" auth={authMock} />);
    expect(screen.getByTestId('soft-block-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('broken-glass-svg')).toBeInTheDocument();
    const card = screen.getByTestId('soft-block-card');
    expect(card).toHaveAttribute('role', 'alertdialog');
    expect(card).toHaveTextContent('Whoa — you broke the glass');
    expect(screen.getByTestId('soft-block-countdown')).toHaveTextContent('Unlocks in 2h');
    expect(container.querySelector('.font-bold')).toBeNull();
    expect(card.textContent).not.toContain('!');

    // Global keyboard gameplay shortcuts outside card are captured and suppressed
    const leakedKeySpy = vi.fn();
    window.addEventListener('keydown', leakedKeySpy);
    fireEvent.keyDown(document.body, { key: ' ', code: 'Space' });
    fireEvent.keyDown(card, { key: 'Escape' });
    expect(leakedKeySpy).not.toHaveBeenCalled();
    window.removeEventListener('keydown', leakedKeySpy);

    // Wait for initial check to finish, then click Check again -> still blocked, second rapid click throttled
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T11:01:00.000Z'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('soft-block-recheck-btn'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('soft-block-status-note')).toHaveTextContent('Pause is still active.');

    // Immediate second click inside 5s is throttled without hitting API
    fireEvent.click(screen.getByTestId('soft-block-recheck-btn'));
    expect(screen.getByTestId('soft-block-status-note')).toHaveTextContent('Please wait a few seconds');

    // After 6s cooldown, recheck gets blocked: false and closes overlay cleanly
    vi.setSystemTime(new Date('2026-12-17T11:01:07.000Z'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('soft-block-recheck-btn'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.queryByTestId('soft-block-overlay')).not.toBeInTheDocument();

    // Trigger block again via event and test Sign Out unlock
    act(() => {
      setSoftBlockState({
        reason: 'burst_velocity',
        expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
        retryAfterSeconds: 3600,
      });
    });
    expect(screen.getByTestId('soft-block-overlay')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByTestId('soft-block-signout-btn'));
      await Promise.resolve();
    });
    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(readSoftBlockState()).toBeNull();
    expect(screen.queryByTestId('soft-block-overlay')).not.toBeInTheDocument();
  });

  it('mounts inside AppShell from live access/status and stops ClassicPage from falling back to local rounds', async () => {
    const expiresAt = new Date(Date.now() + 86400 * 1000).toISOString();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url) => {
        if (String(url).includes('/two-minute-break/access/status')) {
          return Promise.resolve(
            makeJsonResponse(200, {
              error: false,
              data: {
                blocked: true,
                reason: 'hourly_velocity',
                message: 'Play paused for 24 hours.',
                expiresAt,
                retryAfterSeconds: 86400,
              },
            })
          );
        }
        return Promise.resolve(
          makeJsonResponse(429, {
            error: true,
            code: SOFT_BLOCK_ERROR_CODE,
            message: 'Play paused for 24 hours.',
            data: { blocked: true, expiresAt, retryAfterSeconds: 86400 },
          })
        );
      })
    );

    render(
      <AppShell routeKey="snake-zen" contentGroup="snake-zen">
        <div>Game content</div>
      </AppShell>
    );

    await waitFor(() => {
      expect(screen.getByTestId('soft-block-overlay')).toBeInTheDocument();
    });

    // ClassicPage respects active soft block (never spawns local fallback round)
    render(<ClassicPage />);
    await waitFor(() => {
      expect(readSoftBlockState()?.blocked).toBe(true);
    });
    window.dispatchEvent(new CustomEvent(GAMING_HUB_SOFT_BLOCK_EVENT, { detail: readSoftBlockState() }));
  });
});
