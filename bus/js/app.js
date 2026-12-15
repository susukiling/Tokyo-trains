// Tokyo Buses 試作フロントエンド（依存なし）
// 実データ（data/index.json）があればそれを、無ければ data/sample.json を表示する。
// 事業者ファイル: {id,name,prefectures,stops:[{name,kana?,lat?,lon?,number?}],
//                  patterns:[{title,direction?,stops:[停留所index,...]}]}
// 出発時刻ファイル: {停留所index: [[分, 系統index, 行き先名, 'w'|'s'|'h'], ...]}

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 検索用正規化: ひらがな→カタカナ、空白・記号除去、小文字化
const normalize = s => String(s || '')
  .replace(/[ぁ-ん]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))
  .replace(/[\s　・･\-ー]/g, '')
  .toLowerCase();

const state = {
  sample: false,
  generatedAt: null,
  operators: [], // {id,name,prefectures,stops,patterns,departures|null,departuresFile}
};

const prefFilter = () => $('pref-filter').value;
const operatorFilter = () => $('operator-filter').value;
const visibleOperators = () => state.operators.filter(o =>
  (!prefFilter() || o.prefectures.includes(prefFilter())) &&
  (!operatorFilter() || o.id === operatorFilter()));

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

async function loadData() {
  const status = $('data-status');
  try {
    const index = await fetchJson('data/index.json');
    if (!index.operators?.length) throw new Error('indexに事業者がありません');
    state.generatedAt = index.generatedAt;
    for (const meta of index.operators) {
      status.textContent = `データを読み込み中… ${meta.name}`;
      const data = await fetchJson(meta.file);
      state.operators.push({ ...data, departuresFile: meta.departuresFile || null, departures: null });
    }
    const stops = state.operators.reduce((a, o) => a + o.stops.length, 0);
    const patterns = state.operators.reduce((a, o) => a + o.patterns.length, 0);
    status.textContent = `実データ表示中: ${state.operators.length}事業者 / 系統 ${patterns.toLocaleString()} / バス停 ${stops.toLocaleString()}（生成: ${new Date(state.generatedAt).toLocaleString('ja-JP')}）`;
  } catch (e) {
    // 実データが無いときはサンプルにフォールバックし、その旨を明示する
    const sample = await fetchJson('data/sample.json');
    state.sample = true;
    state.operators = sample.operators.map(o => ({ ...o, departuresFile: null }));
    status.classList.add('sample');
    status.textContent = '⚠ サンプル表示中 — これは実データではありません。ODPTから取得した data/index.json があると自動で実データに切り替わります。';
  }
  buildFilters();
  renderOperatorSummary();
  renderPatterns();
}

function buildFilters() {
  const prefs = [...new Set(state.operators.flatMap(o => o.prefectures))];
  const order = ['東京', '神奈川', '千葉', '埼玉', '茨城', '栃木', '群馬'];
  prefs.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  for (const p of prefs) $('pref-filter').insertAdjacentHTML('beforeend', `<option value="${esc(p)}">${esc(p)}</option>`);
  for (const o of state.operators) {
    $('operator-filter').insertAdjacentHTML('beforeend',
      `<option value="${esc(o.id)}">${esc(o.name)}（${esc(o.prefectures.join('・'))}）</option>`);
  }
}

function renderOperatorSummary() {
  const ops = visibleOperators();
  const stops = ops.reduce((a, o) => a + o.stops.length, 0);
  const patterns = ops.reduce((a, o) => a + o.patterns.length, 0);
  $('operator-summary').textContent =
    `対象: ${ops.length}事業者 / 系統 ${patterns.toLocaleString()} / バス停 ${stops.toLocaleString()}` +
    (state.sample ? '（サンプル）' : '');
}

// ---- バス停検索 ----
function searchStops(query, limit = 50) {
  const q = normalize(query);
  if (!q) return [];
  const prefix = [], partial = [];
  for (const op of visibleOperators()) {
    op.stops.forEach((stop, i) => {
      const name = normalize(stop.name), kana = normalize(stop.kana);
      const hit = { op, stop, index: i };
      if (name.startsWith(q) || (kana && kana.startsWith(q))) prefix.push(hit);
      else if (name.includes(q) || (kana && kana.includes(q))) partial.push(hit);
    });
  }
  return [...prefix, ...partial].slice(0, limit);
}

function renderStopResults() {
  const q = $('stop-input').value.trim();
  const box = $('stop-results');
  if (!q) { box.innerHTML = ''; return; }
  const hits = searchStops(q);
  if (!hits.length) { box.innerHTML = '<p class="muted">該当するバス停がありません。絞り込みを外すか、別の表記で試してください。</p>'; return; }
  box.innerHTML = `<ul class="result-list">${hits.map((h, n) => `
    <li><button type="button" class="link" data-stop="${n}">${esc(h.stop.name)}</button>
    ${h.stop.number ? `<span class="meta">${esc(h.stop.number)}番のりば</span>` : ''}
    <div class="meta">${esc(h.op.name)}（${esc(h.op.prefectures.join('・'))}）</div></li>`).join('')}</ul>`;
  box.querySelectorAll('[data-stop]').forEach(btn =>
    btn.addEventListener('click', () => showStopDetail(hits[Number(btn.dataset.stop)])));
}

// ---- 次のバス ----
async function ensureDepartures(op) {
  if (op.departures || !op.departuresFile) return op.departures;
  try { op.departures = await fetchJson(op.departuresFile); }
  catch { op.departures = {}; }
  return op.departures;
}

const todayCode = (d = new Date()) => (d.getDay() === 0 ? 'h' : d.getDay() === 6 ? 's' : 'w');
const fmtMin = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// stopIndex の出発時刻から、これから乗れるものを count 件返す
function nextDepartures(op, stopIndex, count = 5) {
  const rows = op.departures?.[stopIndex] || op.departures?.[String(stopIndex)];
  if (!rows?.length) return null; // 時刻表データなし
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const code = todayCode(now);
  const todays = rows.filter(r => r[3] === code);
  const upcoming = todays.filter(r => r[0] >= nowMin).slice(0, count)
    .map(r => ({ min: r[0], pattern: op.patterns[r[1]], dest: r[2], wait: r[0] - nowMin }));
  if (upcoming.length < count) {
    // 翌日分（曜日区分は翌日で近似）
    const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
    const tCode = todayCode(tomorrow);
    for (const r of rows.filter(r => r[3] === tCode).slice(0, count - upcoming.length)) {
      upcoming.push({ min: r[0], pattern: op.patterns[r[1]], dest: r[2], wait: r[0] + 1440 - nowMin, tomorrow: true });
    }
  }
  return upcoming;
}

const nextBusHtml = (op, stopIndex) => {
  const next = nextDepartures(op, stopIndex, 3);
  if (next === null) return '<span class="meta">時刻表データなし</span>';
  if (!next.length) return '<span class="meta">本日のバスは終了しました</span>';
  return next.map(n =>
    `<span class="next-bus">${fmtMin(n.min)}${n.tomorrow ? '（翌日）' : ''}</span> ${esc(n.pattern?.title || '')} ${esc(n.dest ? n.dest + '行き' : '')} <span class="meta">あと${n.wait}分</span>`
  ).join('<br>');
};

async function showStopDetail({ op, stop, index }) {
  const box = $('stop-detail');
  box.innerHTML = `<div class="detail"><h3>${esc(stop.name)}</h3><p class="muted">読み込み中…</p></div>`;
  await ensureDepartures(op);
  const serving = op.patterns
    .map((p, pi) => ({ p, pi, at: p.stops.indexOf(index) }))
    .filter(x => x.at >= 0);
  box.innerHTML = `<div class="detail">
    <h3>${esc(stop.name)}${stop.number ? ` <span class="meta">${esc(stop.number)}番のりば</span>` : ''}</h3>
    <p class="meta">${esc(op.name)}（${esc(op.prefectures.join('・'))}）${stop.kana ? ` / ${esc(stop.kana)}` : ''}</p>
    <p><strong>次のバス</strong><br>${nextBusHtml(op, index)}</p>
    <p><strong>停車する系統（${serving.length}）</strong></p>
    <ul class="result-list">${serving.slice(0, 30).map(x => `
      <li><button type="button" class="link" data-pattern="${x.pi}">${esc(x.p.title)}</button>
      <span class="meta">${esc(op.stops[x.p.stops[0]]?.name || '')} → ${esc(op.stops[x.p.stops[x.p.stops.length - 1]]?.name || '')}（${x.p.stops.length}停留所）</span></li>`).join('')}
    </ul>${serving.length > 30 ? '<p class="muted">ほか多数。系統一覧で絞り込んでください。</p>' : ''}
  </div>`;
  box.querySelectorAll('[data-pattern]').forEach(btn =>
    btn.addEventListener('click', () => showPatternDetail(op, Number(btn.dataset.pattern), index)));
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ---- 系統一覧・詳細 ----
function renderPatterns() {
  const q = normalize($('pattern-input').value.trim());
  const box = $('pattern-results');
  const hits = [];
  for (const op of visibleOperators()) {
    op.patterns.forEach((p, pi) => {
      const first = op.stops[p.stops[0]]?.name || '';
      const last = op.stops[p.stops[p.stops.length - 1]]?.name || '';
      if (!q || normalize(p.title).includes(q) || normalize(first).includes(q) || normalize(last).includes(q)) {
        hits.push({ op, p, pi, first, last });
      }
    });
  }
  if (!hits.length) { box.innerHTML = '<p class="muted">該当する系統がありません。</p>'; return; }
  box.innerHTML = `<p class="muted">${hits.length.toLocaleString()}系統${hits.length > 50 ? '（先頭50件を表示）' : ''}</p>
    <ul class="result-list">${hits.slice(0, 50).map((h, n) => `
      <li><button type="button" class="link" data-hit="${n}">${esc(h.p.title)}</button>
      <div class="meta">${esc(h.op.name)} / ${esc(h.first)} → ${esc(h.last)}（${h.p.stops.length}停留所）</div></li>`).join('')}</ul>`;
  box.querySelectorAll('[data-hit]').forEach(btn =>
    btn.addEventListener('click', () => showPatternDetail(hits[Number(btn.dataset.hit)].op, hits[Number(btn.dataset.hit)].pi)));
}

function showPatternDetail(op, patternIndex, highlightStop = -1) {
  const p = op.patterns[patternIndex];
  if (!p) return;
  const box = $('pattern-detail');
  const COLLAPSE = 14;
  const renderList = expanded => {
    const idxs = p.stops.map((si, i) => ({ si, i }));
    const shown = expanded || idxs.length <= COLLAPSE
      ? idxs
      : [...idxs.slice(0, 5), null, ...idxs.slice(-5)];
    return `<ol class="route-line">${shown.map(x => x === null
      ? `<li class="meta">… 途中 ${idxs.length - 10} 停留所 …</li>`
      : `<li class="${x.i === 0 || x.i === idxs.length - 1 ? 'terminal' : ''} ${x.si === highlightStop ? 'highlight' : ''}">${esc(op.stops[x.si]?.name || '')}</li>`
    ).join('')}</ol>
    ${idxs.length > COLLAPSE ? `<button type="button" class="toggle-stops">${expanded ? '途中停留所を折りたたむ' : `途中停留所をすべて表示（${idxs.length}停留所）`}</button>` : ''}`;
  };
  box.innerHTML = `<div class="detail">
    <h3>${esc(p.title)}</h3>
    <p class="meta">${esc(op.name)}（${esc(op.prefectures.join('・'))}）${p.direction ? ` / ${esc(p.direction)}` : ''}</p>
    <div id="pattern-stops">${renderList(false)}</div>
  </div>`;
  const wireToggle = expanded => {
    box.querySelector('.toggle-stops')?.addEventListener('click', () => {
      $('pattern-stops').innerHTML = renderList(!expanded);
      wireToggle(!expanded);
    });
  };
  wireToggle(false);
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ---- 直通検索 ----
function wireSuggest(inputId, listId) {
  const input = $(inputId), list = $(listId);
  input.addEventListener('input', () => {
    const hits = searchStops(input.value.trim(), 8);
    // 同名バス停は1つにまとめる
    const names = [...new Map(hits.map(h => [h.stop.name, h])).values()];
    if (!names.length) { list.hidden = true; list.innerHTML = ''; return; }
    list.innerHTML = names.map(h =>
      `<li tabindex="0">${esc(h.stop.name)} <span class="meta">${esc(h.op.name)}</span></li>`).join('');
    list.hidden = false;
    list.querySelectorAll('li').forEach((li, i) => {
      const pick = () => { input.value = names[i].stop.name; list.hidden = true; };
      li.addEventListener('click', pick);
      li.addEventListener('keydown', e => { if (e.key === 'Enter') pick(); });
    });
  });
  input.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 150));
}

async function searchDirect() {
  const fromQ = normalize($('from-input').value.trim());
  const toQ = normalize($('to-input').value.trim());
  const box = $('direct-results');
  if (!fromQ || !toQ) { box.innerHTML = '<p class="muted">出発バス停と到着バス停の両方を入力してください。</p>'; return; }

  const results = [];
  for (const op of visibleOperators()) {
    // 名前が一致する停留所indexの集合（完全一致を優先し、無ければ部分一致）
    const matchSet = q => {
      const exact = new Set(), partial = new Set();
      op.stops.forEach((s, i) => {
        if (normalize(s.name) === q) exact.add(i);
        else if (normalize(s.name).includes(q)) partial.add(i);
      });
      return exact.size ? exact : partial;
    };
    const fromSet = matchSet(fromQ), toSet = matchSet(toQ);
    if (!fromSet.size || !toSet.size) continue;
    op.patterns.forEach((p, pi) => {
      let fromAt = -1, toAt = -1;
      p.stops.forEach((si, i) => {
        if (fromAt < 0 && fromSet.has(si)) fromAt = i;
        if (toSet.has(si)) toAt = i;
      });
      if (fromAt >= 0 && toAt > fromAt) {
        results.push({ op, p, pi, fromAt, toAt, fromStop: p.stops[fromAt], toStop: p.stops[toAt] });
      }
    });
  }

  if (!results.length) {
    box.innerHTML = '<p class="muted">直通バスが見つかりませんでした。バス停名の表記を変えるか、絞り込みを外してみてください。（乗り換え検索は今後の課題です）</p>';
    return;
  }
  results.sort((a, b) => (a.toAt - a.fromAt) - (b.toAt - b.fromAt));
  box.innerHTML = '<p class="muted">次のバスを確認中…</p>';
  for (const r of results.slice(0, 20)) await ensureDepartures(r.op);
  box.innerHTML = `<p class="muted">直通 ${results.length}系統${results.length > 20 ? '（停留所数が少ない順に20件）' : ''}</p>
    <ul class="result-list">${results.slice(0, 20).map((r, n) => `
      <li><button type="button" class="link" data-result="${n}">${esc(r.p.title)}</button>
      <span class="meta">${esc(r.op.name)}</span>
      <div>${esc(r.op.stops[r.fromStop]?.name || '')} → ${esc(r.op.stops[r.toStop]?.name || '')}
        <span class="meta">（${r.toAt - r.fromAt}停留所先）</span></div>
      <div>${nextBusHtml(r.op, r.fromStop)}</div></li>`).join('')}</ul>`;
  box.querySelectorAll('[data-result]').forEach(btn =>
    btn.addEventListener('click', () => {
      const r = results[Number(btn.dataset.result)];
      showPatternDetail(r.op, r.pi, r.fromStop);
    }));
}

// ---- イベント ----
$('pref-filter').addEventListener('change', () => { renderOperatorSummary(); renderStopResults(); renderPatterns(); });
$('operator-filter').addEventListener('change', () => { renderOperatorSummary(); renderStopResults(); renderPatterns(); });
$('stop-input').addEventListener('input', renderStopResults);
$('pattern-input').addEventListener('input', renderPatterns);
$('direct-btn').addEventListener('click', searchDirect);
$('swap-btn').addEventListener('click', () => {
  const a = $('from-input').value;
  $('from-input').value = $('to-input').value;
  $('to-input').value = a;
});
wireSuggest('from-input', 'from-suggest');
wireSuggest('to-input', 'to-suggest');

loadData().catch(e => {
  $('data-status').textContent = `データの読み込みに失敗しました: ${e.message}`;
});
