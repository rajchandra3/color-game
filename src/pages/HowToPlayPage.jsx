import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Play } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { LumiMascot } from '../components/LumiMascot.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../hooks/useTheme.js';
import { isWebGLAvailable } from '../scene/ColorStudioScene.js';
import { trackEvent } from '../services/analytics.js';
import { GUIDE_GAME_SUMMARIES, HOW_TO_PLAY_FAQS } from '../config/seoMetadata.js';
import { getFriendlyColorName, rgbToHex, rgbToPercentage } from '../services/colorEngine.js';

const PRESETS = [
  { name: 'Pure Cyan', r: 0, g: 220, b: 220 },
  { name: 'Studio Coral', r: 230, g: 82, b: 74 },
  { name: 'Warm Amber', r: 242, g: 175, b: 48 },
  { name: 'Emerald Mint', r: 47, g: 158, b: 102 },
  { name: 'Cobalt Signal', r: 37, g: 99, b: 235 },
];

function MixingCube3D({ rgb, isDark }) {
  const containerRef = useRef(null);
  const meshRef = useRef(null);
  const sceneRef = useRef(null);
  const [webglReady] = useState(() => isWebGLAvailable());

  useEffect(() => {
    if (!webglReady || !containerRef.current) return undefined;
    const el = containerRef.current;
    const width = Math.max(el.clientWidth || 300, 220);
    const height = Math.max(el.clientHeight || 220, 200);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? 0x161616 : 0xf7f7f7);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(2.4, 2.0, 2.8);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const geo = new THREE.BoxGeometry(1.35, 1.35, 1.35);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(rgb.r / 255, rgb.g / 255, rgb.b / 255, THREE.SRGBColorSpace),
      toneMapped: false,
    });
    const cube = new THREE.Mesh(geo, mat);
    scene.add(cube);
    meshRef.current = cube;

    let rafId = null;
    const animate = () => {
      cube.rotation.y += 0.008;
      cube.rotation.x = 0.25;
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [webglReady]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(isDark ? 0x161616 : 0xf7f7f7);
    }
  }, [isDark]);

  useEffect(() => {
    if (meshRef.current?.material) {
      meshRef.current.material.color.setRGB(
        rgb.r / 255,
        rgb.g / 255,
        rgb.b / 255,
        THREE.SRGBColorSpace
      );
    }
  }, [rgb.r, rgb.g, rgb.b]);

  if (!webglReady) {
    return (
      <div
        data-testid="lab-preview-fallback"
        className="h-[220px] w-full rounded-2xl border border-paper-border dark:border-graphite-border flex items-center justify-center"
        style={{ backgroundColor: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` }}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="lab-preview-3d"
      className="h-[220px] w-full rounded-2xl border border-paper-border dark:border-graphite-border overflow-hidden"
    />
  );
}

export function HowToPlayPage() {
  const auth = useAuth();
  const { isDark } = useTheme();
  const [rgb, setRgb] = useState({ r: 47, g: 158, b: 102 });

  const pct = rgbToPercentage(rgb);
  const hex = rgbToHex(rgb);

  return (
    <AppShell routeKey="how-to-play" contentGroup="gaming_hub_guide" auth={auth}>
      <section className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-balance text-paper-ink dark:text-graphite-ink">
            How to Play
          </h1>
          <p className="text-[13px] sm:text-sm leading-relaxed text-pretty text-paper-muted dark:text-graphite-muted">
            Rules, controls, and quick tips for all twelve games on Gaming Hub.
          </p>
        </div>

        {/* Guide to All Twelve Gaming Hub Games */}
        <section
          data-testid="all-games-guide"
          aria-labelledby="all-games-guide-heading"
          className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-5 space-y-4"
        >
          <div className="space-y-1">
            <h2
              id="all-games-guide-heading"
              className="font-display text-lg sm:text-xl font-medium tracking-tight text-balance text-paper-ink dark:text-graphite-ink"
            >
              Guide to all twelve games
            </h2>
            <p className="text-[13px] sm:text-sm leading-relaxed text-pretty text-paper-muted dark:text-graphite-muted">
              Pick any game below to learn its rules, keyboard/touch controls, and scoring tips.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GUIDE_GAME_SUMMARIES.map((game) => (
              <article
                key={game.id}
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
                    <h3 className="font-display text-base font-medium text-balance text-paper-ink dark:text-graphite-ink">
                      {game.name}
                    </h3>
                    <span className="font-mono text-[11px] text-paper-muted dark:text-graphite-muted">
                      {game.category} · {game.duration}
                    </span>
                  </div>
                  <p className="text-[13px] sm:text-sm leading-relaxed text-pretty break-words text-paper-muted dark:text-graphite-muted">
                    {game.summary}
                  </p>
                  <p className="text-[13px] sm:text-sm leading-relaxed text-pretty break-words text-paper-ink dark:text-graphite-ink">
                    <span className="font-semibold">Controls:</span> {game.controls}
                  </p>
                  <p className="text-[13px] sm:text-sm leading-relaxed text-pretty break-words text-paper-muted dark:text-graphite-muted">
                    <span className="font-semibold text-paper-ink dark:text-graphite-ink">Tip:</span>{' '}
                    {game.tip}
                  </p>
                </div>
                <div>
                  <a
                    href={game.href}
                    className="inline-flex min-h-[36px] items-center rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:opacity-90"
                  >
                    Play {game.name}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Visible Quick Answers matching how-to-play FAQPage JSON-LD */}
        <section
          data-testid="how-to-play-faq"
          aria-labelledby="how-to-play-faq-heading"
          className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-5 space-y-3"
        >
          <h2
            id="how-to-play-faq-heading"
            className="font-display text-lg font-medium tracking-tight text-balance text-paper-ink dark:text-graphite-ink"
          >
            Quick answers
          </h2>
          <dl className="divide-y divide-paper-border dark:divide-graphite-border">
            {HOW_TO_PLAY_FAQS.map((faq) => (
              <div key={faq.question} className="py-3 first:pt-1 last:pb-1 space-y-1">
                <dt className="text-sm font-medium text-paper-ink dark:text-graphite-ink">
                  {faq.question}
                </dt>
                <dd className="text-[13px] sm:text-sm leading-relaxed text-pretty break-words text-paper-muted dark:text-graphite-muted">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Secondary Section: Color Tile 3D RGB Lab */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4">
            <div className="flex items-center gap-3">
              <LumiMascot mood="wave" size={54} />
              <div>
                <h2 className="font-display text-lg sm:text-xl font-medium tracking-tight text-balance text-paper-ink dark:text-graphite-ink">
                  Color Tile · Interactive 3D RGB Lab
                </h2>
                <p className="mt-0.5 text-[13px] sm:text-sm leading-relaxed text-pretty text-paper-muted dark:text-graphite-muted">
                  Unlike paint (subtractive), screens mix Red, Green, and Blue light additively. Slide the channels below to see how percentages create every tile.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('ct-open-onboarding'))}
              data-testid="replay-lumi-tour-btn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 shrink-0"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replay Lumi&apos;s Interactive Tour</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-5">
            <div className="space-y-3">
              <MixingCube3D rgb={rgb} isDark={isDark} />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-2.5 text-xs sm:text-sm">
                <span className="font-display font-medium text-paper-ink dark:text-graphite-ink" data-testid="lab-friendly-name">
                  {getFriendlyColorName(rgb)}
                </span>
                <span className="font-mono text-xs tabular-nums text-paper-muted dark:text-graphite-muted">
                  rgb({rgb.r}, {rgb.g}, {rgb.b}) · {hex}
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                {[
                  { key: 'r', label: 'Red Light', accent: 'accent-[#E5484D]', dot: 'bg-pigment-red', p: pct.r },
                  { key: 'g', label: 'Green Light', accent: 'accent-[#2F9E66]', dot: 'bg-pigment-green', p: pct.g },
                  { key: 'b', label: 'Blue Light', accent: 'accent-[#2563EB]', dot: 'bg-pigment-blue', p: pct.b },
                ].map((ch) => (
                  <label key={ch.key} className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 rounded-full ${ch.dot}`} aria-hidden="true" />
                        {ch.label}
                      </span>
                      <span className="font-mono tabular-nums">
                        {ch.p}% ({rgb[ch.key]}/255)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={rgb[ch.key]}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setRgb((prev) => ({ ...prev, [ch.key]: val }));
                        trackEvent('color_lab_slider_used', { channel: ch.key, value: val });
                      }}
                      aria-label={ch.label}
                      className={`w-full cursor-pointer ${ch.accent}`}
                    />
                  </label>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-paper-muted dark:text-graphite-muted">
                  Quick Additive Presets
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setRgb({ r: preset.r, g: preset.g, b: preset.b })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1 text-xs font-medium hover:border-paper-ink/40"
                    >
                      <span
                        className="h-3 w-3 rounded-sm border border-black/10"
                        style={{ backgroundColor: `rgb(${preset.r}, ${preset.g}, ${preset.b})` }}
                        aria-hidden="true"
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 space-y-1.5">
              <h3 className="font-display text-sm font-medium">Easy · 2 Tiles</h3>
              <p className="text-[13px] sm:text-sm leading-relaxed text-pretty text-paper-muted dark:text-graphite-muted">
                1 attempt, all three R/G/B percentages shown, wide perceptual contrast. Base 50 pts.
              </p>
            </div>
            <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 space-y-1.5">
              <h3 className="font-display text-sm font-medium">Medium · 4 Tiles</h3>
              <p className="text-[13px] sm:text-sm leading-relaxed text-pretty text-paper-muted dark:text-graphite-muted">
                2 attempts, 1 percentage clue + 2 raw values (0–255). Base 100 pts.
              </p>
            </div>
            <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 space-y-1.5">
              <h3 className="font-display text-sm font-medium">Hard · 6 Tiles</h3>
              <p className="text-[13px] sm:text-sm leading-relaxed text-pretty text-paper-muted dark:text-graphite-muted">
                2 attempts, raw 0–255 values only, tight redmean color distance. Base 160 pts.
              </p>
            </div>
          </div>
        </section>
      </section>
    </AppShell>
  );
}
