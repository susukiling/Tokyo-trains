import { LINES, LINE_BY_ID, COMPANIES, GROUPS, companyName } from './lines.js';
import { MAPS } from './maps.js';
import { MapView } from './mapview.js';
import { BOARD_LANGS, LANG_LABEL, HTML_LANG, STATUS_ICON, tr, statusLabel, boardText } from './i18n.js';
import * as FB from './firebase.js';
import { causeText } from './causes.js';
import { lineName, companyLabel } from './names.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const IC = {
  home:'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  train:'M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h2.23l2-2H14l2 2h2v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-7H6V6h5v4zm2 0V6h5v4h-5zm3.5 7c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
  board:'M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z',
  settings:'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  heart:'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  search:'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  play:'M8 5v14l11-7z', pause:'M6 19h4V5H6v14zm8-14v14h4V5h-4z', next:'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z', prev:'M6 6h2v12H6zm3.5 6l8.5 6V6z',
  full:'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
  google:'M21.35 11.1H12v2.9h5.35c-.5 2.4-2.5 3.7-5.35 3.7a5.9 5.9 0 110-11.8c1.5 0 2.8.55 3.8 1.45l2.1-2.1A9 9 0 1012 21c5.2 0 8.6-3.65 8.6-8.8 0-.4-.05-.8-.15-1.1z',
};
const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

// ---------- 状態 ----------
const S = {
  lang: store.get('lang', 'ja'), view: 'home', desktop: false, group: store.get('group', 'jr'),
  tab: 'list', only: false, q: '', sel: null,
  data: null, fetchedOk: true, user: null, favs: new Set(store.get('favs', [])),
  boardGroup: 'all', boardStyle: 'panel', boardIdx: 0, boardLang: 0, boardPlay: true, boardTick: 0,
};
let map = null, boardTimer = 0;
const DATA_URL = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/delay.json';
const BOARD_MS = 9000;

const t = k => tr(S.lang, k);
const SEV = { suspended: 0, delay: 1, resumed: 2, other: 3, normal: 4, unknown: 5 };

function statusOf(id) {
  const l = LINE_BY_ID[id], d = S.data?.lines?.[id];
  if (d) return d.s;
  if (!S.data?.ok || !l?.cov) return 'unknown';
  return 'normal';
}
const noteOf = (id, lang) => { const d = S.data?.lines?.[id]; if (!d) return ''; return lang === 'en' ? (d.te || causeText(d.t, 'en') || d.t || '') : (d.t || ''); };
const fmtTime = iso => { try { return new Date(iso).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const sorted = ids => [...ids].sort((a, b) => SEV[statusOf(a)] - SEV[statusOf(b)]);
const lname = (l, lang = S.lang) => lang === 'en' ? l.en : l.ja;
const coName = l => companyName(l, S.lang === 'en' ? 'en' : 'ja');
const pill = (s, lang = S.lang) => `<span class="pill s-${s}"><i>${STATUS_ICON[s]}</i>${esc(statusLabel(lang, s))}</span>`;
const heart = id => `<button class="heart${S.favs.has(id) ? ' on' : ''}" data-fav="${id}" aria-label="${esc(S.favs.has(id) ? t('favDel') : t('favAdd'))}" aria-pressed="${S.favs.has(id)}">${icon('heart')}</button>`;

// ---------- データ ----------
async function loadData() {
  try {
    // 本番: dataブランチ(Actionsが5分ごとに更新)から取得。失敗したら同梱のデモデータ。
    let r = await fetch(`${DATA_URL}?t=${Math.floor(Date.now() / 60000)}`, { cache: 'no-store' }).catch(() => null);
    if (!r || !r.ok) r = await fetch('data/delay.json', { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    S.data = await r.json(); S.fetchedOk = true;
  } catch (e) { console.warn('delay.json load failed', e); S.fetchedOk = false; }
  paint();
}
const delayedIds = () => sorted(LINES.map(l => l.id).filter(id => ['delay', 'suspended', 'resumed', 'other'].includes(statusOf(id))));

// ---------- お気に入り ----------
async function toggleFav(id) {
  S.favs.has(id) ? S.favs.delete(id) : S.favs.add(id);
  store.set('favs', [...S.favs]);
  if (S.user) FB.saveFavs(S.user.uid, [...S.favs]).catch(e => console.warn(e));
  paint();
}
// ---------- 画面骨格 ----------
const NAV = () => [['home', 'home', t('home')], ['status', 'train', t('status')], ...(S.desktop ? [['board', 'board', t('board')]] : []), ['settings', 'settings', t('settings')]];
function navHtml() {
  return `<nav class="nav ${S.desktop ? 'rail' : 'bar glass'}" aria-label="main">${NAV().map(([v, ic, lb]) =>
    `<button class="navitem${S.view === v ? ' on' : ''}" data-view="${v}"><span class="pillind">${icon(ic)}</span><span class="lb">${esc(lb)}</span></button>`).join('')}</nav>`;
}
function langSeg() {
  return `<div class="seg" role="group" aria-label="${esc(t('lang'))}">${['ja', 'en'].map(l => `<button data-lang="${l}" class="${S.lang === l ? 'on' : ''}">${LANG_LABEL[l]}</button>`).join('')}</div>`;
}
function topbar(title) {
  return `<header class="top"><h1>${esc(title)}</h1><div class="topr"><span class="upd" id="upd"></span>${S.desktop ? langSeg() : ''}</div></header>`;
}

function mount() {
  clearInterval(boardTimer); boardTimer = 0;
  map?.destroy(); map = null;
  if (!S.desktop && S.view === 'board') S.view = 'status';
  document.documentElement.lang = HTML_LANG[S.lang] || 'ja';
  document.title = t('appTitle');
  document.body.dataset.page = S.view; document.body.dataset.layout = S.desktop ? 'desktop' : 'mobile';
  const v = { home: homeView, status: statusView, board: boardView, settings: settingsView }[S.view];
  $('#app').innerHTML = `<div class="shell ${S.desktop ? 'is-desktop' : 'is-mobile'}">${navHtml()}<main class="main v-${S.view}">${v()}</main></div>`;
  afterMount();
  paint();
}

// ---------- ホーム(オーロラ) ----------
function homeView() {
  return `<div class="aurora" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <section class="home">
    <header class="top home-top"><div><p class="eyebrow">${esc(new Date().toLocaleDateString(S.lang === 'en' ? 'en-US' : 'ja-JP', { timeZone: 'Asia/Tokyo', month: 'long', day: 'numeric', weekday: 'long' }))}</p><h1>${esc(t('appTitle'))}</h1></div>${S.desktop ? langSeg() : ''}</header>
    <div id="homeSummary" class="glass card summary"></div>
    <h2 class="sec">${esc(t('favorites'))}</h2>
    <div id="homeFav" class="favgrid"></div>
    <div id="homeLogin"></div>
    <h2 class="sec">${esc(t('delayLines'))}</h2>
    <div id="homeDelay" class="chips"></div>
  </section>`;
}
function paintHome() {
  const ids = delayedIds().filter(id => statusOf(id) !== 'resumed' && statusOf(id) !== 'other');
  $('#homeSummary').innerHTML = `<div class="big"><b>${ids.length}</b><span>${esc(t('delayLines'))}</span></div><div class="meta">${statusBanner()}</div>`;
  const favs = [...S.favs].filter(id => LINE_BY_ID[id]);
  $('#homeFav').innerHTML = favs.length ? sorted(favs).map(id => {
    const l = LINE_BY_ID[id], s = statusOf(id);
    return `<article class="glass card fav s-${s}" data-open="${id}" style="--c:${l.color}"><div class="favhead"><span class="dot"></span><div><small>${esc(coName(l))}</small><strong>${esc(lname(l))}</strong></div>${heart(id)}</div>${pill(s)}<p>${esc(noteOf(id, S.lang) || (s === 'normal' ? t('allNormal') : ''))}</p></article>`;
  }).join('') : `<p class="glass card empty">${esc(t('noFav'))}</p>`;
  $('#homeLogin').innerHTML = loginCard();
  $('#homeDelay').innerHTML = ids.length ? ids.slice(0, 24).map(id => { const l = LINE_BY_ID[id]; return `<button class="chip s-${statusOf(id)}" data-open="${id}" style="--c:${l.color}"><span class="dot"></span>${esc(lname(l))}</button>`; }).join('') : `<p class="glass card empty">${esc(t('allNormal'))}</p>`;
}
function loginCard() {
  if (!FB.configured) return `<p class="glass card note">${esc(t('fbOff'))}</p>`;
  return S.user
    ? `<div class="glass card login"><div class="who"><img alt="" src="${esc(S.user.photoURL || '')}" referrerpolicy="no-referrer"><span>${esc(S.user.displayName || S.user.email || '')}</span></div><button class="btn tonal" data-act="logout">${esc(t('logout'))}</button></div>`
    : `<div class="glass card login"><span>${esc(t('loginNeeded'))}</span><button class="btn filled" data-act="login">${icon('google')}${esc(t('login'))}</button></div>`;
}
function statusBanner() {
  const bits = [];
  if (S.data?.demo) bits.push(`<span class="warn">${esc(t('demo'))}</span>`);
  if (S.data?.stale || !S.fetchedOk || (S.data && !S.data.ok)) bits.push(`<span class="warn">${esc(t('stale'))}</span>`);
  if (S.data?.updatedAt) bits.push(`${esc(t('updated'))} ${fmtTime(S.data.updatedAt)}`);
  return bits.join(' · ');
}

// ---------- 運行情報(一覧・地図・操作型) ----------
function statusView() {
  const groups = Object.keys(GROUPS).map(g => `<button class="fchip${S.group === g ? ' on' : ''}" data-group="${g}">${esc(GROUPS[g][S.lang === 'en' ? 'en' : 'ja'])}</button>`).join('');
  const toolbar = `<div class="toolbar"><div class="chips">${groups}<button class="fchip${S.only ? ' on' : ''}" data-only="1">${esc(t('delayedOnly'))}</button></div>
    <label class="search">${icon('search')}<input id="q" type="search" placeholder="${esc(t('search'))}" value="${esc(S.q)}" autocomplete="off"></label></div>`;
  if (S.desktop) {
    return `${topbar(t('status'))}${toolbar}<div class="split"><section class="pane list"><ul id="list" class="rows"></ul></section><section class="pane mapwrap"><div id="map" class="mapbox"></div><div id="mapnote" class="mapnote"></div><div id="detail" class="detail glass"></div></section></div>`;
  }
  return `${topbar(t('status'))}<div class="seg wide tabs" role="tablist"><button data-tab="list" class="${S.tab === 'list' ? 'on' : ''}">${esc(t('list'))}</button><button data-tab="map" class="${S.tab === 'map' ? 'on' : ''}">${esc(t('map'))}</button></div>${toolbar}
    ${S.tab === 'list' ? `<ul id="list" class="rows"></ul>` : `<div class="mapwrap m"><div id="map" class="mapbox"></div><div id="mapnote" class="mapnote"></div><div id="detail" class="sheet glass"></div></div>`}`;
}
function visibleIds() {
  const q = S.q.trim().toLowerCase();
  return sorted(LINES.filter(l => l.grp === S.group).map(l => l.id)).filter(id => {
    const l = LINE_BY_ID[id];
    if (S.only && !['delay', 'suspended', 'resumed', 'other'].includes(statusOf(id))) return false;
    if (q && !(`${l.ja} ${l.en} ${COMPANIES[l.co].ja} ${COMPANIES[l.co].en}`.toLowerCase().includes(q))) return false;
    return true;
  });
}
function rowHtml(id) {
  const l = LINE_BY_ID[id], s = statusOf(id), n = noteOf(id, S.lang);
  return `<li class="row s-${s}${S.sel === id ? ' sel' : ''}" data-pick="${id}" style="--c:${l.color}"><span class="bar"></span><div class="rb"><div class="rt"><small>${esc(coName(l))}</small><strong>${esc(lname(l))}</strong></div>${n ? `<p>${esc(n)}</p>` : ''}</div>${pill(s)}${heart(id)}</li>`;
}
function detailHtml(id) {
  if (!id) return `<p class="hint">${esc(t('pickLine'))}</p>`;
  const l = LINE_BY_ID[id], s = statusOf(id), n = noteOf(id, S.lang);
  return `<div class="dh" style="--c:${l.color}"><span class="bar"></span><div><small>${esc(coName(l))}</small><h3>${esc(lname(l))}</h3></div>${heart(id)}</div>${pill(s)}<h4>${esc(t('reason'))}</h4><p>${esc(n || t('noReason'))}</p>`;
}
function mapKeyForGroup(g) { return MAPS[g] ? g : null; }

function paintStatus() {
  const list = $('#list'); if (list) {
    const ids = visibleIds();
    list.innerHTML = ids.map(rowHtml).join('') || `<li class="empty">${esc(t('allNormal'))}</li>`;
  }
  const mp = $('#map');
  if (mp) {
    const key = mapKeyForGroup(S.group);
    if (key && (!map || map.key !== key)) { map?.destroy(); map = new MapView(mp, key, { onPick: id => { S.sel = id; map.select(id, statusOf); paintStatus(); }, dim: true, lang: S.lang }); }
    if (!key) { map?.destroy(); map = null; mp.innerHTML = privateLane(); }
    map?.update(statusOf);
    if (map) { map.sel = S.sel; map.update(statusOf); }
    const un = key ? LINES.filter(l => l.grp === S.group && !map.has(l.id) && ['delay', 'suspended', 'resumed', 'other'].includes(statusOf(l.id))) : [];
    $('#mapnote').innerHTML = `<span>${esc(key ? t('mapNote') : t('mapPrivateNote'))}</span>${un.length ? un.map(l => `<button class="chip s-${statusOf(l.id)}" data-pick="${l.id}" style="--c:${l.color}"><span class="dot"></span>${esc(lname(l))}</button>`).join('') : ''}`;
  }
  const dt = $('#detail'); if (dt) { dt.innerHTML = detailHtml(S.sel); dt.classList.toggle('show', !!S.sel); }
}
// 私鉄(第2弾までの暫定): 色つきレーン表示
function privateLane() {
  const ids = visibleIds();
  return `<div class="lanes">${ids.map(id => { const l = LINE_BY_ID[id]; return `<button class="lane s-${statusOf(id)}" data-pick="${id}" style="--c:${l.color}"><span class="bar"></span><span class="ln1">${esc(lname(l))}</span>${pill(statusOf(id))}</button>`; }).join('')}</div>`;
}

// ---------- 自動巡回(駅表示) ----------
function boardItems() {
  return delayedIds().filter(id => S.boardGroup === 'all' || LINE_BY_ID[id].grp === S.boardGroup);
}
function boardView() {
  const gs = ['all', ...Object.keys(GROUPS)].map(g => `<button class="fchip${S.boardGroup === g ? ' on' : ''}" data-bgroup="${g}">${esc(g === 'all' ? t('all') : GROUPS[g][S.lang === 'en' ? 'en' : 'ja'])}</button>`).join('');
  const sty = `<button class="fchip${S.boardStyle === 'panel' ? ' on' : ''}" data-bstyle="panel">パネル</button><button class="fchip${S.boardStyle === 'map' ? ' on' : ''}" data-bstyle="map">地図</button>`;
  return `${topbar(t('board'))}<div class="boardctl"><div class="chips">${gs}<span class="sep"></span>${sty}</div><div class="bbtns">
    <button class="icon" data-b="prev" aria-label="prev">${icon('prev')}</button><button class="icon" data-b="play" aria-label="play/pause">${icon(S.boardPlay ? 'pause' : 'play')}</button><button class="icon" data-b="next" aria-label="next">${icon('next')}</button><button class="icon" data-b="full" aria-label="fullscreen">${icon('full')}</button></div></div>
    <div id="board" class="board"><div id="bleft" class="bleft"></div><div id="bright" class="bright"></div><div id="bfoot" class="bfoot"></div></div>`;
}
const LOW = BOARD_LANGS.filter(l => l !== 'ja');   // 下段の言語(上段は常に日本語)
function ensureBoardMap(key, lang) {
  const right = $('#bright');
  if (!key) { map?.destroy(); map = null; return false; }
  if (!map || map.key !== key || !right.contains(map.host)) {
    map?.destroy(); right.innerHTML = '<div id="map" class="mapbox"></div>';
    map = new MapView($('#map'), key, { dim: true, lang });
  }
  map.setLang(lang); return true;
}
const causeIn = (id, lang) => {
  const ja = noteOf(id, 'ja');
  if (lang === 'ja') return ja || '';
  if (lang === 'en' && noteOf(id, 'en')) return noteOf(id, 'en');
  return causeText(ja, lang) || '';
};
function tickerText(id) {
  const l = LINE_BY_ID[id], s = statusOf(id), c = causeText(noteOf(id, 'ja'), 'ja');
  if (s === 'suspended') return `●${l.ja}は、${c ? c + 'の影響で、' : ''}運転を見合わせています。`;
  if (s === 'resumed') return `●${l.ja}は、運転を再開しました。一部列車に遅れが出ています。`;
  if (s === 'other') return `●${l.ja}について、お知らせがあります。詳しくは各社の案内をご確認ください。`;
  return `●${l.ja}は、${c ? c + 'の影響で、' : ''}一部列車に遅れが出ています。`;
}
const PIC = {
  delay: '<svg viewBox="0 0 48 48"><path d="M24 4 L46 43 H2 Z" fill="#ff7a00" stroke="#ff7a00" stroke-width="3" stroke-linejoin="round"/><path d="M24 16 L35 36 H13 Z" fill="#fff"/></svg>',
  suspended: '<svg viewBox="0 0 48 48"><path d="M8 8 L40 40 M40 8 L8 40" stroke="#e60012" stroke-width="9" stroke-linecap="butt" fill="none"/></svg>',
  normal: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="15" fill="none" stroke="#2e9e5b" stroke-width="7"/></svg>'
};
PIC.resumed = PIC.delay; PIC.other = PIC.delay; PIC.unknown = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="15" fill="none" stroke="#999" stroke-width="7"/></svg>';
const PLOW = LOW.filter(l => l !== 'en');   // パネル表示の下段(英語は入れない)
function paintPanels() {
  const items = boardItems(), el = $('#board'), foot = $('#bfoot');
  el.className = 'board panels' + (document.fullscreenElement ? ' fs' : '');
  const lang = PLOW[S.boardLang % PLOW.length]; el.dataset.lang = lang;
  const $l = $('#bleft'), $r = $('#bright'); $l.innerHTML = ''; $r.innerHTML = '';
  const per = 4, pages = Math.max(1, Math.ceil(items.length / per)), pg = S.boardIdx % pages;
  const cur = items.slice(pg * per, pg * per + per);
  if (!cur.length) {
    $l.outerHTML = `<div id="bleft" class="pgrid"><div class="pnl ok"><div class="pbody"><b class="pst">○ ${esc(boardText('ja', 'allNormal'))}</b><p lang="${HTML_LANG[lang]}">${esc(boardText(lang, 'allNormal'))}</p></div></div></div>`;
    foot.innerHTML = boardFoot(boardText('ja', 'allNormal')); return;
  }
  const cards = cur.map(id => {
    const l = LINE_BY_ID[id], st = statusOf(id), cj = causeIn(id, 'ja'), cl = causeIn(id, lang);
    return `<div class="pnl s-${st}" style="--c:${l.color}"><span class="pband"></span><div class="pbody">
      <small>${esc(companyLabel(l.co, 'ja'))}</small><strong class="pn">${esc(l.ja)}</strong>
      <div class="prow"><i class="pic">${PIC[st] || PIC.unknown}</i><b class="pst">${esc(statusLabel('ja', st))}</b><span class="pc"><small>${esc(boardText('ja', 'cause'))}:</small> ${esc(cj || boardText('ja', 'noCause'))}</span></div>
      <div class="plow" lang="${HTML_LANG[lang]}"><strong>${esc(lineName(l, lang))}</strong>
        <div class="prow2"><span><small>${esc(boardText(lang, 'status'))}:</small> <b>${esc(statusLabel(lang, st))}</b></span><span><small>${esc(boardText(lang, 'cause'))}:</small> ${esc(cl || boardText(lang, 'noCause'))}</span></div></div></div></div>`;
  }).join('');
  const g = $('#bleft'); g.outerHTML = `<div id="bleft" class="pgrid">${cards}</div>`;
  foot.innerHTML = boardFoot(cur.map(tickerText).join('      '));
}
function paintBoard() {
  if (!$('#board')) return;
  if (S.boardStyle === 'panel') return paintPanels();
  $('#board').className = 'board' + (document.fullscreenElement ? ' fs' : '');
  if ($('#bleft').classList.contains('pgrid')) { $('#bleft').className = 'bleft'; }
  const items = boardItems(), lang = LOW[S.boardLang % LOW.length];
  const left = $('#bleft'), right = $('#bright'), foot = $('#bfoot'), el = $('#board');
  el.dataset.lang = lang;
  const mlang = lang === 'ja-kobun' ? 'ja' : lang;
  if (!items.length) {
    left.className = 'bleft ok'; left.style.removeProperty('--c');
    left.innerHTML = `<div class="bicon s-normal">○</div><h2>${esc(boardText('ja', 'allNormal'))}</h2><h3 lang="${HTML_LANG[lang]}" class="alt">${esc(boardText(lang, 'allNormal'))}</h3>`;
    ensureBoardMap('jr', mlang); map.sel = null; map.update(statusOf);
    foot.innerHTML = boardFoot(boardText('ja', 'allNormal'), 0, 0); return;
  }
  S.boardIdx = S.boardIdx % items.length;
  const id = items[S.boardIdx], l = LINE_BY_ID[id], s = statusOf(id);
  const causeJa = causeIn(id, 'ja'), causeLow = causeIn(id, lang);
  left.className = `bleft s-${s}`; left.style.setProperty('--c', l.color);
  left.innerHTML = `<section class="b1"><span class="bar"></span><div class="b1t"><small>${esc(companyLabel(l.co, 'ja'))}</small><strong>${esc(l.ja)}</strong></div></section>
    <section class="bst"><i class="bi s-${s}">${STATUS_ICON[s]}</i><b>${esc(statusLabel('ja', s))}</b></section>
    <section class="bca"><small>${esc(boardText('ja', 'cause'))}:</small><span>${esc(causeJa || boardText('ja', 'noCause'))}</span></section>
    <section class="b2" lang="${HTML_LANG[lang]}"><strong>${esc(lineName(l, lang))}</strong><small>${esc(companyLabel(l.co, lang))}</small>
      <p><small>${esc(boardText(lang, 'status'))}:</small> <b>${esc(statusLabel(lang, s))}</b></p>
      <p><small>${esc(boardText(lang, 'cause'))}:</small> <span>${esc(causeLow || boardText(lang, 'noCause'))}</span></p></section>
    <div class="bnum">${S.boardIdx + 1}<i></i>${items.length}</div>`;
  const key = MAPS[l.grp] && MAPS[l.grp].lines.some(x => x.id === id) ? l.grp : null;
  if (ensureBoardMap(key, mlang)) { map.sel = id; map.update(statusOf); map.focus([id], { pad: 1.25 }); }
  else right.innerHTML = `<div class="bigband" style="--c:${l.color}"><span>${esc(l.ja)}</span><em>${esc(l.en)}</em></div>`;
  foot.innerHTML = boardFoot(tickerText(id), S.boardIdx + 1, items.length);
}
function boardFoot(text) {
  return `<span class="tick"><span>${esc(text)}</span></span><span class="bprog${S.boardPlay ? ' run' : ''}"></span>`;
}
function boardStep(d = 1) {
  const n = boardItems().length || 1;
  S.boardIdx = (S.boardIdx + d + n) % n; S.boardLang = (S.boardLang + 1) % BOARD_LANGS.length; S.boardTick++;
  paintBoard();
}
function startBoardTimer() {
  clearInterval(boardTimer);
  if (S.view === 'board' && S.boardPlay) boardTimer = setInterval(() => boardStep(1), BOARD_MS);
}

// ---------- 設定 ----------
function settingsView() {
  return `${topbar(t('settings'))}<div class="groupbox"><div class="gl"><span>${esc(t('lang'))}</span>${langSeg()}</div></div><div id="setLogin" class="groupbox"></div>
  <div class="groupbox"><div class="gl col"><small>${esc(t('updated'))}</small><span id="setUpd"></span></div></div>`;
}
function paintSettings() {
  const sl = $('#setLogin'); if (sl) sl.innerHTML = loginCard();
  const su = $('#setUpd'); if (su) su.innerHTML = statusBanner() || '–';
}

// ---------- 描画更新 ----------
function paint() {
  const u = $('#upd'); if (u) u.textContent = S.data?.updatedAt ? `${t('updated')} ${fmtTime(S.data.updatedAt)}` : '';
  if (S.view === 'home') paintHome();
  else if (S.view === 'status') paintStatus();
  else if (S.view === 'board') paintBoard();
  else paintSettings();
}
function afterMount() { if (S.view === 'board') startBoardTimer(); }

// ---------- イベント ----------
document.addEventListener('click', async e => {
  const g = sel => e.target.closest(sel);
  let x;
  if ((x = g('[data-fav]'))) { e.stopPropagation(); return toggleFav(x.dataset.fav); }
  if ((x = g('[data-view]'))) { S.view = x.dataset.view; return mount(); }
  if ((x = g('[data-lang]'))) { S.lang = x.dataset.lang; store.set('lang', S.lang); return mount(); }
  if ((x = g('[data-tab]'))) { S.tab = x.dataset.tab; return mount(); }
  if ((x = g('[data-group]'))) { S.group = x.dataset.group; store.set('group', S.group); S.sel = null; return mount(); }
  if ((x = g('[data-only]'))) { S.only = !S.only; return mount(); }
  if ((x = g('[data-bstyle]'))) { S.boardStyle = x.dataset.bstyle; S.boardIdx = 0; return mount(); }
  if ((x = g('[data-bgroup]'))) { S.boardGroup = x.dataset.bgroup; S.boardIdx = 0; return mount(); }
  if ((x = g('[data-open]'))) { const id = x.dataset.open; S.group = LINE_BY_ID[id].grp; S.sel = id; S.view = 'status'; if (!S.desktop) S.tab = MAPS[S.group] ? 'map' : 'list'; mount(); setTimeout(() => map?.focus([id]), 60); return; }
  if ((x = g('[data-pick]'))) {
    S.sel = x.dataset.pick;
    if (S.desktop || S.tab === 'map') { map?.select(S.sel, statusOf); map?.focus([S.sel]); paintStatus(); }
    else { S.tab = MAPS[LINE_BY_ID[S.sel].grp] ? 'map' : 'list'; if (S.tab === 'map') { mount(); setTimeout(() => map?.focus([S.sel]), 60); } else paintStatus(); }
    return;
  }
  if ((x = g('[data-b]'))) {
    const b = x.dataset.b;
    if (b === 'next') { boardStep(1); startBoardTimer(); }
    else if (b === 'prev') { boardStep(-1); startBoardTimer(); }
    else if (b === 'play') { S.boardPlay = !S.boardPlay; mount(); }
    else if (b === 'full') { const el = $('#board'); (document.fullscreenElement ? document.exitFullscreen() : el?.requestFullscreen?.()); }
    return;
  }
  if ((x = g('[data-act]'))) {
    try { x.dataset.act === 'login' ? await FB.signIn() : await FB.signOut(); } catch (err) { console.warn(err); alert(String(err.message || err)); }
  }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; paintStatus(); } });
document.addEventListener('fullscreenchange', () => { $('#board')?.classList.toggle('fs', !!document.fullscreenElement); map?.apply(); });

const mq = matchMedia('(min-width: 900px)');
const onMq = () => { const d = mq.matches; if (d !== S.desktop) { S.desktop = d; mount(); } };
S.desktop = mq.matches; mq.addEventListener('change', onMq);

FB.watchAuth(async u => {
  S.user = u;
  if (u) {
    try {
      const remote = await FB.loadFavs(u.uid);
      if (remote) remote.forEach(x => S.favs.add(x));
      store.set('favs', [...S.favs]);
      await FB.saveFavs(u.uid, [...S.favs]);   // 端末内と統合して保存
    } catch (e) { console.warn(e); }
  }
  mount();
});

mount();
loadData();
setInterval(loadData, 60_000);   // 自動更新(1分ごとに配信ファイルを再取得)
