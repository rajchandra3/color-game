import React from 'react';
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
    expect(screen.getByTestId('live-presence-pill')).toHaveTextContent('6 playing with you');
    expect(screen.getAllByTestId('live-presence-avatar')).toHaveLength(4);
    expect(screen.getByTestId('live-presence-overflow')).toHaveTextContent('+2');

    unmount();
  });

  it('renders singular "1 playing now" when solo and nothing when gameId is empty', async () => {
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
      expect(screen.getByTestId('live-presence-pill')).toHaveTextContent('1 playing now');
    });

    rerender(<LivePresencePill gameId="" auth={null} />);
    expect(screen.queryByTestId('live-presence-pill')).not.toBeInTheDocument();
  });
});
