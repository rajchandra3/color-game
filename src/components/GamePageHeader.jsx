import React from 'react';

export function GamePageHeader({ icon: Icon, iconClassName = '', title, description }) {
  return (
    <div
      data-testid="game-page-header"
      className="flex items-center gap-2.5 pb-3 border-b border-paper-border dark:border-graphite-border"
    >
      {Icon && (
        <span
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconClassName}`.trim()}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-balance text-paper-ink dark:text-graphite-ink">
          {title}
        </h1>
        {description && (
          <p className="text-xs text-paper-muted dark:text-graphite-muted text-pretty">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
