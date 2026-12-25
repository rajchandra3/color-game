#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

export VITE_GA_MEASUREMENT_ID="${VITE_GA_MEASUREMENT_ID:-G-MCNWDRV68J}"
export VITE_H5_ADS_ENABLED="${VITE_H5_ADS_ENABLED:-true}"
export VITE_API_URL="${VITE_API_URL:-https://api.rajchandra.me}"

echo "[deploy-gh-pages] Building dist/ (GA=${VITE_GA_MEASUREMENT_ID}, H5_ADS=${VITE_H5_ADS_ENABLED}, API=${VITE_API_URL})..."
npm run build

for required in CNAME ads.txt version.json .nojekyll index.html color-tile/index.html color-tile/play/index.html daily/index.html daily/play/index.html blitz/index.html blitz/play/index.html leaderboard/index.html profile/index.html how-to-play/index.html games/2048/index.html games/2048/play/index.html games/stack-tower-3d/index.html games/stack-tower-3d/play/index.html games/block-fit/index.html games/block-fit/play/index.html games/word-sprint/index.html games/word-sprint/play/index.html games/marble-tilt-3d/index.html games/marble-tilt-3d/play/index.html games/cube-runner-3d/index.html games/cube-runner-3d/play/index.html games/world-cricket-league/index.html games/world-cricket-league/play/index.html games/memory-pulse/index.html games/memory-pulse/play/index.html games/tile-match/index.html games/tile-match/play/index.html games/reaction-tap/index.html games/reaction-tap/play/index.html games/snake-zen/index.html games/snake-zen/play/index.html; do
  if [[ ! -e "dist/${required}" ]]; then
    echo "[deploy-gh-pages] ERROR: missing dist/${required}" >&2
    exit 1
  fi
done

echo "[deploy-gh-pages] Verified required dist/ artifacts."

WORKTREE_DIR="$(mktemp -d /tmp/color-tile-gh-pages.XXXXXX)"
cleanup() {
  git -C "$ROOT_DIR" worktree remove --force "$WORKTREE_DIR" >/dev/null 2>&1 || rm -rf "$WORKTREE_DIR"
}
trap cleanup EXIT

git -C "$ROOT_DIR" fetch origin gh-pages >/dev/null 2>&1 || true

if git -C "$ROOT_DIR" show-ref --verify --quiet refs/remotes/origin/gh-pages; then
  git -C "$ROOT_DIR" worktree add --detach "$WORKTREE_DIR" origin/gh-pages
  git -C "$WORKTREE_DIR" checkout -B gh-pages
else
  git -C "$ROOT_DIR" worktree add --detach "$WORKTREE_DIR"
  git -C "$WORKTREE_DIR" branch -D gh-pages >/dev/null 2>&1 || true
  git -C "$WORKTREE_DIR" checkout --orphan gh-pages
  git -C "$WORKTREE_DIR" rm -rf . >/dev/null 2>&1 || true
fi

# Clear old tracked/untracked files inside worktree except .git
find "$WORKTREE_DIR" -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +
cp -a "$ROOT_DIR/dist/." "$WORKTREE_DIR/"

git -C "$WORKTREE_DIR" add -A
if git -C "$WORKTREE_DIR" diff --cached --quiet; then
  echo "[deploy-gh-pages] No changes to publish to gh-pages."
else
  VERSION_STR="$(node -e "console.log(JSON.parse(require('fs').readFileSync('dist/version.json','utf8')).version)")"
  git -C "$WORKTREE_DIR" commit -m "deploy: Two Minute Break v${VERSION_STR}"
fi

git -C "$WORKTREE_DIR" push -f origin gh-pages
echo "[deploy-gh-pages] Published dist/ to origin gh-pages."
