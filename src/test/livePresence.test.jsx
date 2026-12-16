import React from 'react';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LivePresencePill } from '../components/LivePresencePill.jsx';
import {
  PRESENCE_STORAGE_KEY,
  derivePresenceLabel,
  getPresenceSessionId,
  heartbeatGamePresence,
  sendPresenceLeaveBeacon,
} from '../services/presence.js';

afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

describe('presence service & LivePresencePill', () => {
  it('generates and persists a valid session id and derives labels safely', () => {
    const sid1 = getPresenceSessionId();
    const sid2 = getPresenceSessionId();
    expect(sid1).toBe(sid2);
    expect(sid1).toMatch(/^gh_[0-9a-f]{16}$/);
    expect(window.sessionStorage.getItem(PRESENCE_STORAGE_KEY)).toBe(sid1);

    expect(derivePresenceLabel({ user: { name: 'Raj Chandra' } })).toBe('Raj Chandra');
    expect(derivePresenceLabel({ user: { name: { firstName: 'Anjali', lastName: 'Gupta' } } })).toBe('Anjali Gupta');
    expect(derivePresenceLabel({ user: { displayName: 'Kishore' } })).toBe('Kishore');
    expect(derivePresenceLabel(null)).toBe('');
  });

  it('posts heartbeat and leave beacons cleanly and handles network errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        error: false,
        data: {
          gameId: 'cube-runner-3d',
          activeCount: 2,
          players: [
            { id: 'p1', initials: 'RC', color: '#2D6A4F' },
            { id: 'p2', initials: 'AG', color: '#B55D3D' },
          ],
        },
      }),
    });

    const snap = await heartbeatGamePresence({
      gameId: 'cube-runner-3d',
      label: 'Raj Chandra',
      fetchImpl: fetchMock,
    });
    expect(snap).toEqual({
      gameId: 'cube-runner-3d',
      activeCount: 2,
      players: [
        { id: 'p1', initials: 'RC', color: '#2D6A4F' },
        { id: 'p2', initials: 'AG', color: '#B55D3D' },
      ],
    });
    expect(await heartbeatGamePresence({ gameId: '', fetchImpl: fetchMock })).toBeNull();

    const failFetch = vi.fn().mockRejectedValue(new Error('offline'));
    expect(await heartbeatGamePresence({ gameId: 'snake-zen', fetchImpl: failFetch })).toBeNull();

    const beaconSpy = vi.fn(() => true);
    Object.defineProperty(navigator, 'sendBeacon', { value: beaconSpy, configurable: true });
    expect(sendPresenceLeaveBeacon('cube-runner-3d')).toBe(true);
    expect(beaconSpy).toHaveBeenCalledTimes(1);
    expect(sendPresenceLeaveBeacon('')).toBe(false);
  });

  it('renders stacked avatars, overflow badge, and playing count in LivePresencePill', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        error: false,
        data: {
          gameId: 'cube-runner-3d',
          activeCount: 6,
          players: [
            { id: '1', initials: 'RC', color: '#2D6A4F' },
            { id: '2', initials: 'AG', color: '#B55D3D' },
            { id: '3', initials: 'KR', color: '#2E6F8E' },
            { id: '4', initials: 'P4', color: '#7A5195' },
          ],
        },
      }),
    });

    const { unmount } = render(
      <LivePresencePill gameId="cube-runner-3d" auth={{ user: { name: 'Raj Chandra' } }} />
    );

    await waitFor(() => {
      expect(screen.getByTestId('live-presence-pill')).toBeInTheDocument();
    });
    expect(screen.getByTestId('live-presence-pill')).toHaveTextContent('5 playing with you');
    expect(screen.getAllByTestId('live-presence-avatar')).toHaveLength(4);
    expect(screen.getByTestId('live-presence-overflow')).toHaveTextContent('+2');

    unmount();
  });

  it('renders "1 playing with you" when activeCount is 2', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        error: false,
        data: {
          gameId: '2048',
          activeCount: 2,
          players: [
            { id: '1', initials: 'RC', color: '#2D6A4F' },
            { id: '2', initials: 'AG', color: '#B55D3D' },
          ],
        },
      }),
    });

    render(<LivePresencePill gameId="2048" auth={{ user: { name: 'Raj Chandra' } }} />);
    await waitFor(() => {
      expect(screen.getByTestId('live-presence-pill')).toHaveTextContent('1 playing with you');
    });
  });

  it('renders singular "1 player active" when solo and nothing when gameId is empty', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        error: false,
        data: {
          gameId: 'snake-zen',
          activeCount: 1,
          players: [{ id: '1', initials: 'RC', color: '#2D6A4F' }],
        },
      }),
    });

    const { rerender } = render(<LivePresencePill gameId="snake-zen" auth={null} />);
    await waitFor(() => {
      expect(screen.getByTestId('live-presence-pill')).toHaveTextContent('1 player active');
    });

    rerender(<LivePresencePill gameId="" auth={null} />);
    expect(screen.queryByTestId('live-presence-pill')).not.toBeInTheDocument();
  });

  it('has zero invalid /92 or /88 Tailwind opacity classes in src/pages/*.jsx', () => {
    const pagesDir = resolve(__dirname, '../pages');
    const pageFiles = readdirSync(pagesDir).filter((file) => file.endsWith('.jsx'));
    expect(pageFiles.length).toBeGreaterThan(0);

    const invalidOpacityMatches = [];
    for (const file of pageFiles) {
      const content = readFileSync(resolve(pagesDir, file), 'utf8');
      const matches = content.match(/\/(?:92|88)\b/g);
      if (matches) {
        invalidOpacityMatches.push({ file, matches });
      }
    }

    expect(invalidOpacityMatches).toEqual([]);
  });
});
