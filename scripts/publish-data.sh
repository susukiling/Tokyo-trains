#!/usr/bin/env bash
# dataブランチへ指定ファイルだけを公開する。
# 従来は毎回 data ブランチ全体(git archive)を展開して作り直していたため、
# 1分ごとの運行情報公開でも fares/timetable 等の大きなファイルの展開・再コミットが走っていた。
# ここでは data ブランチの浅いクローンを1回だけ作って使い回し、
# 公開のたびに最新へ reset -> 指定ファイル上書き -> amend -> force-with-lease で押し込む。
# 他ワークフロー(fares/news等)が間に公開していたら lease が失敗するので取り直して再試行する。
# 使い方: scripts/publish-data.sh "commit message" data/delay.json [data/trains.json ...]
set -u
MSG="${1:?commit message}"; shift
DIR="${PUBLISH_DIR:-/tmp/data-publish}"
REMOTE="${PUBLISH_REMOTE:-https://x-access-token:${GITHUB_TOKEN:?}@github.com/${GITHUB_REPOSITORY:?}.git}"

if [ ! -d "$DIR/.git" ]; then
  rm -rf "$DIR"
  git clone -q --depth=1 --branch data "$REMOTE" "$DIR" 2>/dev/null || {
    mkdir -p "$DIR" && cd "$DIR" && git init -q -b data && git remote add origin "$REMOTE"
  }
fi
cd "$DIR"
git config user.name "delay-bot"
git config user.email "bot@users.noreply.github.com"

for try in 1 2 3 4 5 6; do
  git fetch -q -f --depth=1 origin +data:refs/remotes/origin/data 2>/dev/null || true
  base=$(git rev-parse -q --verify origin/data 2>/dev/null || echo none)
  if [ "$base" != none ]; then git reset -q --hard "$base"; else git checkout -q --orphan data 2>/dev/null || true; git rm -rq --cached . 2>/dev/null || true; fi
  for f in "$@"; do
    src="$GITHUB_WORKSPACE/$f"
    [ -f "$src" ] && cp "$src" "$DIR/$(basename "$f")"
  done
  git add -A .
  if git diff --cached --quiet && [ "$base" != none ]; then exit 0; fi   # 変化なし
  if [ "$base" != none ]; then git commit -q --amend -m "$MSG"; else git commit -q -m "$MSG"; fi
  if [ "$base" != none ]; then
    git push -q --force-with-lease="data:$base" origin data && exit 0
  else
    git push -q origin data && exit 0
  fi
  sleep $((try * 2))
done
echo "publish-data: failed after retries" >&2
exit 1
