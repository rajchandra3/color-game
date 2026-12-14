import React from 'react';

export function AdSlot({
  slotRef,
  testId,
  location,
  slot,
  format = 'auto',
  load = 'eager',
  managed = 'true',
  minWidth,
  maxWidth,
  variant = 'horizontal',
  title = 'Display Ad',
  sizeLabel = 'Responsive',
  className = '',
  placeholder = true,
  fullWidthResponsive,
}) {
  const responsiveAttr =
    fullWidthResponsive !== undefined
      ? String(fullWidthResponsive)
      : format === 'horizontal' || format === 'rectangle'
        ? 'false'
        : undefined;

  return (
    <section
      ref={slotRef}
      data-testid={testId}
      aria-label="Advertisement"
      className={`ad-slot ad-slot--${variant} ${className}`.trim()}
      data-ad-managed={managed}
      data-ad-load={load}
      data-ad-location={location}
      data-ad-slot={slot}
      data-ad-min-width={minWidth ? String(minWidth) : undefined}
      data-ad-max-width={maxWidth ? String(maxWidth) : undefined}
      data-ad-format={format}
      data-ad-full-width={responsiveAttr}
      data-ad-placeholder={placeholder ? 'true' : undefined}
    >
      <div className="ad-slot-bar">
        <span className="ad-label">Advertisement</span>
        <span className="ad-size-badge" aria-hidden="true">
          {sizeLabel}
        </span>
      </div>
      <div className="ad-slot-stage">
        <div className="ad-dummy-placeholder" aria-hidden="true">
          <strong className="ad-dummy-title">{title}</strong>
          <span className="ad-dummy-dims">
            {sizeLabel} · {location}
          </span>
          <span className="ad-dummy-status">Live Google Ad renders here</span>
        </div>
        <div className="ad-frame" />
      </div>
    </section>
  );
}
