// バス遅延ボード＋地図（リアルタイム位置・遅延）
// データ: bus-data ブランチの bus-delay.json（GitHub Actionsが1分ごとに更新）。
// 無ければ data/sample-delay.json を「サンプル」と明示して表示する。
// 外部由来の文字列はすべて textContent で入れる（XSS対策）。
// テーマは電車版と同じ方式: localStorage "theme" = auto/light/dark、
// data-theme 属性＋prefers-color-scheme。地図タイルもテーマ連動。

const DELAY_URL = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/bus-data/bus-delay.json';
// CARTO basemaps のタイルキー（susukiling.github.io ドメイン制限済みの公開前提キー。
// 電車版の旧地図で使っていたものを再利用。ローカル表示では403になるため、
// その場合は国土地理院淡色タイルへ自動フォールバックする）
const CARTO_KEY = 'cb1_5pfn_1_d22ec2173cbd060b4d84e0ef';
const $ = id => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const delayClass = min => (min === null || min === undefined ? 'none'
  : min >= 10 ? 'bad' : min >= 5 ? 'warn' : min >= 1 ? 'slight' : 'ok');
const fmtMin = min => (min === null || min === undefined ? '—' : `${min}分`);

// ---------- テーマ（電車版方式） ----------
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const themeSetting = () => { try { return localStorage.getItem('theme') || 'auto'; } catch { return 'auto'; } };
const effectiveTheme = () => {
  const setting = themeSetting();
  return setting === 'auto' ? (darkQuery.matches ? 'dark' : 'light') : setting;
};
function applyTheme(setting) {
  const root = document.documentElement;
  if (setting === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', setting);
  try { localStorage.setItem('theme', setting); } catch {}
  for (const btn of document.querySelectorAll('#theme-seg [data-themeset]')) {
    btn.classList.toggle('on', btn.dataset.themeset === setting);
  }
  updateTileLayer();
}
for (const btn of document.querySelectorAll('#theme-seg [data-themeset]')) {
  btn.addEventListener('click', () => applyTheme(btn.dataset.themeset));
}
darkQuery.addEventListener?.('change', () => { if (themeSetting() === 'auto') updateTileLayer(); });

// ---------- 地図 ----------
let map = null;
let tileLayer = null;
let tileFallback = false; // CARTOが使えない環境（ローカル等）ではGSI淡色＋反転
let busLayer = null;
let lastData = null;
let fittedOnce = false;

const tileUrl = theme => tileFallback
  ? 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png'
  : `https://{s}.basemaps.cartocdn.com/${theme === 'dark' ? 'dark_all' : 'light_all'}/{z}/{x}/{y}{r}.png?key=${CARTO_KEY}`;
const tileAttribution = () => tileFallback
  ? '出典: <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>'
  : '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>';

function updateTileLayer() {
  if (!map || !window.L) return;
  const theme = effectiveTheme();
  if (tileLayer) map.removeLayer(tileLayer);
  tileLayer = L.tileLayer(tileUrl(theme), {
    maxZoom: 19, subdomains: 'abcd', attribution: tileAttribution(),
  });
  let errors = 0;
  tileLayer.on('tileerror', () => {
    // ドメイン制限外（ローカル確認など）ではCARTOが403になる。その場合だけGSIへ切替
    if (!tileFallback && ++errors >= 4) {
      tileFallback = true;
      updateTileLayer();
    }
  });
  tileLayer.addTo(map);
  // GSI淡色タイルのダーク表示はCSSフィルター反転で近似する
  const pane = map.getPane('tilePane');
  if (pane) pane.style.filter = tileFallback && theme === 'dark' ? 'invert(90%) hue-rotate(180deg)' : '';
}

function initMap() {
  if (!window.L || map) return;
  map = L.map('bus-map', { preferCanvas: true }).setView([35.68, 139.76], 10);
  busLayer = L.layerGroup().addTo(map);
  updateTileLayer();
}

const pointColor = min => (min === null || min === undefined || min < 5 ? '#1b7a3c'
  : min < 10 ? '#f59e0b' : '#e5383b');

function renderMap(data) {
  initMap();
  if (!map || !busLayer) return;
  const filterId = $('map-operator-filter').value;
  busLayer.clearLayers();
  const bounds = [];
  let shown = 0;
  for (const op of data.operators || []) {
    if (filterId && op.id !== filterId) continue;
    for (const pos of op.positions || []) {
      if (typeof pos.lat !== 'number' || typeof pos.lon !== 'number') continue;
      const marker = L.circleMarker([pos.lat, pos.lon], {
        radius: 6, weight: 1.5, color: '#fff',
        fillColor: pointColor(pos.delayMin), fillOpacity: 0.92,
      });
      const popup = el('div', 'bus-popup');
      const fmtTime = epoch => new Date(epoch * 1000)
        .toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
      const routeName = pos.routeName || pos.routeId || '系統不明';
      popup.append(el('div', 'bus-popup-route',
        pos.headsign ? `${routeName} ${pos.headsign}行き` : routeName));
      popup.append(el('div', 'bus-popup-op', op.name));
      popup.append(el('div', 'bus-popup-delay',
        pos.delayMin === null || pos.delayMin === undefined
          ? (pos.hasPrediction ? '遅れ: データなし' : '遅延・到着予測データなし（位置のみ配信）')
          : pos.delayMin >= 1 ? `約${pos.delayMin}分遅れ` : 'ほぼ定刻'));
      const nextStops = pos.nextStops || [];
      if (nextStops.length) {
        const list = el('ul', 'bus-popup-stops');
        nextStops.forEach((s, i) => {
          const li = el('li', '');
          li.append(el('span', 'bus-popup-stop-name', `${i === 0 ? '次は ' : ''}${s.name}`));
          li.append(el('span', 'bus-popup-stop-time', fmtTime(s.time)));
          list.append(li);
        });
        popup.append(list);
      }
      if (pos.destTime && pos.headsign &&
          !nextStops.some(s => s.name === pos.headsign && s.time === pos.destTime)) {
        popup.append(el('div', 'bus-popup-dest', `終点 ${pos.headsign} ${fmtTime(pos.destTime)}着予定`));
      }
      if (pos.timestamp) {
        popup.append(el('div', 'bus-popup-meta',
          `位置更新: ${new Date(pos.timestamp * 1000).toLocaleTimeString('ja-JP')}`));
      }
      marker.bindPopup(popup);
      marker.addTo(busLayer);
      bounds.push([pos.lat, pos.lon]);
      shown++;
    }
  }
  if (bounds.length && !fittedOnce) {
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 12 });
    fittedOnce = true;
  }
  return shown;
}

function syncOperatorFilter(data) {
  const select = $('map-operator-filter');
  const current = select.value;
  const ids = (data.operators || []).map(op => op.id).join(',');
  if (select.dataset.ids === ids) return;
  select.dataset.ids = ids;
  select.replaceChildren();
  const all = el('option', '', 'すべての事業者');
  all.value = '';
  select.append(all);
  for (const op of data.operators || []) {
    const opt = el('option', '', `${op.name}（${(op.positions || []).length}台）`);
    opt.value = op.id;
    select.append(opt);
  }
  select.value = [...select.options].some(o => o.value === current) ? current : '';
}
$('map-operator-filter').addEventListener('change', () => { if (lastData) renderMap(lastData); });

// ---------- 遅延ボード ----------
function renderBoard(data, isSample) {
  const status = $('delay-status');
  const board = $('delay-board');
  const generated = data.generatedAt ? new Date(data.generatedAt) : null;
  const ageMin = generated ? Math.floor((Date.now() - generated.getTime()) / 60000) : null;
  const totalPositions = (data.operators || []).reduce((n, op) => n + (op.positions || []).length, 0);
  status.className = 'delay-status' + (isSample ? ' sample' : '');
  status.textContent = isSample
    ? '⚠ サンプル表示中 — これは実データではありません。bus-data ブランチの bus-delay.json があると自動で実データに切り替わります。'
    : `更新: ${generated.toLocaleString('ja-JP')}${ageMin !== null && ageMin >= 5 ? `（${ageMin}分前・更新が止まっている可能性があります）` : ''} / 地図表示 ${totalPositions}台 / 60秒ごとに自動再読込`;

  const operators = [...(data.operators || [])]
    .sort((a, b) => (b.maxDelayMin ?? -Infinity) - (a.maxDelayMin ?? -Infinity) || (b.delayed10 || 0) - (a.delayed10 || 0));
  board.replaceChildren();
  if (!operators.length) {
    board.append(el('p', 'muted', '遅延データを取得できた事業者がまだありません。'));
    return;
  }
  for (const op of operators) {
    const card = el('article', 'delay-card');
    const head = el('div', 'delay-card-head');
    head.append(el('h3', '', op.name));
    const badge = el('span', `delay-badge ${delayClass(op.maxDelayMin)}`,
      op.maxDelayMin === null || op.maxDelayMin === undefined
        ? '遅延データなし'
        : op.maxDelayMin >= 1 ? `最大 ${fmtMin(op.maxDelayMin)}遅れ` : 'ほぼ定刻');
    head.append(badge);
    card.append(head);
    card.append(el('p', 'meta',
      `${(op.prefectures || []).join('・')} / 走行中 ${op.vehicles ?? 0}台` +
      ` / 5分以上遅れ ${op.delayed5 ?? 0}便 / 10分以上 ${op.delayed10 ?? 0}便` +
      ` / 平均遅れ ${fmtMin(op.avgDelayMin)}`));
    const routes = (op.routes || []).filter(r => (r.maxDelayMin ?? 0) >= 1).slice(0, 5);
    if (routes.length) {
      const list = el('ul', 'delay-routes');
      for (const r of routes) {
        const li = el('li', '');
        li.append(el('span', `delay-badge small ${delayClass(r.maxDelayMin)}`, fmtMin(r.maxDelayMin)));
        li.append(document.createTextNode(` ${r.routeName || r.routeId}（5分以上遅れ ${r.delayed5}便 / 走行中 ${r.vehicles}台）`));
        list.append(li);
      }
      card.append(list);
    }
    board.append(card);
  }
}

function renderAll(data, isSample) {
  lastData = data;
  syncOperatorFilter(data);
  renderBoard(data, isSample);
  renderMap(data);
}

async function loadDelay() {
  try {
    const res = await fetch(DELAY_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.operators?.length) throw new Error('事業者データなし');
    renderAll(data, !!data.sample);
  } catch {
    try {
      const res = await fetch('data/sample-delay.json', { cache: 'no-cache' });
      renderAll(await res.json(), true);
    } catch {
      $('delay-status').textContent = '遅延データの読み込みに失敗しました。';
    }
  }
}

applyTheme(themeSetting());
loadDelay();
setInterval(loadDelay, 60000);
