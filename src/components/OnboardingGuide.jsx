import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  Keyboard,
  Sparkles,
} from 'lucide-react';
import { trackEvent } from '../services/analytics.js';
import { markOnboardingSeen } from '../services/onboarding.js';
import { playMissSound, playWinSound } from '../services/sound.js';
import { LumiMascot } from './LumiMascot.jsx';
import { StudioDrawer } from './StudioDrawer.jsx';

const STEP_IDS = ['meet_lumi', 'practice_pick', 'modes_focus', 'streaks_vault'];

const PRACTICE_SWATCHES = [
  {
    id: 'coral',
    name: 'Vibrant Coral',
    rgb: 'rgb(242, 64, 51)',
    detail: 'R 95% · G 25% · B 20%',
    correct: true,
  },
  {
    id: 'ocean',
    name: 'Ocean Blue',
    rgb: 'rgb(30, 125, 224)',
    detail: 'R 12% · G 49% · B 88%',
    correct: false,
  },
];

export function OnboardingGuide({
  open = false,
  routeKey = 'classic',
  source = 'manual',
  onClose,
}) {
  const prevOpenRef = useRef(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [practiceState, setPracticeState] = useState('idle'); // 'idle' | 'wrong' | 'solved'
  const [practiceChoice, setPracticeChoice] = useState(null);

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = Boolean(open);
    if (open && !wasOpen) {
      setStepIndex(0);
      setPracticeState('idle');
      setPracticeChoice(null);
      trackEvent('onboarding_started', { source, route: routeKey });
      trackEvent('onboarding_step_viewed', { step_index: 1, step_id: STEP_IDS[0] });
    }
  }, [open, source, routeKey]);

  const handleStepChange = (nextIdx) => {
    const bounded = Math.max(0, Math.min(STEP_IDS.length - 1, nextIdx));
    setStepIndex(bounded);
    trackEvent('onboarding_step_viewed', {
      step_index: bounded + 1,
      step_id: STEP_IDS[bounded],
    });
  };

  const handleSkipOrClose = (reason = 'skip') => {
    markOnboardingSeen();
    trackEvent('onboarding_skipped', {
      step_index: stepIndex + 1,
      step_id: STEP_IDS[stepIndex],
      reason,
    });
    onClose?.();
  };

  const handleComplete = () => {
    markOnboardingSeen();
    trackEvent('onboarding_completed', { step_id: STEP_IDS[stepIndex] });
    onClose?.();
  };

  const handlePracticePick = (swatch) => {
    setPracticeChoice(swatch.id);
    trackEvent('onboarding_practice_attempted', {
      correct: swatch.correct,
      choice: swatch.id,
    });
    if (swatch.correct) {
      setPracticeState('solved');
      playWinSound(1);
    } else {
      setPracticeState('wrong');
      playMissSound();
    }
  };

  const lumiMood =
    stepIndex === 0
      ? 'wave'
      : stepIndex === 1
        ? practiceState === 'solved'
          ? 'cheer'
          : practiceState === 'wrong'
            ? 'oops'
            : 'explain'
        : stepIndex === 2
          ? 'peek'
          : 'celebrate';

  const isLastStep = stepIndex === STEP_IDS.length - 1;
  const nextBlocked = stepIndex === 1 && practiceState !== 'solved';

  return (
    <StudioDrawer
      open={open}
      onClose={() => handleSkipOrClose('close')}
      title={
        <span className="inline-flex items-center gap-2">
          <span className="rounded-full bg-paper-ink dark:bg-graphite-ink px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-paper-card dark:text-graphite-bg">
            {stepIndex + 1}/{STEP_IDS.length}
          </span>
          <span>Meet Lumi · RGB Studio Guide</span>
        </span>
      }
      titleId="onboarding-guide-title"
      headerExtra={
        <button
          type="button"
          onClick={() => handleSkipOrClose('skip')}
          data-testid="onboarding-skip-btn"
          className="rounded-lg px-2.5 py-1 text-xs font-semibold text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
        >
          Skip
        </button>
      }
      footer={
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5" aria-label="Onboarding progress">
            {STEP_IDS.map((id, idx) => (
              <span
                key={id}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-5 bg-paper-ink dark:bg-graphite-ink'
                    : 'w-2 bg-paper-border dark:bg-graphite-border'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => handleStepChange(stepIndex - 1)}
                data-testid="onboarding-back-btn"
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-xs font-semibold"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            )}

            {isLastStep ? (
              <button
                type="button"
                onClick={handleComplete}
                data-testid="onboarding-complete-btn"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <span>Start Playing</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={nextBlocked}
                onClick={() => handleStepChange(stepIndex + 1)}
                data-testid="onboarding-next-btn"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-1.5 text-xs font-semibold text-paper-card dark:text-graphite-bg disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>{nextBlocked ? 'Pick the matching tile' : 'Next'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      }
      testId="onboarding-modal"
      closeButtonTestId="onboarding-close-btn"
      maxWidthClass="md:w-[min(90vw,420px)]"
    >
      {/* Step Content */}
      <div className="space-y-4">
        <div className="flex items-center gap-4 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface/70 dark:bg-graphite-surface/70 p-4">
          <LumiMascot mood={lumiMood} size={76} />
          <div className="space-y-1">
            {stepIndex === 0 && (
              <>
                <h2 className="font-display text-base font-semibold">
                  Hi, I&apos;m Lumi — screens mix light, not paint.
                </h2>
                <p className="text-xs text-paper-muted dark:text-graphite-muted leading-relaxed">
                  Every tile is mixed from Red, Green, and Blue light. High Red + High Green with very little Blue glows <strong className="font-semibold text-paper-ink dark:text-graphite-ink">Warm Yellow</strong>.
                </p>
              </>
            )}
            {stepIndex === 1 && (
              <>
                <h2 className="font-display text-base font-semibold">
                  Try a live practice pick
                </h2>
                <p className="text-xs text-paper-muted dark:text-graphite-muted leading-relaxed">
                  Read the glowing RGB orbs below (<strong className="font-semibold text-paper-ink dark:text-graphite-ink">Strong Red · Low Green · Faint Blue</strong>) and tap the matching tile.
                </p>
              </>
            )}
            {stepIndex === 2 && (
              <>
                <h2 className="font-display text-base font-semibold">
                  Pick your studio pace &amp; shortcuts
                </h2>
                <p className="text-xs text-paper-muted dark:text-graphite-muted leading-relaxed">
                  Play Classic (Easy 2, Medium 4, Hard 6), 5 daily puzzles, or 60s Blitz in a distraction-free arena.
                </p>
              </>
            )}
            {stepIndex === 3 && (
              <>
                <h2 className="font-display text-base font-semibold">
                  Build streaks, open crates &amp; unlock 3D skins
                </h2>
                <p className="text-xs text-paper-muted dark:text-graphite-muted leading-relaxed">
                  Consecutive matches scale your multiplier up to 2.0x. Visit the Power-Up Vault for Hints, Streak Shields, 2x Surges, and Brass, Obsidian, or Prism rims.
                </p>
              </>
            )}
          </div>
        </div>

        {/* Step 1: Animated 3-Orb + 5-Segment Mixer Demo (Zero % Jargon) */}
        {stepIndex === 0 && (
          <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-[#f7f7f7] dark:bg-[#161616] p-4 space-y-3">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              {[
                { label: 'Red', strength: 'Strong', pct: 90, orbRgb: 'rgb(247, 0, 0)', barCls: 'bg-pigment-red', textCls: 'text-pigment-red', size: 42 },
                { label: 'Green', strength: 'Strong', pct: 85, orbRgb: 'rgb(0, 240, 0)', barCls: 'bg-pigment-green', textCls: 'text-pigment-green', size: 40 },
                { label: 'Blue', strength: 'Faint', pct: 10, orbRgb: 'rgb(0, 0, 192)', barCls: 'bg-pigment-blue', textCls: 'text-pigment-blue', size: 26 },
              ].map((ch) => (
                <div key={ch.label} className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-2.5 space-y-2">
                  <div className="flex h-12 items-center justify-center" aria-hidden="true">
                    <span
                      className="rounded-full border border-white/30"
                      style={{
                        width: `${ch.size}px`,
                        height: `${ch.size}px`,
                        backgroundColor: ch.orbRgb,
                        boxShadow: `0 0 14px ${ch.orbRgb}`,
                      }}
                    />
                  </div>
                  <div className={`text-xs font-semibold ${ch.textCls}`}>{ch.label}</div>
                  <div className="flex items-center gap-0.5" aria-label={`${ch.label} strength: ${ch.strength}`}>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span key={i} className="flex-1 h-1.5 rounded-full bg-paper-border/60 dark:bg-graphite-border/60 overflow-hidden">
                        <span
                          className={`block h-full rounded-full ${ch.barCls}`}
                          style={{ width: `${Math.max(0, Math.min(100, (ch.pct - i * 20) * 5))}%` }}
                        />
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3.5 py-2.5">
              <span className="text-xs font-semibold text-paper-muted dark:text-graphite-muted">
                Strong Red + Strong Green + Faint Blue
              </span>
              <span className="inline-flex items-center gap-2 text-xs font-semibold">
                <span
                  className="h-5 w-8 rounded-md border border-black/15"
                  style={{ backgroundColor: 'rgb(230, 217, 26)' }}
                  aria-hidden="true"
                />
                Warm Yellow
              </span>
            </div>
          </div>
        )}

        {/* Step 2: Live interactive 2-tile practice */}
        {stepIndex === 1 && (
          <div className="space-y-3" data-testid="onboarding-practice-board">
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-paper-border dark:border-graphite-border bg-[#f7f7f7] dark:bg-[#161616] p-2.5 text-center">
              {[
                { label: 'Red', strength: 'Strong', pct: 95, orbRgb: 'rgb(251, 0, 0)', barCls: 'bg-pigment-red', textCls: 'text-pigment-red', size: 32 },
                { label: 'Green', strength: 'Low', pct: 25, orbRgb: 'rgb(0, 180, 0)', barCls: 'bg-pigment-green', textCls: 'text-pigment-green', size: 22 },
                { label: 'Blue', strength: 'Faint', pct: 20, orbRgb: 'rgb(0, 0, 199)', barCls: 'bg-pigment-blue', textCls: 'text-pigment-blue', size: 20 },
              ].map((ch) => (
                <div key={ch.label} className="rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-2 space-y-1.5">
                  <div className="flex h-9 items-center justify-center" aria-hidden="true">
                    <span
                      className="rounded-full border border-white/30"
                      style={{
                        width: `${ch.size}px`,
                        height: `${ch.size}px`,
                        backgroundColor: ch.orbRgb,
                        boxShadow: `0 0 10px ${ch.orbRgb}`,
                      }}
                    />
                  </div>
                  <div className={`text-[11px] font-semibold ${ch.textCls}`}>
                    {ch.label} · {ch.strength}
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span key={i} className="flex-1 h-1.5 rounded-full bg-paper-border/60 dark:bg-graphite-border/60 overflow-hidden">
                        <span
                          className={`block h-full rounded-full ${ch.barCls}`}
                          style={{ width: `${Math.max(0, Math.min(100, (ch.pct - i * 20) * 5))}%` }}
                        />
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {PRACTICE_SWATCHES.map((sw) => {
                const picked = practiceChoice === sw.id;
                const isSolved = practiceState === 'solved' && sw.correct;
                const isWrong = practiceState === 'wrong' && picked && !sw.correct;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    disabled={practiceState === 'solved'}
                    onClick={() => handlePracticePick(sw)}
                    data-testid={`onboarding-practice-${sw.id}`}
                    className={`rounded-2xl border p-2.5 text-left transition-all ${
                      isSolved
                        ? 'ct-win-pop border-emerald-500 ring-2 ring-emerald-500/30 bg-paper-card dark:bg-graphite-card'
                        : isWrong
                          ? 'ct-loss-shake border-pigment-red bg-paper-surface dark:bg-graphite-surface'
                          : 'border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card hover:border-paper-ink/40'
                    }`}
                  >
                    <div
                      className="relative h-20 w-full rounded-xl border border-black/10"
                      style={{ backgroundColor: sw.rgb }}
                    >
                      {isSolved && (
                        <span className="absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs font-semibold">
                      <span>{sw.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {practiceState === 'wrong' && (
              <div
                role="status"
                data-testid="onboarding-practice-feedback"
                className="rounded-xl border border-pigment-red/35 bg-pigment-red/10 px-3 py-2 text-xs font-semibold text-pigment-red"
              >
                Too much Blue. The clue calls for 95% Red and only 20% Blue — try the warm coral tile.
              </div>
            )}
            {practiceState === 'solved' && (
              <div
                role="status"
                data-testid="onboarding-practice-feedback"
                className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
              >
                Spot on. High Red + low Green &amp; Blue makes Vibrant Coral. Click Next to continue.
              </div>
            )}
          </div>
        )}

        {/* Step 3: Modes & Keyboard Shortcuts */}
        {stepIndex === 2 && (
          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>Three Game Modes</span>
              </div>
              <ul className="space-y-1 text-xs text-paper-muted dark:text-graphite-muted">
                <li><strong className="font-semibold text-paper-ink dark:text-graphite-ink">Classic:</strong> Easy (2), Medium (4), Hard (6)</li>
                <li><strong className="font-semibold text-paper-ink dark:text-graphite-ink">Daily:</strong> 5 shared IST puzzles + Wordle grid</li>
                <li><strong className="font-semibold text-paper-ink dark:text-graphite-ink">Blitz 60s:</strong> +2s streak bonuses</li>
              </ul>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Keyboard className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
                <span>Keyboard Shortcuts</span>
              </div>
              <ul className="space-y-1 text-xs text-paper-muted dark:text-graphite-muted">
                <li><kbd className="font-mono font-semibold text-paper-ink dark:text-graphite-ink">1-6</kbd> Pick tile swatch</li>
                <li><kbd className="font-mono font-semibold text-paper-ink dark:text-graphite-ink">N</kbd> / <kbd className="font-mono font-semibold text-paper-ink dark:text-graphite-ink">Space</kbd> Next round or puzzle</li>
                <li><kbd className="font-mono font-semibold text-paper-ink dark:text-graphite-ink">H</kbd> 50/50 Hint · <kbd className="font-mono font-semibold text-paper-ink dark:text-graphite-ink">F</kbd> Full screen</li>
              </ul>
            </div>
          </div>
        )}

        {/* Step 4: Streaks, Power-Up Vault & 3D Skins */}
        {stepIndex === 3 && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <Gift className="h-4 w-4" aria-hidden="true" />
              <span>Streaks, Vault Crates &amp; Tile Skins</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-2">
                <div className="font-semibold">50/50 Hints</div>
                <div className="text-[11px] text-paper-muted dark:text-graphite-muted">0% score penalty</div>
              </div>
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-2">
                <div className="font-semibold">Streak Shields</div>
                <div className="text-[11px] text-paper-muted dark:text-graphite-muted">Save streak on loss</div>
              </div>
              <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-2">
                <div className="font-semibold">3D Rim Skins</div>
                <div className="text-[11px] text-paper-muted dark:text-graphite-muted">Brass · Obsidian · Prism</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </StudioDrawer>
  );
}
