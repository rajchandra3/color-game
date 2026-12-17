import React, { useState } from 'react';

export function sanitizeAvatarUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function resolveUserAvatarUrl(user) {
  if (!user || typeof user !== 'object') return null;
  return sanitizeAvatarUrl(user.avatarUrl || user.picture || user.photoURL || null);
}

export function derivePlayerInitials(name = 'Player') {
  const parts = String(name || 'Player')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function PlayerAvatar({
  src = null,
  name = 'Player',
  initials = '',
  avatarColor = '#2D6A4F',
  sizeClass = 'h-10 w-10 text-xs',
  ringClass = '',
  testId = undefined,
}) {
  const [failedSrc, setFailedSrc] = useState('');
  const safeSrc = sanitizeAvatarUrl(src);
  const showImage = Boolean(safeSrc && failedSrc !== safeSrc);
  const fallbackInitials = initials || derivePlayerInitials(name);

  return (
    <div
      data-testid={testId}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-mono font-semibold text-white select-none ${sizeClass} ${ringClass}`.trim()}
      style={showImage ? undefined : { backgroundColor: avatarColor }}
    >
      {showImage ? (
        <img
          src={safeSrc}
          alt={`${name || 'Player'} avatar`}
          referrerPolicy="no-referrer"
          decoding="async"
          data-testid={testId ? `${testId}-img` : undefined}
          onError={() => setFailedSrc(safeSrc)}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          data-testid={testId ? `${testId}-initials` : undefined}
        >
          {fallbackInitials}
        </span>
      )}
    </div>
  );
}
