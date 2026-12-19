// node --test scripts/check-station-diff.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapshotOf, diffSnapshots, looksBroken, reportMarkdown } from './check-station-diff.mjs';

const base = { updatedAt: '2026-12-19T00:00:00Z', lines: { a: ['東京', '有楽町'], b: ['新橋', '浜松町'] } };

test('snapshot counts lines and unique stations', () => {
  const s = snapshotOf(base);
  assert.equal(s.lineCount, 2);
  assert.equal(s.stationCount, 4);
});

test('no change', () => {
  const d = diffSnapshots(snapshotOf(base), snapshotOf(base));
  assert.equal(d.changed, false);
});

test('added station and line are detected', () => {
  const next = { updatedAt: '2026-12-26T00:00:00Z', lines: { a: ['東京', '有楽町', '新駅'], b: ['新橋', '浜松町'], c: ['新駅', '終点'] } };
  const d = diffSnapshots(snapshotOf(base), snapshotOf(next));
  assert.equal(d.changed, true);
  assert.deepEqual(d.addedStations, ['新駅', '終点']);
  assert.deepEqual(d.addedLines, ['c']);
  assert.deepEqual(d.changedLines, [{ id: 'a', added: ['新駅'], removed: [] }]);
});

test('removed station and line are detected', () => {
  const next = { lines: { a: ['東京'] } };
  const d = diffSnapshots(snapshotOf(base), snapshotOf(next));
  assert.deepEqual(d.removedStations, ['新橋', '有楽町', '浜松町']);
  assert.deepEqual(d.removedLines, ['b']);
});

test('massive shrink is treated as broken data', () => {
  const prev = snapshotOf({ lines: Object.fromEntries(Array.from({ length: 100 }, (_, i) => ['l' + i, ['駅' + i]])) });
  const next = snapshotOf({ lines: { l0: ['駅0'] } });
  assert.equal(looksBroken(prev, next), true);
  assert.equal(looksBroken(prev, prev), false);
});

test('report mentions counts and static lines', () => {
  const prev = snapshotOf(base);
  const next = snapshotOf({ updatedAt: '2026-12-26T00:00:00Z', lines: { a: ['東京', '有楽町', '新駅'], b: ['新橋', '浜松町'] } });
  const md = reportMarkdown(prev, next, diffSnapshots(prev, next), new Set(['a']));
  assert.match(md, /駅名数: 4 → 5/);
  assert.match(md, /a（静的補完路線）/);
});
