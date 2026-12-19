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
  className = '',
  placeholder = false,
  permanent = false,
  fullWidthResponsive,
  headerAction = null,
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
      data-ad-permanent={permanent ? 'true' : undefined}
    >
      <div className={`ad-slot-bar${headerAction ? ' ad-slot-bar--with-action' : ''}`}>
        <span className="ad-label font-sans tracking-wide">Advertisement</span>
        {headerAction && <div className="ad-slot-bar-action">{headerAction}</div>}
      </div>
      <div className="ad-slot-stage">
        {permanent && (
          <div className="ad-permanent-resting" aria-hidden="true">
            <span className="ad-permanent-rule" />
            <span className="ad-permanent-caption">Advertisement</span>
            <span className="ad-permanent-rule" />
          </div>
        )}
        {managed === 'rewarded' && (
          <div className="ad-rewarded-loading" aria-hidden="true">
            <span>Loading sponsored break…</span>
          </div>
        )}
        <div className="ad-dummy-placeholder" aria-hidden="true">
          <span className="ad-dummy-status">Advertisement</span>
        </div>
        <div className="ad-frame" />
      </div>
    </section>
  );
}
