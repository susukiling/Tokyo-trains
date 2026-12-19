// 週1回、生成済み data/network.json(dataブランチ)の駅・路線が
// 前回スナップショット(data/station-snapshot.json)から増減していないか確認する。
// ODPTへは直接アクセスしない(既存の update-delay が生成したデータを再利用する)ので、
// トークンも追加のクォータ消費も不要。
//
// 使い方:
//   node scripts/check-station-diff.mjs <network.json> [--snapshot <path>] [--report <path>] [--update]
//     --update  変化があった(または初回)ときにスナップショットを新しい内容で上書きする
//   終了コード: 0=変化なし/初回記録, 2=変化あり, 1=エラー(データ異常を含む)
//   変化ありのときだけ --report のファイルにMarkdownレポートを書く。
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const networkPath = args.find(a => !a.startsWith('--') && a !== opt('--snapshot') && a !== opt('--report')) || 'data/network.json';
const snapshotPath = opt('--snapshot', 'data/station-snapshot.json');
const reportPath = opt('--report', null);
const update = args.includes('--update');

// network.json から比較用スナップショットを作る(路線ID順に整列、駅順はそのまま)
export function snapshotOf(network) {
  const lines = {};
  for (const id of Object.keys(network.lines || {}).sort()) lines[id] = [...network.lines[id]];
  const stations = [...new Set(Object.values(lines).flat())].sort();
  return {
    updatedAt: network.updatedAt || null,
    lineCount: Object.keys(lines).length,
    stationCount: stations.length,
    lines,
    stations,
  };
}

// 前回(prev)と今回(next)を比較して差分を返す
export function diffSnapshots(prev, next) {
  const addedLines = [], removedLines = [], changedLines = [];
  for (const id of Object.keys(next.lines)) if (!prev.lines[id]) addedLines.push(id);
  for (const id of Object.keys(prev.lines)) if (!next.lines[id]) removedLines.push(id);
  for (const id of Object.keys(next.lines)) {
    if (!prev.lines[id]) continue;
    const before = new Set(prev.lines[id]), after = new Set(next.lines[id]);
    const added = next.lines[id].filter(s => !before.has(s));
    const removed = prev.lines[id].filter(s => !after.has(s));
    if (added.length || removed.length) changedLines.push({ id, added, removed });
  }
  const prevStations = new Set(prev.stations), nextStations = new Set(next.stations);
  const addedStations = next.stations.filter(s => !prevStations.has(s));
  const removedStations = prev.stations.filter(s => !nextStations.has(s));
  const changed = addedLines.length || removedLines.length || changedLines.length;
  return { addedLines, removedLines, changedLines, addedStations, removedStations, changed: !!changed };
}

// ODPT側の一時的な取得失敗で路線が大量に欠けたデータを「駅が減った」と誤報しないためのガード
export function looksBroken(prev, next) {
  if (!prev) return next.lineCount === 0 || next.stationCount === 0;
  return next.lineCount < prev.lineCount * 0.8 || next.stationCount < prev.stationCount * 0.9;
}

export function reportMarkdown(prev, next, diff, staticLineIds = new Set()) {
  const mark = id => staticLineIds.has(id) ? '（静的補完路線）' : '';
  const out = [];
  out.push(`駅・路線データに変化がありました（前回 ${prev.updatedAt || '不明'} → 今回 ${next.updatedAt || '不明'}）。`);
  out.push('');
  out.push(`- 路線数: ${prev.lineCount} → ${next.lineCount}`);
  out.push(`- 駅名数: ${prev.stationCount} → ${next.stationCount}`);
  if (diff.addedStations.length) out.push(`- 増えた駅名: ${diff.addedStations.join('、')}`);
  if (diff.removedStations.length) out.push(`- 減った駅名: ${diff.removedStations.join('、')}`);
  if (diff.addedLines.length) out.push(`- 増えた路線: ${diff.addedLines.map(id => id + mark(id)).join('、')}`);
  if (diff.removedLines.length) out.push(`- 減った路線: ${diff.removedLines.map(id => id + mark(id)).join('、')}`);
  if (diff.changedLines.length) {
    out.push('');
    out.push('路線ごとの変化:');
    for (const c of diff.changedLines) {
      const parts = [];
      if (c.added.length) parts.push(`+ ${c.added.join('、')}`);
      if (c.removed.length) parts.push(`- ${c.removed.join('、')}`);
      out.push(`- ${c.id}${mark(c.id)}: ${parts.join(' / ')}`);
    }
  }
  out.push('');
  out.push('静的補完路線（scripts/static-lines.json）の新駅はODPTでは自動反映されないため、変化が無くても開業情報は別途確認が必要です。逆に静的補完路線に変化が出た場合は、手作業の編集が反映されたものです。');
  out.push('駅が減った場合は、廃止・改称のほかODPT側の一時的な欠落の可能性もあります。次回も同じなら本物の変化として扱ってください。');
  return out.join('\n') + '\n';
}

async function main() {
  const network = JSON.parse(await readFile(networkPath, 'utf8'));
  const next = snapshotOf(network);
  let prev = null;
  if (existsSync(snapshotPath)) prev = JSON.parse(await readFile(snapshotPath, 'utf8'));

  if (looksBroken(prev, next)) {
    console.error(`station-diff: データが異常に少ないため比較を中止 (lines ${prev?.lineCount ?? '-'} -> ${next.lineCount}, stations ${prev?.stationCount ?? '-'} -> ${next.stationCount})`);
    process.exit(1);
  }
  if (!prev) {
    console.log(`station-diff: 初回スナップショットを記録 (${next.lineCount} lines, ${next.stationCount} stations)`);
    if (update) await writeFile(snapshotPath, JSON.stringify(next, null, 1) + '\n');
    return;
  }
  const diff = diffSnapshots(prev, next);
  if (!diff.changed) {
    console.log(`station-diff: 変化なし (${next.lineCount} lines, ${next.stationCount} stations)`);
    return;
  }
  let staticLineIds = new Set();
  try {
    const stat = JSON.parse(await readFile(new URL('./static-lines.json', import.meta.url), 'utf8'));
    staticLineIds = new Set(Object.keys(stat).filter(k => !k.startsWith('_')));
  } catch { /* 静的路線一覧が無くても差分自体は出せる */ }
  const report = reportMarkdown(prev, next, diff, staticLineIds);
  console.log(report);
  if (reportPath) await writeFile(reportPath, report);
  if (update) await writeFile(snapshotPath, JSON.stringify(next, null, 1) + '\n');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(e => { console.error('station-diff:', e.message); process.exit(1); });
}
