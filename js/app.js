import { LINES, LINE_BY_ID, COMPANIES, GROUPS, companyName } from './lines.js';
import { IO } from './icons.js';
import * as SND from './sound.js';
import * as PUSH from './push.js';
import * as LA from './localads.js';
import { BOARD_LANGS, LANG_LABEL, HTML_LANG, STATUS_ICON, tr, statusLabel, boardText } from './i18n.js';
import * as FB from './firebase.js';
import { causeText } from './causes.js';
import { startQuake, quakeHtml, demoQuake, demoData, loadCities, loadWarnings } from './extras.js';
import { symbolSvg } from './symbols.js';
import { s2t } from './zhtw.js';
import { EXTRA } from './langs.js';
import * as AI from './ai.js';
import { indexNet, search as routeSearch, norm as stNorm } from './route.js';
import { registerLang } from './i18n.js';
import { FARE_URL } from './config.js';
import { officialUrl } from './officialurls.js';
import * as RM from './remote.js';
import { indexFare, fare } from './jrfare.js';
import { registerCauses, CAUSES } from './causes.js';
import { zhConv, lineName, companyLabel } from './names.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const IC = {
  star:'M12 17.3l-6.2 3.7 1.6-7L2 9.2l7.2-.6L12 2l2.8 6.6 7.2.6-5.4 4.8 1.6 7z',
  route:'M21.71 11.29l-9-9a.996.996 0 0 0-1.41 0l-9 9a.996.996 0 0 0 0 1.41l9 9c.39.39 1.02.39 1.41 0l9-9a.996.996 0 0 0 0-1.41zM14 14.5V12h-4v3H8v-4c0-.55.45-1 1-1h5V7.5l3.5 3.5-3.5 3.5z', menu:'M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z', close:'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z',
  home:'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  train:'M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h2.23l2-2H14l2 2h2v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-7H6V6h5v4zm2 0V6h5v4h-5zm3.5 7c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
  board:'M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z',
  settings:'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  heart:'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  search:'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  play:'M8 5v14l11-7z', pause:'M6 19h4V5H6v14zm8-14v14h4V5h-4z', next:'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z', prev:'M6 6h2v12H6zm3.5 6l8.5 6V6z',
  sun:'M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.79 1.8 1.41-1.41-1.79-1.79-1.41 1.4z',
  cast:'M21 3H3c-1.1 0-2 .9-2 2v3h2V5h18v14h-7v2h7c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM1 18v3h3c0-1.66-1.34-3-3-3zm0-4v2c2.76 0 5 2.24 5 5h2c0-3.87-3.13-7-7-7zm0-4v2c4.97 0 9 4.03 9 9h2c0-6.08-4.93-11-11-11z',
  bell:'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  bellx:'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2zM3 3l18 18-1.4 1.4L1.6 4.4z',
  film:'M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z',
  pip:'M19 7h-8v6h8V7zm2-4H3c-1.1 0-2 .9-2 2v14c0 1.1.9 1.98 2 1.98h18c1.1 0 2-.88 2-1.98V5c0-1.1-.9-2-2-2zm0 16.01H3V4.98h18v14.03z',
  full:'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
  google:'M21.35 11.1H12v2.9h5.35c-.5 2.4-2.5 3.7-5.35 3.7a5.9 5.9 0 110-11.8c1.5 0 2.8.55 3.8 1.45l2.1-2.1A9 9 0 1012 21c5.2 0 8.6-3.65 8.6-8.8 0-.4-.05-.8-.15-1.1z',
};
const icon = (n, cls = '') => IO[n] ? `<svg class="ic ${cls}" viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round" aria-hidden="true">${IO[n]}</svg>` : `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

// ---------- 状態 ----------
const S = {
  lang: store.get('lang', 'ja'), view: 'home', desktop: false, group: (g => GROUPS[g] ? g : 'jr')(store.get('group', 'jr')),
  tab: 'list', only: false, q: '', sel: null,
  data: null, fetchedOk: true, user: null, favs: new Set(store.get('favs', [])),
  demo: store.get('demo', 'off'), rtab: 'search', rt: { from: '', to: '' }, rtOpt: { mode: 'best', via: '', stay: 60, timeMode: 'dep', arr: '', viaDep: '', ...store.get('rtOpt', {}) }, net: null, myroutes: store.get('myroutes', []), draft: [], showUnann: store.get('showUnann', true), aiText: store.get('aiText', false), blangs: loadBlangs(), quakeOn: store.get('quakeOn', true), cities: null,
  boardGroup: 'all', boardStyle: 'panel', boardIdx: 0, boardLang: 0, boardPlay: true, boardTick: 0,
};
let boardTimer = 0;
const loadKinds = () => { try { return { delay: true, ad: true, weather: true, news: true, furi: true, ...JSON.parse(localStorage.getItem('bkinds') || '{}') }; } catch { return { delay: true, ad: true, weather: true, news: true }; } };
S.kinds = loadKinds(); S.ads = [];
const DATA_URL = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/delay.json';
const BOARD_MS = 9000;

const t = k => tr(S.lang, k);
// 駅表示の下段に回す言語(順番・オン/オフは設定で変更)
function loadBlangs() {
  registerCustom();
  const BL_DEFAULT_ON = ['ja-easy', 'ko', 'zh', 'zh-tw', 'mn', 'az'];
  const all = BOARD_LANGS.filter(l => l !== 'ja'), saved = store.get('blangs', null);
  const order = saved ? [...saved.filter(x => all.includes(x.id)), ...all.filter(l => !saved.some(x => x.id === l)).map(id => ({ id, on: false }))]
    : [...BL_DEFAULT_ON, ...all.filter(l => !BL_DEFAULT_ON.includes(l))].map(id => ({ id, on: BL_DEFAULT_ON.includes(id) }));
  return order;
}
function loadBlangsFrom(saved) {
  const all = BOARD_LANGS.filter(l => l !== 'ja');
  return [...saved.filter(x => all.includes(x.id)), ...all.filter(l => !saved.some(x => x.id === l)).map(id => ({ id, on: false }))];
}
// ---- AIで追加した言語 ----
const LANG_EN = { ko: 'Korean', zh: 'Simplified Chinese', 'zh-tw': 'Traditional Chinese (Taiwan)', mn: 'Mongolian', az: 'Azerbaijani', th: 'Thai', vi: 'Vietnamese', id: 'Indonesian', en: 'English', 'ja-easy': 'Easy Japanese (やさしい日本語: short sentences, mostly hiragana, simple words)' };
const langEn = l => l.startsWith('ai:') ? l.slice(3) : LANG_EN[l];
function registerCustom() {
  for (const c of store.get('customLangs', [])) {
    if (EXTRA[c.id]) continue;
    EXTRA[c.id] = { label: c.dict.label, html: c.dict.html || 'und', mt: true, all: c.dict.all, unann: c.dict.unann, cnt: (n, m) => c.dict.cnt.replace('{n}', n).replace('{m}', m), S: c.dict.S, B: c.dict.B, causes: c.dict.causes, SENT: {} };
    registerLang(c.id, c.dict.label, c.dict.html, c.dict); registerCauses(c.id, c.dict.causes);
  }
}
async function addAiLang(name) {
  name = name.trim(); if (!name) return;
  const id = 'ai:' + name;
  if (S.blangs.some(x => x.id === id)) return;
  S.aiMsg = `AIが「${name}」に翻訳しています…`; mount();
  try {
    const causesEn = Object.fromEntries(CAUSES.map(c => [c.id, c.t.en]));
    const dict = await AI.buildDict(name, causesEn);
    const list = store.get('customLangs', []); list.push({ id, dict }); store.set('customLangs', list);
    registerCustom(); S.blangs.push({ id, on: true }); savePrefs(); S.aiMsg = `「${dict.label}」を追加しました(AI翻訳)`;
  } catch (e) { console.warn(e); S.aiMsg = '追加できませんでした。Firebase AI Logic の設定と言語名を確認してください。'; }
  mount();
}
function delAiLang(id) {
  store.set('customLangs', store.get('customLangs', []).filter(c => c.id !== id));
  S.blangs = S.blangs.filter(x => x.id !== id); if (!S.blangs.some(x => x.on)) S.blangs[0].on = true; savePrefs(); mount();
}
const plow = () => { const a = S.blangs.filter(x => x.on).map(x => x.id); return a.length ? a : ['ko']; };
const SEV = { suspended: 0, delay: 1, resumed: 2, other: 3, normal: 4, unknown: 5 };

function statusOf(id) {
  const l = LINE_BY_ID[id], d = S.data?.lines?.[id];
  if (d) return (d.u && !S.showUnann && d.s === 'delay') ? 'normal' : d.s;
  // データに項目が無い路線は「情報なし」。(項目なし=平常とみなすのは、有志の遅延JSONが生きているときだけ)
  if (!S.data?.ok || !l?.cov || !S.data.sources?.includes('rti-giken')) return 'unknown';
  return 'normal';
}
const noteOf = (id, lang) => { const d = S.data?.lines?.[id]; if (!d) return ''; return lang === 'en' ? (d.te || causeText(d.t, 'en') || d.t || '') : (d.t || ''); };
// 区間: ODPTの範囲があればそれ、なければ文中の「○○〜△△間」。無ければ全線
const sectionOf = id => {
  const d = S.data?.lines?.[id]; if (!d) return '';
  if (d.r) return d.r;
  const m = /([^\s、。「」()（）]{2,12})[〜～~ー－-]([^\s、。「」()（）]{2,12}?)駅?間/.exec(d.t || '');
  if (!m) return '全線';
  // 他社・他路線の区間(例「ＪＲ山手線:新宿〜渋谷」)は、この路線の区間ではないので使わない
  const own = (LINE_BY_ID[id]?.ja || '').replace(/線$/, '');
  const other = /[ＪJ][ＲR]|線[:：]?/.test(m[1]) && !(own && m[1].includes(own));
  return other ? '全線' : `${m[1]}〜${m[2]}`;
};
const sectionIn = (id, lang) => {
  const sec = sectionOf(id);
  if (lang === 'ja-easy') return sec === '全線' ? EXTRA['ja-easy'].all : sec;
  if (lang === 'ja' || lang === 'ja-kobun') return sec;
  if (sec === '全線') return { en: 'All lines', zh: '全线', 'zh-tw': '全線', ko: '전선', mn: 'Бүх шугам', az: 'Bütün xətt', ...Object.fromEntries(Object.entries(EXTRA).map(([k, v]) => [k, v.all])) }[lang] || '';
  const part = sec.split('〜').map(n => n.trim());
  const conv = n => lang === 'zh' ? zhConv(n) : lang === 'zh-tw' ? s2t(zhConv(n)) : n;
  return lang === 'zh' || lang === 'zh-tw' ? part.map(conv).join('〜') : '';
};
const fmtTime = iso => { try { return new Date(iso).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const sorted = ids => [...ids].sort((a, b) => SEV[statusOf(a)] - SEV[statusOf(b)]);
const lname = (l, lang = S.lang) => lang === 'en' ? l.en : l.ja;
const coName = l => companyName(l, S.lang === 'en' ? 'en' : 'ja');
const pill = (s, lang = S.lang) => `<span class="pill s-${s}"><i>${STATUS_ICON[s]}</i>${esc(statusLabel(lang, s))}</span>`;
const heart = id => `<button class="heart${S.favs.has(id) ? ' on' : ''}" data-fav="${id}" aria-label="${esc(S.favs.has(id) ? t('favDel') : t('favAdd'))}" aria-pressed="${S.favs.has(id)}">${icon('heart')}</button>`;

// ---------- データ ----------
async function loadData() {
  if (S.demo !== 'off') { S.data = demoData(S.demo); S.fetchedOk = true; return paint(); }
  try {
    // 本番: dataブランチ(Actionsが1分ごとに更新)から取得。失敗したら同梱のデモデータ。
    let r = await fetch(`${DATA_URL}?t=${Math.floor(Date.now() / 60000)}`, { cache: 'no-store' }).catch(() => null);
    if (!r || !r.ok) r = await fetch('data/delay.json', { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    S.data = await r.json(); S.fetchedOk = true;
  } catch (e) { console.warn('delay.json load failed', e); S.fetchedOk = false; }
  if (S.fetchedOk) soundSuspend();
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
const NAV = () => [['home', 'home', t('home')], ['status', 'train', t('status')], ['route', 'route', 'ルート検索'], ['myroute', 'star', 'マイルート'], ['weather', 'sun', '天気'], ['trains', 'pos', '走行位置'], ...(S.desktop ? [['board', 'board', t('board')]] : []), ['settings', 'settings', t('settings')]];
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
  if (!S.desktop && S.view === 'board') S.view = 'status';
  document.documentElement.lang = HTML_LANG[S.lang] || 'ja';
  document.title = t('appTitle');
  document.body.dataset.page = S.view; document.body.dataset.layout = S.desktop ? 'desktop' : 'mobile';
  const v = { home: homeView, status: statusView, route: () => routeView('search'), myroute: () => routeView('my'), weather: weatherView, trains: trainsView, board: boardView, settings: settingsView }[S.view];
  $('#app').innerHTML = `<div class="shell ${S.desktop ? 'is-desktop' : 'is-mobile'}">${navHtml()}<main class="main v-${S.view}">${v()}</main></div>`;
  afterMount();
  paint();
}

// ---------- ホーム(オーロラ) ----------
function homeView() {
  return `<div class="aurora" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <section class="home">
    <header class="top home-top"><button class="icon menubtn" data-menu="1" aria-label="メニュー" aria-expanded="false">${icon('menu')}</button><div class="homet"><p class="eyebrow">${esc(new Date().toLocaleDateString(S.lang === 'en' ? 'en-US' : 'ja-JP', { timeZone: 'Asia/Tokyo', month: 'long', day: 'numeric', weekday: 'long' }))}</p><h1>${esc(t('appTitle'))}</h1></div>${S.desktop ? langSeg() : ''}</header>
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
    return `${topbar(t('status'))}${toolbar}<div class="split"><section class="pane list"><ul id="list" class="rows"></ul></section><section class="pane mapwrap"><div id="detail" class="detail glass"></div></section></div>`;
  }
  return `${topbar(t('status'))}${toolbar}<ul id="list" class="rows"></ul><div id="detail" class="sheet glass"></div>`;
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
// 公式の情報へ(取得できない路線向け)。JR東日本の公式ページへのリンクと、京成電鉄公式Xの埋め込み(X公式の埋め込み機能)
function officialHtml(id) {
  const l = LINE_BY_ID[id]; if (!l) return '';
  const noData = !S.data?.lines?.[id];
  if (l.co === 'jre') return `<div class="official"><h4>公式の運行情報</h4>${noData ? '<p class="note">この路線は、このアプリでは情報を取得できていません。公式でご確認ください。</p>' : ''}<a class="btn tonal" href="${officialUrl(l)}" target="_blank" rel="noopener noreferrer">この路線の公式運行情報(JR東日本)</a> <a class="btn" href="https://www.jreast.co.jp/t_i/" target="_blank" rel="noopener noreferrer">JR東日本 運行情報一覧</a></div>`;
  if (l.co === 'keisei') return `<div class="official"><h4>京成電鉄の運行情報</h4><p class="note">京成電鉄は、ODPTに運行情報データがありません。公式Xの投稿を表示します(X公式の埋め込み。表示するとXのスクリプトを読み込みます)。</p>
    <div class="xrow"><button class="btn tonal" data-xembed="keiseirailway">${S.xopen ? '投稿を閉じる' : '公式Xの投稿を表示'}</button><a class="btn" href="https://x.com/keiseirailway" target="_blank" rel="noopener noreferrer">Xで開く</a></div><p><a class="btn tonal" href="${officialUrl(l)}" target="_blank" rel="noopener noreferrer">京成電鉄 公式の運行情報</a></p><div id="xbox" class="xbox"></div></div>`;
  const u = officialUrl(l);
  return u ? `<div class="official"><h4>公式の運行情報</h4><a class="btn tonal" href="${u}" target="_blank" rel="noopener noreferrer">${esc(coName(l))} 公式の運行情報</a></div>` : '';
}
function mountX() {
  const box = $('#xbox'); if (!box) return;
  if (!S.xopen) { box.innerHTML = ''; return; }
  box.innerHTML = '<a class="twitter-timeline" data-height="460" data-lang="ja" data-dnt="true" href="https://twitter.com/keiseirailway?ref_src=twsrc%5Etfw">京成電鉄 公式(X)</a>';
  const run = () => window.twttr?.widgets?.load(box);
  if (window.twttr?.widgets) return run();
  if (!document.getElementById('xjs')) { const sc = document.createElement('script'); sc.id = 'xjs'; sc.async = true; sc.src = 'https://platform.twitter.com/widgets.js'; sc.onload = run; document.head.appendChild(sc); }
}
function detailHtml(id) {
  if (!id) return `<p class="hint">${esc(t('pickLine'))}</p>`;
  const l = LINE_BY_ID[id], s = statusOf(id), n = noteOf(id, S.lang);
  return `<div class="dh" style="--c:${l.color}"><span class="bar"></span><div><small>${esc(coName(l))}</small><h3>${esc(lname(l))}</h3></div>${heart(id)}</div>${pill(s)}<h4>${esc(t('reason'))}</h4><p>${esc(n || t('noReason'))}</p>${unann(id) ? `<p class="note">${esc(S.lang === 'en' ? 'Cause: not announced by JR yet (delay estimated from train positions).' : '原因:JR未発表(列車の位置情報から遅れを判定しています)')}</p>` : ''}${officialHtml(id)}`;
}

function paintStatus() {
  const list = $('#list'); if (list) {
    const ids = visibleIds();
    list.innerHTML = ids.map(rowHtml).join('') || `<li class="empty">${esc(t('allNormal'))}</li>`;
  }
  const dt = $('#detail'); if (dt) { const h = detailHtml(S.sel); if (dt.dataset.sig !== h) { dt.dataset.sig = h; dt.innerHTML = h; mountX(); } dt.classList.toggle('show', !!S.sel); }
}
// ---------- 自動巡回(駅表示) ----------
function boardItems() {
  return delayedIds().filter(id => S.boardGroup === 'all' || LINE_BY_ID[id].grp === S.boardGroup);
}
// お知らせ: 運転見合わせ中の路線 + 気象庁の警報・注意報の見出し
function newsItems() {
  const out = [];
  for (const l of LINES) if (statusOf(l.id) === 'suspended' && (S.boardGroup === 'all' || l.grp === S.boardGroup)) out.push({ tag: '運転見合わせ', text: `${l.ja}は運転を見合わせています。`, cls: 'bad' });
  for (const w of S.warn || []) if (w.text) out.push({ tag: `気象情報 ${w.n}`, text: `${w.text}(${new Date(w.at).getDate()}日${String(new Date(w.at).getHours()).padStart(2, '0')}:${String(new Date(w.at).getMinutes()).padStart(2, '0')}発表)`, cls: 'warn' });
  const ok = new Set(S.newsOk || []);
  for (const n of S.aiNews?.items || []) if (ok.has(n.id)) out.push({ tag: 'AI要約', text: `${n.title}: ${n.summary}`, cls: 'ai', ai: true });
  return out;
}
// 振替輸送: 運行情報の文章に「振替輸送」とある路線(自動) + リモコンで手動指定した路線
const FURI_RE = /振替輸送|振り替え輸送|振替乗車/;
S.furi = (() => { try { return JSON.parse(localStorage.getItem('bfuri') || '[]'); } catch { return []; } })();
function furiItems() {
  const out = [];
  for (const l of LINES) {
    if (S.boardGroup !== 'all' && l.grp !== S.boardGroup) continue;
    const t = noteOf(l.id, 'ja'), auto = FURI_RE.test(t || ''), man = S.furi.includes(l.id);
    if (!auto && !man) continue;
    const sent = (t || '').split(/(?<=。)/).find(x => FURI_RE.test(x));
    out.push({ id: l.id, l, text: auto && sent ? sent.trim() : `${l.ja}では、振替輸送を実施しています。詳しくは各社の案内をご確認ください。`, man });
  }
  return out;
}
const furiTick = () => furiItems().map(f => `＜${esc(f.l.ja)}振替輸送＞ ${esc(f.text)}`);
function furiPage() {
  const it = furiItems().slice(0, 6);
  return `<div class="pnl wxd"><div class="pbody"><small class="psec">振替輸送のお知らせ</small><ul class="newsl">${it.map(f => `<li class="warn"><b>${esc(f.l.ja)}</b><span>${esc(f.text)}</span></li>`).join('')}</ul><small class="src">出典: 各社の運行情報${it.some(f => f.man) ? '、駅係員の設定' : ''}</small></div></div>`;
}
const newsTick = () => newsItems().filter(n => !n.ai).map(n => n.cls === 'bad' ? `＜<em class="tk-bad">${esc(n.tag)}</em>＞ ${esc(n.text)}` : `＜${esc(n.tag)}＞ ${esc(n.text)}`);
// 下の流れる文章(HTML)。＜＞の中の状態の文字だけを色付けする: 運転見合わせは赤の点滅、遅延は橙(点滅なし)
const footText = items => {
  const a = [...items.map(tickerHtml), ...newsTick(), ...furiTick()];
  return a.length ? a.join('      ') : esc(boardText('ja', 'allNormal'));
};
// 広告画像(リモコンで登録したもの)を、余白に小さく出す。ページが切り替わるたびに次の画像へ
const adNow = () => (S.kinds.ad && S.ads.length) ? S.ads[S.boardTick % S.ads.length] : null;
const adStrip = () => { const a = adNow(); return a ? `<div class="adstrip"><img src="${a.d}" alt=""></div>` : ''; };
const wxWrap = html => `<div id="bleft" class="pgrid wxpage${adNow() ? ' hasad' : ''}">${html}${adStrip()}</div>`;
function newsPage() {
  const it = newsItems().slice(0, 6);
  return `<div class="pnl wxd"><div class="pbody"><small class="psec">お知らせ ・ 運転見合わせと気象情報</small><ul class="newsl">${it.map(n => `<li class="${n.cls}"><b>${esc(n.tag)}</b><span>${esc(n.text)}</span></li>`).join('')}</ul>${it.some(n => n.ai) ? `<small class="src">AI要約(誤りを含む場合があります)。出典: ${esc((S.aiNews?.sources || []).slice(0, 4).map(x => x.t).filter(Boolean).join(' / '))}</small>${S.aiNews?.entry ? `<iframe class="gse" sandbox srcdoc="${esc(S.aiNews.entry)}" title="Google検索"></iframe>` : ''}` : ''}<small class="src">出典: 気象庁${it.some(n => n.ai) ? '、Google検索' : ''}</small></div></div>`;
}
function boardPages() {
  const ids = boardItems(), pages = [];
  if (S.kinds.delay) { for (let i = 0; i < ids.length; i += 4) pages.push({ k: 'delay', ids: ids.slice(i, i + 4) }); if (!ids.length) pages.push({ k: 'delay', ids: [] }); }
  if (S.kinds.news && newsItems().length) pages.push({ k: 'news' });
  if (S.kinds.furi && furiItems().length) pages.push({ k: 'furi' });
  if (S.kinds.ad) { S.ads.forEach(a => pages.push({ k: 'ad', d: a.d })); (S.vads || []).filter(LA.active).forEach(v => pages.push({ k: 'vad', v })); }
  const wxInDelay = S.kinds.delay && (ids.length === 0 || ids.length % 4 !== 0);
  if (S.kinds.weather) { if (!wxInDelay || S.cities?.some(c => c.f)) { pages.push({ k: 'wx' }); if (S.cities?.some(c => c.f?.week?.length)) pages.push({ k: 'wxw' }); } }
  if (!pages.length) pages.push({ k: 'delay', ids });
  return pages;
}
function boardView() {
  const gs = ['all', ...Object.keys(GROUPS)].map(g => `<button class="fchip${S.boardGroup === g ? ' on' : ''}" data-bgroup="${g}">${esc(g === 'all' ? t('all') : GROUPS[g][S.lang === 'en' ? 'en' : 'ja'])}</button>`).join('');
  return `${topbar(t('board'))}<div class="boardctl"><div class="chips">${gs}</div><div class="bbtns">
    <button class="icon" data-b="prev" aria-label="prev">${icon('prev')}</button><button class="icon" data-b="play" aria-label="play/pause">${icon(S.boardPlay ? 'pause' : 'play')}</button><button class="icon" data-b="next" aria-label="next">${icon('next')}</button><button class="icon" data-b="full" aria-label="fullscreen">${icon('full')}</button>${`<button class="icon" data-b="sound" aria-label="通知音" title="通知音のオン・オフ">${icon(SND.isOn() ? 'bell' : 'bellx')}</button><button class="icon" data-b="vads" aria-label="動画広告" title="動画広告(この端末のみ)">${icon('film')}</button><button class="icon" data-b="pip" aria-label="ピクチャーインピクチャー" title="小窓で表示">${icon('pip')}</button>`}<button class="icon" data-b="remote" aria-label="remote" title="リモコン・広告">${icon('cast')}</button></div></div>
    <div id="board" class="board"><div id="bleft" class="bleft"></div><div id="bright" class="bright" hidden></div><div id="bfoot" class="bfoot"></div></div>`;
}
const LOW = BOARD_LANGS.filter(l => l !== 'ja');   // 下段の言語(上段は常に日本語)
const unann = id => !!S.data?.lines?.[id]?.u;
// 列車の位置データだけで遅れが分かったとき(会社の発表はまだ無い)は、「遅延」ではなく「一部列車遅延」と表示する
const PARTIAL = { ja: '一部列車遅延', en: 'Some trains delayed', ko: '일부 열차 지연', zh: '部分列车延误', 'zh-tw': '部分列車延誤', easy: 'いちぶの でんしゃが おくれています' };
const stLabel = (lang, st, id) => (st === 'delay' && id && unann(id) && PARTIAL[lang]) || statusLabel(lang, st);
const coWord = (id, lang) => { const l = LINE_BY_ID[id]; return l.co === 'jre' ? 'JR' : companyName(l, lang === 'ja' ? 'ja' : 'en'); };   // 列車位置からの判定のみ(JR未発表)
const causeIn = (id, lang) => {
  if (unann(id)) { const m = { ja: 'JR未発表', en: 'Not announced by JR yet', ko: 'JR 미발표', zh: 'JR尚未发布', 'zh-tw': 'JR尚未發布', mn: 'JR зарлаагүй', az: 'JR elan etməyib', ...Object.fromEntries(Object.entries(EXTRA).map(([k, v]) => [k, v.unann])) }[lang] || ''; return LINE_BY_ID[id].co === 'jre' ? m : m.replace(/JR/g, coWord(id, lang)); }
  const ja = noteOf(id, 'ja');
  if (lang === 'ja') {
    if (!ja) return '';
    const c = causeText(ja, 'ja');
    if (c) return c;
    const first = ja.split(/[。]/)[0].replace(/\s+/g, ' ');
    return first.length > 38 ? first.slice(0, 37) + '…' : first;
  }
  if (lang === 'en' && noteOf(id, 'en')) return noteOf(id, 'en');
  const base = causeText(ja, lang) || '';
  if (base || !ja || !S.aiText || !AI.aiAvailable) return base;
  const src = ja.split(/[。]/)[0].replace(/\s+/g, ' ').slice(0, 120), hit = AI.cached(src, lang);
  if (hit) return hit;
  AI.request(src, lang, langEn(lang)); return '';
};
function tickerHtml(id) {
  const l = LINE_BY_ID[id], s = statusOf(id), c = causeText(noteOf(id, 'ja'), 'ja');
  const tag = (w, cls) => `＜${esc(l.ja)}${cls ? `<em class="${cls}">${esc(w)}</em>` : esc(w)}＞ `;
  if (s === 'suspended') return `${tag('運転見合わせ', 'tk-bad')}${esc(l.ja)}は、${c ? esc(c) + 'の影響で、' : ''}運転を見合わせています。`;
  if (s === 'resumed') return `${tag('運転再開', 'tk-warn')}${esc(l.ja)}は、運転を再開しました。一部列車に遅れが出ています。`;
  if (s === 'other') return `${tag('お知らせ')}${esc(l.ja)}について、お知らせがあります。詳しくは各社の案内をご確認ください。`;
  return `${tag(unann(id) ? '一部列車遅延' : '遅延', 'tk-warn')}${esc(l.ja)}は、${c ? esc(c) + 'の影響で、' : ''}一部列車に遅れが出ています。`;
}
const logo = (co, id) => { const svg = symbolSvg(id); return svg ? `<span class="psym">${svg}</span>` : `<span class="plogo"><b>${esc((companyLabel(co, 'ja') || '?')[0])}</b></span>`; };
const PIC = {
  delay: '<svg viewBox="0 0 48 48"><path d="M24 4 L46 43 H2 Z" fill="#ff7a00" stroke="#ff7a00" stroke-width="3" stroke-linejoin="round"/><path d="M24 16 L35 36 H13 Z" fill="#fff"/></svg>',
  suspended: '<svg viewBox="0 0 48 48"><path d="M8 8 L40 40 M40 8 L8 40" stroke="#e60012" stroke-width="9" stroke-linecap="butt" fill="none"/></svg>',
  normal: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="15" fill="none" stroke="#2e9e5b" stroke-width="7"/></svg>'
};
PIC.resumed = PIC.delay; PIC.other = PIC.delay; PIC.unknown = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="15" fill="none" stroke="#999" stroke-width="7"/></svg>';
// 平常運転の路線を会社ごとに(路線記号+会社名)並べる。区分で絞り込み
const WX_ICON = {
  1: '<circle cx="24" cy="24" r="10" fill="#ff9f1a"/><g stroke="#ff9f1a" stroke-width="3" stroke-linecap="round"><path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M10 38l4-4M34 14l4-4"/></g>',
  2: '<path d="M14 36a9 9 0 1 1 3-17.5A11 11 0 0 1 38 22a7 7 0 0 1 0 14z" fill="#9aa7b4"/>',
  3: '<path d="M14 30a9 9 0 1 1 3-17.5A11 11 0 0 1 38 16a7 7 0 0 1 0 14z" fill="#7d8b99"/><g stroke="#2b7fff" stroke-width="3" stroke-linecap="round"><path d="M16 35l-3 7M26 35l-3 7M36 35l-3 7"/></g>',
  4: '<path d="M14 30a9 9 0 1 1 3-17.5A11 11 0 0 1 38 16a7 7 0 0 1 0 14z" fill="#aab6c2"/><g fill="#5ab0ff"><circle cx="15" cy="38" r="3"/><circle cx="25" cy="42" r="3"/><circle cx="35" cy="38" r="3"/></g>',
};
// 関東の簡略図 + 主要都市の天気(ニュースの天気図のイメージ)
function weatherMap(big) {
  const cs = S.cities; if (!cs || !cs.some(c => c.code)) return '';
  return `<ul class="wlist${big ? ' big' : ''}">${cs.map(c => `<li><svg viewBox="0 0 48 48" class="wi">${WX_ICON[String(c.code)[0]] || WX_ICON[2]}</svg><b>${esc(c.n)}</b><span class="wt">${c.max ? esc(c.max) + '℃' : '–'}</span></li>`).join('')}</ul>`;
}
const tokyoText = () => { const c = S.cities?.find(x => x.n === '東京'); return c?.text ? `東京 ${c.text}${c.max ? `　最高${c.max}℃` : ''}` : ''; };
const WD = ['日', '月', '火', '水', '木', '金', '土'];
const md = d => { const x = new Date(d + 'T00:00:00+09:00'); return `${x.getMonth() + 1}/${x.getDate()}(${WD[x.getDay()]})`; };
const wxIc = code => `<svg viewBox="0 0 48 48" class="wi">${WX_ICON[String(code)[0]] || WX_ICON[2]}</svg>`;
const tp = v => v == null || v === '' ? '–' : `${esc(v)}`;
function wxDetail() {
  const rows = (S.cities || []).filter(c => c.f).map(c => { const [t, n] = c.f.days;
    return `<tr><th>${esc(c.n)}</th><td class="wc">${wxIc(t?.code)}</td><td class="wp">${t?.pop != null ? t.pop + '%' : '–'}</td><td><span class="lo">${tp(t?.min)}</span>/<span class="hi">${tp(t?.max)}</span>℃</td>
      <td class="wc">${wxIc(n?.code)}</td><td class="wp">${n?.pop != null ? n.pop + '%' : '–'}</td><td><span class="lo">${tp(n?.min)}</span>/<span class="hi">${tp(n?.max)}</span>℃</td></tr>`; }).join('');
  return `<div class="pnl wxd"><div class="pbody"><small class="psec">関東の天気 ・ 今日と明日</small><table class="wxtbl"><thead><tr><th></th><th colspan="3">今日</th><th colspan="3">明日</th></tr><tr class="sub"><th></th><th></th><th>降水確率</th><th>最低/最高</th><th></th><th>降水確率</th><th>最低/最高</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
function wxWeek() {
  const cs = (S.cities || []).filter(c => c.f?.week?.length); if (!cs.length) return '';
  // 気温が1つもない日(例: 17時以降の「今日」)は列に出さない
  const dates = [...new Set(cs.flatMap(c => c.f.week.map(w => w.d)))].sort()
    .filter(d => cs.some(c => { const w = c.f.week.find(x => x.d === d); return w && (w.max != null || w.min != null); })).slice(0, 7);
  const head = dates.map(d => `<th>${md(d)}</th>`).join('');
  const rows = cs.map(c => `<tr><th>${esc(c.n)}</th>${dates.map(d => { const w = c.f.week.find(x => x.d === d);
    return w ? `<td>${wxIc(w.code)}<div class="tb"><span class="hi">${tp(w.max)}</span><span class="lo">${tp(w.min)}</span></div></td>` : '<td>–</td>'; }).join('')}</tr>`).join('');
  return `<div class="pnl wxd"><div class="pbody"><small class="psec">関東の週間天気(上: 最高気温 / 下: 最低気温 ℃)</small><table class="wxtbl wkt"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table><small class="src">出典: 気象庁</small></div></div>`;
}
// ---------- 走行位置(直線の路線図に、いまどこを走っているかを出す) ----------
// 位置データは data ブランチの trains.json(1分ごとに更新。取得できる会社だけ)。駅の並びは network.json。
const posLines = () => Object.keys(S.pos?.lines || {}).filter(id => LINE_BY_ID[id] && S.net?.lines?.[id]?.length);
async function loadPos() {
  try {
    const r = await fetch(`${DATA_BASE}trains.json?t=${Math.floor(Date.now() / 60000)}`);
    if (r.ok) { S.pos = await r.json(); if (S.view === 'trains') paintTrains(); }
  } catch (e) { console.warn('trains.json load failed', e); }
}
function trainDiagram(id, orient) {
  const l = LINE_BY_ID[id], L = S.net.lines[id], loop = (S.net.net.loops || []).includes(id), n = L.length;
  const H = orient === 'h' ? 72 : 46, tr = [];
  for (const [f, t, dir, d, no] of (S.pos.lines[id] || [])) {
    const i = L.indexOf(f); if (i < 0) continue;
    const j = t ? L.indexOf(t) : -1;
    const at = j < 0 ? i : (loop && Math.abs(i - j) > n / 2 ? n - 0.5 : (i + j) / 2);
    tr.push({ at, dir, d, no, between: j >= 0 });
  }
  // 同じ場所・同じ側の列車は、横にずらして重ならないようにする
  const slot = {}; tr.sort((a, b) => a.at - b.at).forEach(x => { const k = `${x.dir}:${Math.round(x.at * 2)}`; x.k = slot[k] = (slot[k] || 0) + 1; x.k--; });
  const mark = x => {
    const pos = `${x.at * H + H / 2}px`, off = `${6 + x.k * 34}px`;
    const bad = x.d >= 5 ? 'bad' : x.d >= 1 ? 'warn' : '';
    const st = orient === 'h' ? `left:${pos};${x.dir > 0 ? 'top' : 'bottom'}:${off}` : `top:${pos};${x.dir > 0 ? 'left' : 'right'}:${off}`;
    return `<span class="trm${x.between ? ' mv' : ''}" style="${st}" title="${esc(l.ja)} ${esc(x.no)}">${icon('train')}${x.d >= 1 ? `<b class="trd ${bad}">+${x.d}分</b>` : ''}</span>`;
  };
  const side = d => loop ? (d > 0 ? '内回り' : '外回り') : `${d > 0 ? L[n - 1] : L[0]}方面`;
  const names = L.map((nm, i) => `<span class="trn" style="${orient === 'h' ? `left:${i * H}px;width:${H}px` : `top:${i * H}px;height:${H}px`}"><i></i><em>${esc(nm)}</em></span>`).join('');
  const head = `<div class="trhead"><span>${orient === 'h' ? '上' : '左'}: ${esc(side(-1))}</span><span>${orient === 'h' ? '下' : '右'}: ${esc(side(1))}</span></div>`;
  return `${head}<div class="trwrap ${orient === 'h' ? 'trh' : 'trv'}" style="--c:${l.color};${orient === 'h' ? `width:${n * H}px` : `height:${n * H}px`}"><div class="trs"></div>${names}<div class="trl a">${tr.filter(x => x.dir < 0).map(mark).join('')}</div><div class="trl b">${tr.filter(x => x.dir > 0).map(mark).join('')}</div></div>`;
}
function trainsBody() {
  if (!S.pos) return '<p class="note">走行位置を読み込み中…</p>';
  if (!S.net) return `<p class="note">${S.netLoading ? '路線のデータを読み込み中…' : '路線のデータがまだありません(取得後に使えます)。'}</p>`;
  const ids = posLines();
  if (!ids.length) return '<p class="note">いま表示できる走行位置がありません(データの取得後に出ます)。</p>';
  if (!ids.includes(S.pLine)) S.pLine = ids.includes('jr-yamanote') ? 'jr-yamanote' : ids[0];
  const cnt = id => (S.pos.lines[id] || []).length, at = new Date(S.pos.at);
  const groups = {}; ids.forEach(id => (groups[coName(LINE_BY_ID[id])] ||= []).push(id));
  const sel = `<select id="trSel" aria-label="路線">${Object.entries(groups).map(([c, a]) => `<optgroup label="${esc(c)}">${a.map(id => `<option value="${id}"${id === S.pLine ? ' selected' : ''}>${esc(LINE_BY_ID[id].ja)}(${cnt(id)}本)</option>`).join('')}</optgroup>`).join('')}</select>`;
  const orient = store.get('torient', 'v');
  return `<div class="trbar">${sel}<div class="seg" role="group" aria-label="向き"><button data-torient="v" class="${orient === 'v' ? 'on' : ''}">縦</button><button data-torient="h" class="${orient === 'h' ? 'on' : ''}">横</button></div></div>
    <p class="note">${cnt(S.pLine)}本が走行中。${isNaN(at) ? '' : `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')} 時点`}(1分ごとに更新。最大5分ほど遅れて反映されます)</p>
    <div class="trscroll${orient === 'h' ? ' h' : ''}">${trainDiagram(S.pLine, orient)}</div>
    <p class="note">丸い印が列車です。「+5分」は遅れ。位置データを公開している会社(JR東日本・都営・横浜市営・京王・東武・京急)の路線だけ出ます。京急は遅れの分数は出ません。直通運転や支線は、この路線の駅だけを表示します。</p>`;
}
function trainsView() { loadNet(); if (!S.pos) loadPos(); return `${topbar('走行位置')}<div class="trview"><div id="trbody">${trainsBody()}</div></div>`; }
function paintTrains() { const b = $('#trbody'); if (b) { const sc = b.querySelector('.trscroll'), top = sc?.scrollTop, left = sc?.scrollLeft; b.innerHTML = trainsBody(); const n = b.querySelector('.trscroll'); if (n && sc) { n.scrollTop = top; n.scrollLeft = left; } } }
function weatherView() {
  const warn = (S.warn || []).filter(w => w.text);
  const has = S.cities?.some(c => c.f);
  return `${topbar('天気')}<div class="wxview">
    ${warn.length ? `<section class="card wxw"><h3>気象警報・注意報</h3><ul>${warn.map(w => `<li><b>${esc(w.n)}</b> ${esc(w.text)}</li>`).join('')}</ul></section>` : ''}
    ${has ? `<section class="card"><h3>今日と明日</h3>${wxDetail().replace(/^<div class="pnl wxd"><div class="pbody"><small class="psec">[^<]*<\/small>/, '').replace(/<\/div><\/div>$/, '')}</section>
    <section class="card"><h3>週間天気</h3>${wxWeek().replace(/^<div class="pnl wxd"><div class="pbody"><small class="psec">[^<]*<\/small>/, '').replace(/<small class="src">.*$/, '')}</section>` : '<p class="note">天気を読み込み中です…</p>'}
    <p class="note">出典: 気象庁。今日の気温は、夕方以降は発表されません。</p></div>`;
}
function weatherPanel() {
  const m = weatherMap(false); if (!m) return '';
  return `<div class="pnl wx"><div class="pbody"><small class="psec">関東の天気</small>${m}<div class="wxt">${esc(tokyoText())}</div></div></div>`;
}
function weatherHtml() {
  const m = weatherMap(true); if (!m) return '';
  return `<div class="wxside"><small class="psec">関東の天気</small>${m}<div class="wxt">${esc(tokyoText())}</div></div>`;
}
function normalCompanies() {
  const by = {};
  for (const l of LINES) {
    if ((S.boardGroup !== 'all' && l.grp !== S.boardGroup) || statusOf(l.id) !== 'normal') continue;
    (by[l.co] ||= []).push(l);
  }
  const rows = Object.entries(by).map(([co, ls]) => {
    const syms = [...new Set(ls.map(l => symbolSvg(l.id)).filter(Boolean))].slice(0, 3).map(v => `<span class="psym">${v}</span>`).join('') || logo(co, ls[0].id);
    return `<li>${syms}<b>${esc(companyLabel(co, 'ja'))}</b><small>${ls.length}路線</small></li>`;
  }).join('');
  return rows ? `<ul class="pnorm">${rows}</ul>` : '';
}
const CNT = {
  ja: (n, m) => `遅れている列車: ${n}本(最大約${m}分)`, en: (n, m) => `Delayed trains: ${n} (up to ~${m} min)`,
  ko: (n, m) => `지연 열차: ${n}편(최대 약 ${m}분)`, zh: (n, m) => `延误列车: ${n}列(最长约${m}分钟)`,
  mn: (n, m) => `Хоцорсон галт тэрэг: ${n} (дээд тал нь ~${m} мин)`, az: (n, m) => `Gecikən qatarlar: ${n} (maks. ~${m} dəq)`,
  'zh-tw': (n, m) => `延誤列車: ${n}班(最長約${m}分鐘)`, ...Object.fromEntries(Object.entries(EXTRA).map(([k, v]) => [k, v.cnt])),
};
const trainCount = (id, lang) => { const d = S.data?.lines?.[id]; if (LINE_BY_ID[id]?.co !== 'jre' || !d?.n) return ''; return `<div class="pcnt">${esc((CNT[lang] || EXTRA[lang]?.cnt || CNT.ja)(d.n, d.mx || 0))}</div>`; };
function paintPanels() {
  const items = boardItems(), el = $('#board'), foot = $('#bfoot');
  el.className = 'board panels' + ((document.fullscreenElement || S.pseudoFs) ? ' fs' : '') + (S.pseudoFs ? ' pseudo' : '');
  const PL = plow(), lang = PL[S.boardLang % PL.length]; el.dataset.lang = lang;
  const $l = $('#bleft'), $r = $('#bright'); $l.innerHTML = ''; $r.innerHTML = '';
  const per = 4, pages = boardPages(), pg = S.boardIdx % pages.length, P = pages[pg], cur = P.ids || [];
  S.pageInfo = `${pg + 1}/${pages.length}`;
  S.vadHold = false;
  const tickAll = () => setFoot(foot, footText(items));
  if (P.k === 'vad') { vadPage(P.v); tickAll(); return; }
  if (P.k === 'ad') { $('#bleft').outerHTML = `<div id="bleft" class="pgrid adpage"><img class="adimg" src="${P.d}" alt=""></div>`; tickAll(); return; }
  if (P.k === 'furi') { $('#bleft').outerHTML = wxWrap(furiPage()); tickAll(); return; }
  if (P.k === 'news') { $('#bleft').outerHTML = wxWrap(newsPage()); tickAll(); return; }
  if (P.k === 'wx') { $('#bleft').outerHTML = wxWrap(wxDetail()); tickAll(); return; }
  if (P.k === 'wxw') { $('#bleft').outerHTML = wxWrap(wxWeek()); tickAll(); return; }
  if (!cur.length) {
    $l.outerHTML = `<div id="bleft" class="pgrid"><div class="pnl ok"><div class="pbody pok"><div class="pok-l"><b class="pst">○ ${esc(boardText('ja', 'allNormal'))}</b><p lang="${HTML_LANG[lang]}">${esc(boardText(lang, 'allNormal'))}</p>${normalCompanies()}</div>${S.kinds.weather ? weatherHtml() : ''}</div></div></div>`;
    setFoot(foot, footText(items)); return;
  }
  const cards = cur.map(id => {
    const l = LINE_BY_ID[id], st = statusOf(id), cj = causeIn(id, 'ja'), cl = causeIn(id, lang);
    return `<div class="pnl s-${st}${trainCount(id, 'ja') ? ' hascnt' : ''}" style="--c:${l.color}"><span class="pband"></span><div class="pbody">
      <div class="phead">${logo(l.co, id)}<strong class="pn">${esc(l.ja)}</strong></div><small class="psec">${esc(sectionOf(id))}</small>
      <div class="prow"><i class="pic">${PIC[st] || PIC.unknown}</i><b class="pst">${esc(stLabel('ja', st, id))}</b><span class="pc"><small>${esc(boardText('ja', 'cause'))}:</small> ${esc(cj || boardText('ja', 'noCause'))}</span>${trainCount(id, 'ja')}</div>
      <div class="plow" lang="${HTML_LANG[lang]}"><strong>${esc(lineName(l, lang))}</strong>${sectionIn(id, lang) ? `<small class="psec">${esc(sectionIn(id, lang))}</small>` : ''}
        <div class="prow2"><span><small>${esc(boardText(lang, 'status'))}:</small> <b>${esc(stLabel(lang, st, id))}</b></span><span><small>${esc(boardText(lang, 'cause'))}:</small> ${esc(cl || boardText(lang, 'noCause'))}</span></div>${trainCount(id, lang)}</div></div></div>`;
  }).join('');
  const g = $('#bleft'); g.outerHTML = `<div id="bleft" class="pgrid">${cards}${cur.length < per && S.kinds.weather ? weatherPanel() : ''}${cur.length + (S.kinds.weather && cur.length < per ? 1 : 0) < per && adNow() ? `<div class="pnl adp"><img src="${adNow().d}" alt=""></div>` : ''}</div>`;
  setFoot(foot, footText(items));
}
// ---------- 動画広告(この端末のみ) ----------
const vurl = {};
async function loadVads() { S.vads = await LA.list(); }
function vadPage(v) {
  S.vadHold = true;
  const url = vurl[v.id] || (vurl[v.id] = URL.createObjectURL(v.blob));
  $('#bleft').outerHTML = `<div id="bleft" class="pgrid adpage"><video class="adimg" playsinline autoplay src="${url}"></video></div>`;
  const el = $('#bleft video'); let done = false;
  const next = () => { if (done) return; done = true; if (S.vadHold) { S.vadHold = false; boardStep(1); startBoardTimer(); } };
  el.muted = !(SND.isOn() && SND.ready());
  el.addEventListener('ended', next); el.addEventListener('error', next);
  el.play().catch(() => { el.muted = true; el.play().catch(next); });
  setTimeout(next, (v.dur + 4) * 1000);
}
function paintBoard() { if ($('#board')) { paintPanels(); hostPush(); pipPrep(); } }
// 下の流れる文章: 文字数や遅延の数に関わらず一定の速さ(px/秒)で流す
const TICK_SPEED = 140;
function fixTickSpeed() {
  const sp = $('#bfoot .tick span'); if (!sp) return;
  const w = sp.offsetWidth;   // 移動距離(先頭の余白100%を含む幅)
  sp.style.animationDuration = Math.max(6, w / TICK_SPEED) + 's';
}
// 下の流れる文章は、ページ(4路線ごと)・言語・広告・天気が切り替わっても消さず、全路線ぶんを通して流す。
// 内容が変わったときは、いま流れている1周が終わってから差し替える(途中で最初に戻さない)
let footPending = null;
function setFoot(foot, text) {
  const old = foot.querySelector('.bprog'); if (old) { const n = old.cloneNode(); old.replaceWith(n); }
  const sp = foot.querySelector('.tick span');
  if (sp && foot.dataset.t) {
    if (foot.dataset.t === text) { footPending = null; return; }
    footPending = text;
    if (!sp.dataset.bound) {
      sp.dataset.bound = '1';
      sp.addEventListener('animationiteration', () => {
        if (footPending == null) return;
        sp.innerHTML = footPending; foot.dataset.t = footPending; footPending = null; fixTickSpeed();
      });
    }
    return;
  }
  foot.dataset.t = text; foot.innerHTML = boardFoot(text);
}
function boardFoot(text) {
  setTimeout(fixTickSpeed, 0);
  return `<span class="tick"><span>${text}</span></span><span class="bprog${S.boardPlay ? ' run' : ''}"></span>`;
}
// ---------- ピクチャーインピクチャー(小窓) ----------
// 画面を動画に描き直して、ブラウザの小窓(PiP)で出す。Safari(iPad)でも使える。見るだけで、タップ操作はできない
let pipRaf = 0, pipVideo = null;
function drawPip(cv) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, now = Date.now();
  g.fillStyle = '#e8eaf6'; g.fillRect(0, 0, W, H);
  const ids = boardItems(), pageN = Math.max(1, Math.ceil(ids.length / 4)), pg = Math.floor(now / 8000) % pageN, cur = ids.slice(pg * 4, pg * 4 + 4);
  const F = 'system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif';
  const COL = { suspended: '#e60012', resumed: '#ff7a00', other: '#ff7a00' };
  if (!cur.length) {
    g.fillStyle = '#1a7f45'; g.font = `700 64px ${F}`; g.textBaseline = 'middle'; g.fillText('○ ' + boardText('ja', 'allNormal'), 40, (H - 90) / 2);
  }
  cur.forEach((id, i) => {
    const l = LINE_BY_ID[id], st = statusOf(id), x = (i % 2) * (W / 2), y = Math.floor(i / 2) * ((H - 90) / 2), w = W / 2 - 4, h = (H - 90) / 2 - 4;
    g.fillStyle = '#fff'; g.fillRect(x + 2, y + 2, w, h);
    g.fillStyle = l.color || '#888'; g.fillRect(x + 2, y + 2, 14, h);
    g.textBaseline = 'top'; g.fillStyle = '#111'; g.font = `700 44px ${F}`; g.fillText(l.ja, x + 34, y + 16, w - 50);
    g.fillStyle = COL[st] || '#ff7a00'; g.font = `700 38px ${F}`; g.fillText(stLabel('ja', st, id), x + 34, y + 76, w - 50);
    g.fillStyle = '#333'; g.font = `400 26px ${F}`; g.fillText(causeIn(id, 'ja') ? '原因: ' + causeIn(id, 'ja') : '', x + 34, y + 130, w - 50);
  });
  // 下の流れる文字
  g.fillStyle = '#0a0a0a'; g.fillRect(0, H - 90, W, 90);
  const tx = ($('#bfoot .tick > span') || { textContent: boardText('ja', 'allNormal') }).textContent.trim();
  g.font = `500 48px ${F}`; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  const tw = g.measureText(tx).width + W, off = (now / 1000 * 140) % tw;
  g.fillText(tx, W - off, H - 45);
  if (tw - off < W * 0 + 0) g.fillText(tx, W - off + tw, H - 45);
}
// ボタンを押した瞬間にPiPを要求しないと、ブラウザに拒否される(ユーザー操作の直後でないと不可)。
// そのため動画は先に用意しておき、押されたら待たずに要求する
let pipCv = null, pipT = 0, pipActive = false;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function pipPrep() {
  if (pipVideo || !$('#board') || isIOS()) return;   // iOSでは使えないので、動画を用意しない(全画面などの邪魔をしない)
  const cv = pipCv = document.createElement('canvas'); cv.width = 1280; cv.height = 720;
  if (!cv.captureStream) return;
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.autoplay = true; v.setAttribute('playsinline', ''); v.style.cssText = 'position:fixed;right:0;bottom:0;width:320px;height:180px;opacity:.01;pointer-events:none;z-index:-1';
  document.body.appendChild(v); pipVideo = v; drawPip(cv);
  const ms = cv.captureStream(15);
  // Safari(iPad)は、音声トラックのない動画の小窓を断ることがあるため、無音の音声トラックを付ける
  try { const ac = new (window.AudioContext || window.webkitAudioContext)(), d = ac.createMediaStreamDestination(), g = ac.createGain(); g.gain.value = 0; ac.createOscillator().connect(g); g.connect(d); ms.addTrack(d.stream.getAudioTracks()[0]); window.__pipAc = ac; } catch {}
  v.srcObject = ms; v.play().catch(() => {});
  const loop = () => { if (!$('#board') && !pipActive) { clearTimeout(pipT); v.remove(); pipVideo = null; return; } drawPip(cv); pipT = setTimeout(loop, pipActive ? 66 : 1000); }; loop();
  const end = () => { pipActive = false; }; v.addEventListener('leavepictureinpicture', end); v.addEventListener('webkitpresentationmodechanged', () => { pipActive = v.webkitPresentationMode === 'picture-in-picture'; });
  v.addEventListener('enterpictureinpicture', () => { pipActive = true; });
}
function startPip() {
  if (document.pictureInPictureElement) { document.exitPictureInPicture().catch(() => {}); return; }
  const v = pipVideo; if (!v) { pipPrep(); alert(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iPhone・iPadでは、この小窓表示は使えません。iPadの「Split View / Slide Over」をお使いください。' : '準備中です。もう一度押してください。'); return; }
  if (v.readyState < 1) { alert('準備中です。数秒後にもう一度押してください。'); return; }
  try {
    window.__pipAc?.resume?.();
    if (v.webkitSupportsPresentationMode?.('picture-in-picture') && v.webkitSetPresentationMode) { v.webkitSetPresentationMode(v.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture'); pipActive = true; }
    else if (v.requestPictureInPicture) v.requestPictureInPicture().then(() => { pipActive = true; }).catch(e => { alert('iPhone・iPadでは、この小窓表示(ピクチャーインピクチャー)は使えません。iOSの制限で、動画以外の画面は小窓にできないためです。\n代わりに、iPadの「Split View / Slide Over」(画面を分けて別のアプリと並べる機能)をお使いください。\nPCのChrome・Edgeでは使える場合があります。\n(' + (e.message || e) + ')'); });
    else alert('このブラウザは小窓表示に対応していません。');
  } catch (e) { alert('小窓を開けませんでした: ' + (e.message || e)); }
}
let stepT = 0;
function boardStep(d = 1) {
  const n = boardPages().length || 1;
  S.boardIdx = (S.boardIdx + d + n) % n; S.boardLang = (S.boardLang + 1) % plow().length; S.boardTick++;
  const cur = $('#bleft');
  if (!cur || matchMedia('(prefers-reduced-motion: reduce)').matches) return paintBoard();
  // ページの切り替えはすべてフェード(消えてから次が出る)
  clearTimeout(stepT); cur.classList.add('pgout');
  stepT = setTimeout(() => { paintBoard(); $('#bleft')?.classList.add('pgin'); }, 350);
}
function startBoardTimer() {
  clearInterval(boardTimer);
  if (S.view === 'board' && S.boardPlay) boardTimer = setInterval(() => { if (!S.vadHold) boardStep(1); }, BOARD_MS);
}

// ---------- リモコン(Firestore) ----------
// リモコンの操作では画面を作り直さない(mount すると全画面が解除されるため)。ボタンの見た目だけ更新する
function syncBoardCtl() {
  document.querySelectorAll('[data-bgroup]').forEach(b => b.classList.toggle('on', b.dataset.bgroup === S.boardGroup));
  const pb = document.querySelector('[data-b=play]'); if (pb) pb.innerHTML = icon(S.boardPlay ? 'pause' : 'play');
  document.querySelector('.bprog')?.classList.toggle('run', !!S.boardPlay);
  startBoardTimer();
}
let hostCode = '', hostOn = false, lastCmd = null, firstSnap = true, hostT = 0;
const bcode = () => { let c = ''; try { c = localStorage.getItem('bcode') || ''; } catch {} if (!RM.validCode(c)) { c = RM.newCode(); try { localStorage.setItem('bcode', c); } catch {} } return c; };
function hostState() {
  return { page: S.pageInfo || '', playing: !!S.boardPlay, kinds: S.kinds, group: S.boardGroup, lang: S.boardLang % plow().length,
    langs: plow().map(l => LANG_LABEL[l] || l), furi: S.furi, snd: { on: SND.isOn(), ready: SND.ready() }, lines: LINES.map(l => ({ id: l.id, n: l.ja })), groups: [{ id: 'all', n: 'すべて' }, ...Object.keys(GROUPS).map(k => ({ id: k, n: GROUPS[k].ja }))] };
}
function hostPush() { if (hostOn) RM.pushState(hostCode, hostState()).catch(() => {}); }
async function startHost() {
  if (hostOn || !RM.configured) return;
  hostCode = bcode(); hostOn = true;
  try {
    await RM.watchBoard(hostCode, async d => {
      const ok0 = JSON.stringify(S.newsOk || []); S.newsOk = d?.newsOk || []; if (ok0 !== JSON.stringify(S.newsOk) && S.view === 'board') paintBoard();
      if (firstSnap) { firstSnap = false; lastCmd = d?.cmd?.id || null; return; }
      const c = d?.cmd; if (!c || c.id === lastCmd) return; lastCmd = c.id;
      if (c.type === 'next') { boardStep(1); startBoardTimer(); }
      else if (c.type === 'prev') { boardStep(-1); startBoardTimer(); }
      else if (c.type === 'toggle') { S.boardPlay = !S.boardPlay; syncBoardCtl(); }
      else if (c.type === 'refresh') { await loadData(); paintBoard(); }
      else if (c.type === 'group') { S.boardGroup = c.val; S.boardIdx = 0; syncBoardCtl(); paintBoard(); }
      else if (c.type === 'lang') { S.boardLang = +c.val || 0; paintBoard(); }
      else if (c.type === 'news') { const set = new Set(S.newsOk || []); c.val.on ? set.add(c.val.id) : set.delete(c.val.id); S.newsOk = [...set]; RM.setNewsOk(hostCode, S.newsOk).catch(() => {}); paintBoard(); }
      else if (c.type === 'test') { if (c.val === 'quake') { SND.play('quake'); } else SND.play(c.val); }
      else if (c.type === 'furi') { const set = new Set(S.furi); c.val.on ? set.add(c.val.id) : set.delete(c.val.id); S.furi = [...set]; try { localStorage.setItem('bfuri', JSON.stringify(S.furi)); } catch {} S.boardIdx = 0; paintBoard(); }
      else if (c.type === 'kind') { S.kinds[c.val.k] = !!c.val.on; try { localStorage.setItem('bkinds', JSON.stringify(S.kinds)); } catch {} S.boardIdx = 0; paintBoard(); }
      hostPush();
    });
    await RM.watchAds(hostCode, list => { if (list) { S.ads = list; if (S.view === 'board') paintBoard(); } });
    hostPush(); clearInterval(hostT); hostT = setInterval(hostPush, 30000);
  } catch (e) { console.warn('remote host failed', e); hostOn = false; }
}
async function openVideoAds() {
  await loadVads();
  const m = document.createElement('div'); m.className = 'rmodal';
  m.innerHTML = `<div class="rbox"><button class="ib rx" aria-label="閉じる">✕</button><h3>動画広告</h3>
    <p class="note"><b>この端末のブラウザにだけ保存されます。</b>他の端末やリモコンとは同期されません。ブラウザのデータを消すと無くなります。表示するのは、駅表示を開いたこの端末です。</p>
    <p class="note">${LA.MAX_SEC}秒まで・${LA.MAX_MB}MBまで・mp4(H.264)がおすすめ。音ありで再生します(画面を一度タップしたあと)。</p>
    <div class="vrow"><label>表示の期間(空欄なら常に表示)<br><input type="date" class="vfrom"> 〜 <input type="date" class="vto"></label></div>
    <div class="radlist vlist"></div><input type="file" accept="video/*" hidden class="vfile"><button class="btn tonal" data-vadd>動画を追加</button><p class="err verr"></p></div>`;
  document.body.appendChild(m);
  const paint = () => { m.querySelector('.vlist').innerHTML = (S.vads || []).map(v => `<div class="vitem"><b>${esc(v.name)}</b><small>${Math.round(v.dur)}秒 ・ ${(v.size / 1048576).toFixed(1)}MB ・ ${v.from || v.to ? `${esc(v.from || '')}〜${esc(v.to || '')}` : '期間なし'}${LA.active(v) ? '' : ' (いまは期間外)'}</small><span class="vbadge">この端末のみ</span><button data-vdel="${esc(v.id)}">削除</button></div>`).join('') || '<small>まだありません</small>'; };
  paint();
  m.addEventListener('click', async e => {
    if (e.target === m || e.target.closest('.rx')) return m.remove();
    if (e.target.closest('[data-vadd]')) return m.querySelector('.vfile').click();
    const d = e.target.closest('[data-vdel]'); if (d && confirm('この動画を削除しますか?')) { await LA.remove(d.dataset.vdel); URL.revokeObjectURL(vurl[d.dataset.vdel]); delete vurl[d.dataset.vdel]; await loadVads(); paint(); }
  });
  m.querySelector('.vfile').addEventListener('change', async e => {
    const er = m.querySelector('.verr'); er.textContent = '';
    for (const f of e.target.files) { try { er.textContent = '追加中…'; await LA.add(f, m.querySelector('.vfrom').value, m.querySelector('.vto').value); er.textContent = ''; await loadVads(); paint(); } catch (x) { er.textContent = x.message || String(x); } }
    e.target.value = '';
  });
}
async function openRemote() {
  if (!RM.configured) return alert('Firebaseが未設定です。');
  startHost();
  const code = hostCode || bcode(), url = new URL(`remote.html?c=${code}`, location.href).href;
  const m = document.createElement('div'); m.className = 'rmodal';
  m.innerHTML = `<div class="rbox"><button class="ib rx" aria-label="閉じる">✕</button><h3>リモコン</h3>
    <p>別の端末で下のQRを読み取るか、リモコンのページでコードを入力します。</p>
    <div class="rcode">${code}</div><div class="rqr"></div><p><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a></p>
    <button class="btn tonal" data-rnew>新しいコードにする</button>
    <h3>広告画像</h3><p class="note">全画面の表示に、遅延・天気と一緒に切り替えて出ます。画像は自動で縮小します。</p>
    <div class="radlist"></div><input type="file" accept="image/*" multiple hidden class="rfile"><button class="btn tonal" data-radd>画像を追加</button><p class="err rerr"></p></div>`;
  document.body.appendChild(m);
  RM.qrSvg(url).then(v => { m.querySelector('.rqr').innerHTML = v; }).catch(() => { m.querySelector('.rqr').textContent = '(QRを作れませんでした。URLかコードを使ってください)'; });
  const paintAds = () => { m.querySelector('.radlist').innerHTML = S.ads.map(a => `<span class="rad"><img src="${a.d}" alt=""><button data-rdel="${esc(a.id)}">削除</button></span>`).join('') || '<small>まだありません</small>'; };
  paintAds();
  let un = null; const close = () => { un && un(); m.remove(); };
  RM.watchAds(hostCode, list => { if (list) { S.ads = list; paintAds(); } }).then(u => { un = u; }).catch(() => { m.querySelector('.rerr').textContent = 'Firebaseに接続できません。'; });
  m.addEventListener('click', async e => {
    if (e.target === m || e.target.closest('.rx')) return close();
    if (e.target.closest('[data-rnew]')) { if (confirm('今のコードは使えなくなります。よろしいですか?')) { try { localStorage.setItem('bcode', RM.newCode()); } catch {} close(); alert('ページを再読み込みしてから、もう一度開いてください。'); location.reload(); } return; }
    if (e.target.closest('[data-radd]')) return m.querySelector('.rfile').click();
    const d = e.target.closest('[data-rdel]'); if (d) RM.delAd(hostCode, d.dataset.rdel);
  });
  m.querySelector('.rfile').addEventListener('change', async e => {
    m.querySelector('.rerr').textContent = '';
    for (const f of e.target.files) { try { await RM.addAd(hostCode, await RM.fileToAd(f)); } catch (x) { m.querySelector('.rerr').textContent = x.message; } }
    e.target.value = '';
  });
}

// ---------- 設定 ----------

// ---------- ルート検索 ----------
const NET_URL = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/network.json';
async function loadNet() {
  loadFare(); loadExtra();
  if (S.net || S.netLoading || S.netTried) return; S.netLoading = true; S.netTried = true;
  try {
    let r = await fetch(`${NET_URL}?t=${Math.floor(Date.now() / 3600000)}`).catch(() => null);
    if (!r || !r.ok) r = await fetch('data/network.json').catch(() => null);
    if (r && r.ok) S.net = indexNet(await r.json());
  } catch (e) { console.warn('network.json load failed', e); }
  S.netLoading = false; if (S.view === 'route') mount(); if (S.view === 'trains') paintTrains();
}

// 駅候補(ジョルダン風ドロップダウン)。読み仮名データは無いので、
// network.json の駅ID(sid: 例 TokyoMetro.Hibiya.Hatchobori)から取れるローマ字を読みの代わりに使う。
// ひらがな入力はローマ字に変換して前方一致させる(例: さ -> sa -> 桜木町/三軒茶屋/坂戸)。
const KANA_ROMA = {あ:'a',い:'i',う:'u',え:'e',お:'o',か:'ka',き:'ki',く:'ku',け:'ke',こ:'ko',が:'ga',ぎ:'gi',ぐ:'gu',げ:'ge',ご:'go',さ:'sa',し:'shi',す:'su',せ:'se',そ:'so',ざ:'za',じ:'ji',ず:'zu',ぜ:'ze',ぞ:'zo',た:'ta',ち:'chi',つ:'tsu',て:'te',と:'to',だ:'da',ぢ:'ji',づ:'zu',で:'de',ど:'do',な:'na',に:'ni',ぬ:'nu',ね:'ne',の:'no',は:'ha',ひ:'hi',ふ:'fu',へ:'he',ほ:'ho',ば:'ba',び:'bi',ぶ:'bu',べ:'be',ぼ:'bo',ぱ:'pa',ぴ:'pi',ぷ:'pu',ぺ:'pe',ぽ:'po',ま:'ma',み:'mi',む:'mu',め:'me',も:'mo',や:'ya',ゆ:'yu',よ:'yo',ら:'ra',り:'ri',る:'ru',れ:'re',ろ:'ro',わ:'wa',を:'wo',ん:'n',ぁ:'a',ぃ:'i',ぅ:'u',ぇ:'e',ぉ:'o',ゃ:'ya',ゅ:'yu',ょ:'yo',ゎ:'wa',ゔ:'vu'};
const KANA_ROMA2 = {きゃ:'kya',きゅ:'kyu',きょ:'kyo',ぎゃ:'gya',ぎゅ:'gyu',ぎょ:'gyo',しゃ:'sha',しゅ:'shu',しょ:'sho',じゃ:'ja',じゅ:'ju',じょ:'jo',ちゃ:'cha',ちゅ:'chu',ちょ:'cho',にゃ:'nya',にゅ:'nyu',にょ:'nyo',ひゃ:'hya',ひゅ:'hyu',ひょ:'hyo',びゃ:'bya',びゅ:'byu',びょ:'byo',ぴゃ:'pya',ぴゅ:'pyu',ぴょ:'pyo',みゃ:'mya',みゅ:'myu',みょ:'myo',りゃ:'rya',りゅ:'ryu',りょ:'ryo',しぇ:'she',ちぇ:'che',じぇ:'je',ふぁ:'fa',ふぃ:'fi',ふぇ:'fe',ふぉ:'fo',うぃ:'wi',うぇ:'we',てぃ:'ti',でぃ:'di',とぅ:'tu',どぅ:'du'};
const toHira = s => String(s || '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const normRoma = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '').replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u').replace(/ei/g, 'e').replace(/ee/g, 'e');
function kanaToRoma(s) {
  s = toHira(s); let out = '';
  for (let i = 0; i < s.length; i++) {
    const two = s.slice(i, i + 2);
    if (KANA_ROMA2[two]) { out += KANA_ROMA2[two]; i++; continue; }
    if (s[i] === 'っ') { const nx = KANA_ROMA2[s.slice(i + 1, i + 3)] || KANA_ROMA[s[i + 1]] || ''; out += nx ? nx[0] : ''; continue; }
    if (s[i] === 'ー') { out += out.slice(-1); continue; }
    out += KANA_ROMA[s[i]] || (/[a-z]/i.test(s[i]) ? s[i].toLowerCase() : '');
  }
  return normRoma(out);
}
function stationEntries() {
  if (!S.net) return [];
  if (S.net._entries) return S.net._entries;
  const roma = new Map();
  for (const [sid, nm] of Object.entries(S.net.net.sid || {})) {
    const k = stNorm(nm), r = normRoma(sid.split('.').at(-1));
    if (k && r) { if (!roma.has(k)) roma.set(k, new Set()); roma.get(k).add(r); }
  }
  const entries = [...S.net.st.entries()].map(([name, occ]) => {
    const lineIds = [...new Set(occ.map(o => o.line))];
    const raws = [...new Set(occ.map(o => o.raw))].filter(r => r !== name);
    return { name, raws, lines: lineIds.map(id => LINE_BY_ID[id]?.ja || id), roma: [...(roma.get(name) || [])], kana: toHira(name) };
  }).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  S.net._entries = entries;
  return entries;
}
function stationSuggest(q, limit = 12) {
  q = String(q || '').trim().replace(/駅$/, '');
  if (!q) return [];
  const qh = toHira(q).replace(/[\s・]/g, ''), qr = kanaToRoma(q);
  const scored = [];
  for (const e of stationEntries()) {
    const nameH = e.kana.replace(/[\s・]/g, '');
    let score = -1;
    if (e.name.startsWith(q) || nameH.startsWith(qh)) score = 0;
    else if (e.raws.some(r => r.startsWith(q))) score = 1;
    else if (e.name.includes(q) || nameH.includes(qh)) score = 2;
    else if (qr && e.roma.some(r => r.startsWith(qr))) score = 3;
    else if (qr.length >= 2 && e.roma.some(r => r.includes(qr))) score = 4;
    if (score >= 0) scored.push([score, -e.lines.length, e.name.length, e]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3].name.localeCompare(b[3].name, 'ja')).slice(0, limit).map(x => x[3]);
}
let sugState = null;   // { input, box, items, active }
function closeSug() { if (sugState) { sugState.box.hidden = true; sugState.input.setAttribute('aria-expanded', 'false'); sugState = null; } }
function showSug(input) {
  const box = input.parentElement.querySelector('.stsug'); if (!box) return;
  const items = stationSuggest(input.value);
  if (!items.length) { closeSug(); return; }
  box.innerHTML = `<div class="stsug-head">駅/空港</div>` + items.map((e, i) => `<button type="button" class="stsug-row${i === 0 ? ' on' : ''}" data-stsug="${esc(e.name)}" role="option" aria-selected="${i === 0}"><span class="stsug-name">${esc(e.name)}</span><small>${esc(e.lines.slice(0, 3).join('・'))}${e.lines.length > 3 ? ` 他${e.lines.length - 3}路線` : ''}</small></button>`).join('');
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  sugState = { input, box, items, active: 0 };
}
function pickSug(name) {
  if (!sugState) return;
  const input = sugState.input;
  input.value = name; closeSug(); input.focus();
  if (input.id === 'rtFrom') $('#rtTo')?.focus();
  else if (input.id === 'rtTo') document.querySelector('[data-rgo]')?.click();
}
document.addEventListener('input', e => { if (e.target.matches?.('[data-stinput]')) showSug(e.target); });
document.addEventListener('focusin', e => { if (e.target.matches?.('[data-stinput]') && e.target.value.trim()) showSug(e.target); });
document.addEventListener('mousedown', e => {
  const row = e.target.closest?.('[data-stsug]');
  if (row) { e.preventDefault(); pickSug(row.dataset.stsug); return; }
  if (sugState && !e.target.closest('.stsug') && e.target !== sugState.input) closeSug();
});
function routeView(tab) {
  const body = tab === 'search' ? `
    ${S.net ? '' : `<p class="rtnote">${S.netLoading ? '駅のデータを読み込み中…' : '駅のデータがまだありません(取得後に使えます)。'}</p>`}
    <div class="rtform">
      <div class="rtfields">
        <label class="rtfield"><span class="rtmark from" aria-hidden="true"></span><input id="rtFrom" data-stinput="1" placeholder="出発駅" value="${esc(S.rt.from)}" aria-label="出発駅" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list"><span class="stsug" role="listbox" hidden></span></label>
        <label class="rtfield"><span class="rtmark to" aria-hidden="true"></span><input id="rtTo" data-stinput="1" placeholder="到着駅" value="${esc(S.rt.to)}" aria-label="到着駅" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list"><span class="stsug" role="listbox" hidden></span></label>
      </div>
      <button class="ib rtswap" data-rswap="1" aria-label="入れ替え"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v13.2M3.8 8.2 7 5l3.2 3.2M17 20V6.8m-3.2 10L17 20l3.2-3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>
    <div class="rtbar"><div class="rtdep"><span class="rttimemode" role="group" aria-label="時刻指定"><button data-rttime="dep" class="${S.rtOpt.timeMode !== 'arr' ? 'on' : ''}" aria-pressed="${S.rtOpt.timeMode !== 'arr'}">出発</button><button data-rttime="arr" class="${S.rtOpt.timeMode === 'arr' ? 'on' : ''}" aria-pressed="${S.rtOpt.timeMode === 'arr'}">到着</button></span><label>${S.rtOpt.timeMode === 'arr' ? '到着希望' : '出発時刻'} <input type="time" id="rtDep" value="${esc(S.rtOpt.timeMode === 'arr' ? (S.rtOpt.arr || '') : (S.rtDep || ''))}"></label><small>空欄なら所要時間のみ</small></div><button class="btn tonal rtoptbtn" data-rtopt="1" aria-haspopup="dialog">オプション: ${esc(RT_MODES[S.rtOpt.mode]?.label || '最適な経路')}${S.rtOpt.via ? ` ・ 経由 ${esc(S.rtOpt.via)}` : ''}</button><button class="btn filled rtgo" data-rgo="1">検索</button></div>
    <div id="rtOptSheet"></div>
    <datalist id="stlist">${(S.net?.names || []).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div id="rtOut"></div>
    <p class="rtnote">乗換え回数と駅数が少ない経路を探します。所要時間は駅数からの目安です。同じ名前の駅は乗換えできるとみなします。急行・直通は考慮していません。</p>`
    : `<div id="myList"></div><div class="groupbox"><div class="gl col"><span>マイルートを作る(路線を選ぶ)</span>
    <input id="myName" placeholder="名前(例: 通勤)" aria-label="名前">
    <div class="addlang"><select id="myAdd" aria-label="路線">${LINES.map(l => `<option value="${l.id}">${esc(l.ja)}</option>`).join('')}</select><button class="btn tonal" data-myadd="1">路線を追加</button></div>
    <div id="myDraft"></div><button class="btn" data-mysave="1">保存</button></div></div>`;
  return `${topbar(tab === 'search' ? 'ルート検索' : 'マイルート')}${body}`;
}
const worst = ids => ids.reduce((w, id) => (SEV[statusOf(id)] < SEV[w] ? statusOf(id) : w), 'unknown');

// 経路オプション(Googleマップ風)。徒歩・バリアフリーの実データは無いので、
// 「徒歩が少ない」「車椅子対応」は乗換え回数を減らす代替として効かせ、その旨を表示する。
const RT_MODES = {
  best: { label: '最適な経路', transfer: 6 },
  transfers: { label: '乗換回数が少ない', transfer: 30 },
  walk: { label: '徒歩が少ない', transfer: 30, note: '徒歩距離のデータが未対応のため、乗換え回数が少ない経路で代替しています。' },
  wheelchair: { label: '車椅子対応', sub: '階段ではなくエレベーターを使う', transfer: 30, note: 'バリアフリー情報が未対応のため、乗換え回数が少ない経路で代替しています。エレベーターの有無は各駅でご確認ください。' },
  cheap: { label: '料金が安い', transfer: 6 },
  fast: { label: '最も到着が早い', transfer: 5 / 2.2 },
  // わかりやすい: 乗換え最少を最優先し、次に主要路線(JR・地下鉄・環状線)を通り、途中駅が極端に多くない経路を選ぶ
  simple: { label: 'わかりやすい経路', sub: '乗換えが少なく、主要路線を通る', transfer: 30 },
  // ゆっくり乗り換え: 乗換え1回に10分の余裕を見て所要・時刻を計算し、乗換え回数も少なめに
  slow: { label: 'ゆっくり乗り換え', sub: '乗換えに約10分の余裕を見る', transfer: 30, wait: 10, note: '乗換え1回あたり約10分の余裕を見て所要時間・到着目安を計算しています。' },
};
const rtWait = () => RT_MODES[S.rtOpt.mode]?.wait || 5; // 乗換え待ちの目安(分)
const fareValue = r => { // 計算できる場合だけ数値(円)。会社またぎ等は null
  const jr = r.segs.every(x => LINE_BY_ID[x.line].co === 'jre');
  const cos = new Set(r.segs.map(x => LINE_BY_ID[x.line].co));
  if (jr && jrFare) { const v = fare(jrFare, r.segs.flatMap(x => x.stations || []), odptFare); return v ? (v.ic ?? v.ticket) : null; }
  if (!jr && cos.size === 1) { const m = odptFare?.[[...cos][0]]; if (!m) return null;
    const a = r.segs[0].stations?.[0], b = r.segs.at(-1).stations?.at(-1);
    const v = a && b ? m.get([a, b].map(stNorm).sort().join('|')) : null; return v ? v[1] : null; }
  return null;
};
function searchOpt(from, to, avoid = new Set()) {
  const mode = RT_MODES[S.rtOpt.mode] || RT_MODES.best;
  if (S.rtOpt.mode === 'simple') {
    // 候補を複数作り、乗換え回数 > 主要路線の割合 > 駅数 の順で選ぶ
    const cands = [], seen = new Set();
    const add = r => { if (!r) return; const k = r.segs.map(x => x.line + ':' + x.from + '>' + x.to).join('/'); if (!seen.has(k)) { seen.add(k); cands.push(r); } };
    for (const t of [6, 15, 30, 60]) add(routeSearch(S.net, from, to, { avoid, transfer: t }));
    const base = cands.at(-1) || cands[0];
    if (base) for (const id of [...new Set(base.segs.map(x => x.line))]) add(routeSearch(S.net, from, to, { avoid: new Set([...avoid, id]), transfer: 30 }));
    const loops = new Set(S.net.net?.loops || []);
    const major = id => { const g = LINE_BY_ID[id]?.grp; return g === 'jr' || g === 'tm' || g === 'toei' || loops.has(id); };
    const score = r => r.transfers * 1000 + r.segs.filter(x => !major(x.line)).length * 100 + r.stops;
    cands.sort((a, b) => score(a) - score(b));
    return { r: cands[0] || null, note: '' };
  }
  if (S.rtOpt.mode !== 'cheap') return { r: routeSearch(S.net, from, to, { avoid, transfer: mode.transfer }), note: mode.note || '' };
  // 料金が安い: 重み違い・迂回で候補を作り、運賃が計算できるものの中で最安を選ぶ
  const cands = [], seen = new Set();
  const add = r => { if (!r) return; const k = r.segs.map(x => x.line + ':' + x.from + '>' + x.to).join('/'); if (!seen.has(k)) { seen.add(k); cands.push(r); } };
  for (const t of [2.3, 6, 15, 30]) add(routeSearch(S.net, from, to, { avoid, transfer: t }));
  const base = cands[1] || cands[0];
  if (base) for (const id of [...new Set(base.segs.map(x => x.line))]) add(routeSearch(S.net, from, to, { avoid: new Set([...avoid, id]), transfer: 6 }));
  const priced = cands.map(r => [fareValue(r), r]).filter(([v]) => v != null).sort((a, b) => a[0] - b[0] || estMin(a[1]) - estMin(b[1]));
  if (priced.length) return { r: priced[0][1], note: '' };
  return { r: base || null, note: 'この区間は運賃が計算できない(会社をまたぐ等)ため、最適な経路を表示しています。' };
}
function rtOptSheetHtml() {
  const o = S.rtOpt;
  return `<div class="rtsheet-bg" data-rtoptclose="1"><div class="rtsheet" role="dialog" aria-modal="true" aria-label="経路オプション" data-rtoptpanel="1">
    <div class="rtsheet-head"><h3>経路オプション</h3><button class="ib" data-rtoptclose="1" aria-label="閉じる">✕</button></div>
    ${Object.entries(RT_MODES).map(([k, m]) => `<button class="rtopt-row${o.mode === k ? ' on' : ''}" data-rtmode="${k}" aria-pressed="${o.mode === k}"><span>${esc(m.label)}${m.sub ? `<small>${esc(m.sub)}</small>` : ''}</span><span class="rtopt-check" aria-hidden="true">${o.mode === k ? '✓' : ''}</span></button>`).join('')}
    <div class="rtopt-via">
      <h4>途中でご飯(経由駅)</h4>
      <label class="rtvialabel">経由駅 <input id="rtVia" data-stinput="1" placeholder="例: 池袋(空欄なら経由なし)" value="${esc(o.via || '')}" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list"><span class="stsug" role="listbox" hidden></span></label>
      <label>経由駅を出発 <input type="time" id="rtViaDep" value="${esc(o.viaDep || '')}"></label>
      <label>滞在時間 <select id="rtStay">${[30, 45, 60, 90, 120].map(n => `<option value="${n}"${+o.stay === n ? ' selected' : ''}>約${n}分</option>`).join('')}</select></label>
      <small>経由駅で降りて、滞在後に続きの経路を表示します。「経由駅を出発」を入れると、ご飯のあとの再出発時刻を固定できます(滞在時間より優先)。</small>
    </div>
    <button class="btn filled rtopt-done" data-rtoptdone="1">この条件で検索</button>
  </div></div>`;
}
const saveRtOpt = () => store.set('rtOpt', S.rtOpt);
// 経路表示: ジョルダン風・縦1本ライン。途中駅は折りたたみ、乗換駅は大きくグレー表示。
function verticalHtml(r, t0, dm = 0) {
  let cum = 0;
  const time = m => t0 != null ? `<span class="rtv-time">${hm(t0 + m)}</span>` : '<span class="rtv-time"></span>';
  // 区間ごとの丸めで合計がサマリーの所要時間(estMin)とずれないよう、差分を最長区間で調整する
  const segMins = r.segs.map(sg => Math.max(1, Math.round(sg.stops * 2.2)));
  const rideDiff = (estMin(r) - r.transfers * rtWait()) - segMins.reduce((a, b) => a + b, 0);
  if (segMins.length) { const k = segMins.indexOf(Math.max(...segMins)); segMins[k] = Math.max(1, segMins[k] + rideDiff); }
  const rows = r.segs.map((sg, i) => {
    const l = LINE_BY_ID[sg.line], st = statusOf(sg.line), last = i === r.segs.length - 1;
    const pc = i ? LINE_BY_ID[r.segs[i - 1].line].color : l.color;
    const segMin = segMins[i];
    const head = i === 0
      ? `<div class="rtv-row rtv-head">${time(cum)}<span class="rtv-rail"><i class="rtv-node start"></i></span><span class="rtv-st big">${esc(sg.from)}</span><span class="rtv-tag">出発</span></div>`
      : `<div class="rtv-row rtv-head">${time(cum)}<span class="rtv-rail xfer-rail"><i class="rtv-node xfer"></i></span><span class="rtv-st big xfer-name">${esc(sg.from)}</span><span class="rtxfer">乗換え</span><span class="rtv-wait">待ち約${rtWait()}分</span></div>`;
    if (i) cum += rtWait();
    const line = `<div class="rtv-row rtv-line">${time(cum)}<span class="rtv-rail"></span><span class="rtline-name"><span class="psym">${symbolSvg(sg.line) || ''}</span>${esc(lname(l))}</span><span class="rtstops">${sg.stops}駅・約${segMin}分</span>${pill(st)}</div>`;
    const midNames = sg.stations.slice(1, -1);
    const midRows = midNames.map((n, j) =>
      `<div class="rtv-row rtv-mid">${time(cum + Math.round(segMin * (j + 1) / sg.stops))}<span class="rtv-rail"><i class="rtv-node mid"></i></span><span class="rtv-st">${esc(n)}</span></div>`).join('');
    const mids = midNames.length
      ? `<details class="rtv-mids"><summary class="rtv-row rtv-fold" aria-label="途中${midNames.length}駅を表示・非表示"><span class="rtv-time"></span><span class="rtv-rail"><i class="rtv-node fold"></i></span><span class="rtv-fold-label"><span class="rtv-fold-show">途中${midNames.length}駅を表示</span><span class="rtv-fold-hide">途中駅を隠す</span><small>${esc(midNames[0])}${midNames.length > 1 ? `〜${esc(midNames.at(-1))}` : ''}</small></span><span class="rtv-chev" aria-hidden="true"></span></summary>${midRows}</details>`
      : '';
    cum += segMin;
    const goal = last ? `<div class="rtv-row rtv-head">${time(cum + dm)}<span class="rtv-rail"><i class="rtv-node goal"></i></span><span class="rtv-st big">${esc(sg.to)}</span><span class="rtv-tag goal-tag">到着</span></div>` : '';
    return `<li class="rtv-seg" style="--c:${l.color};--pc:${pc}">${head}${line}${mids}${goal}</li>`;
  }).join('');
  return `<ol class="rtvert">${rows}</ol>`;
}
const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const estMin = r => Math.round(r.stops * 2.2 + r.transfers * rtWait());
function delayNote(r) {
  const ds = r.segs.map(s => ({ id: s.line, st: statusOf(s.line), d: S.data?.lines?.[s.line] })).filter(x => x.st === 'delay' || x.st === 'suspended');
  if (!ds.length) return '';
  return `<p class="rtwarn s-${ds.some(x => x.st === 'suspended') ? 'suspended' : 'delay'}"><span class="rtwarn-ic" aria-hidden="true">!</span><span>${ds.map(x => `${esc(lname(LINE_BY_ID[x.id]))}: ${x.st === 'suspended' ? '運転見合わせ' : (x.d?.mx ? `最大約${x.d.mx}分の遅れ` : '遅れあり(遅れ時間は未公表)')}`).join('<br>')}</span></p>`;
}
// 候補ごとの発時刻プラン。kind: spec=指定/逆算した時刻, next=時刻表の次の電車,
// est=滞在後の目安(時刻表データなし), none=発時刻データなし(捏造しない)
function depPlan(r, t0, label = '', baseIfNone = undefined) {
  if (t0 != null) return { t0, kind: 'spec', label: label || '出発指定' };
  const base = baseIfNone !== undefined ? baseIfNone : (() => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); })();
  const nx = nextTrainList(r, base);
  if (nx?.list.length) return { t0: nx.list[0][0], kind: 'next', label: '次の電車' };
  if (baseIfNone !== undefined) return { t0: base, kind: 'est', label: '滞在後の目安' };
  return { t0: null, kind: 'none', label: '発時刻データなし' };
}
const rtSummary = (r, m, dm, plan) => `
    <div class="rtsum">
      <div class="rtbig"><small>所要</small>約${m}<small>分</small></div>
      <div class="rtsum-sub">
        ${plan.t0 != null ? `<div class="rttimes"><b>${hm(plan.t0)}</b>発<span class="rtarrow" aria-hidden="true">→</span><b>${hm(plan.t0 + m + dm)}</b>着<small>(${esc(plan.label)}・到着は目安)</small></div>`
          : `<div class="rttimes rttimes-none">発時刻は時刻表データ未対応<small>所要時間のみ表示しています</small></div>`}
        <div class="rtmeta">${r.stops}駅 ・ 乗換え${r.transfers}回${dm ? ` ・ <span class="rtdelay">遅れ込み 約${m + dm}分</span>` : ''}</div>
        ${fareHtml(r)}${nextTrains(r, plan.t0)}
      </div>
    </div>`;
const gmapsBtn = r => {
  const st = n => encodeURIComponent(/駅$/.test(n) ? n : n + '駅');
  const url = `https://www.google.com/maps/dir/?api=1&origin=${st(r.segs[0].from)}&destination=${st(r.segs.at(-1).to)}&travelmode=transit`;
  return `<div class="rtgbar"><a class="btn tonal rtgmaps" href="${url}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-10.4A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.6C18.5 15.4 12 21 12 21Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10.6" r="2.3" fill="currentColor"/></svg>Googleマップで開く</a></div>`;
};
const routeCard = (r, title, cls = '', planIn = undefined) => {
  const m = estMin(r), dm = r.segs.reduce((a, s) => a + (statusOf(s.line) === 'delay' ? (S.data?.lines?.[s.line]?.mx || 0) : 0), 0);
  const plan = planIn && typeof planIn === 'object' ? planIn
    : depPlan(r, planIn !== undefined ? planIn : (S.rtOpt.timeMode !== 'arr' && S.rtDep ? +S.rtDep.slice(0, 2) * 60 + +S.rtDep.slice(3, 5) : null));
  const badge = plan.t0 != null
    ? `<span class="rtdep-badge">${plan.kind === 'next' ? '次の電車 ' : ''}${hm(plan.t0)}発</span>`
    : '<span class="rtdep-badge none">発時刻データなし</span>';
  const note = plan.kind === 'none'
    ? 'この出発駅・路線は時刻表データ未対応のため、発時刻は表示していません。所要時間は駅数からの目安です。'
    : '発時刻は指定時刻または出発駅の時刻表(次の電車)に基づきます。所要時間・到着時刻は駅数からの目安です。';
  return `<div class="rcard ${cls}"><div class="rthead"><h3>${esc(title)}</h3>${badge}</div>${rtSummary(r, m, dm, plan)}${delayNote(r)}${verticalHtml(r, plan.t0, dm)}<p class="rtsmall">${note}</p>${gmapsBtn(r)}</div>`;
};
function renderRtOut() {
  const el = $('#rtOut'); if (!el) return;
  const { from, to } = S.rt; if (!from || !to) { el.innerHTML = ''; return; }
  if (!S.net) { el.innerHTML = ''; return; }
  const via = (S.rtOpt.via || '').trim(), stay = +S.rtOpt.stay || 60;
  const legs = via && stNorm(via) !== stNorm(from) && stNorm(via) !== stNorm(to) ? [[from, via], [via, to]] : [[from, to]];
  const results = [];
  for (const [f, t] of legs) {
    const { r, note } = searchOpt(f, t);
    if (!r) { el.innerHTML = `<p class="rtnote">経路が見つかりませんでした。駅名を候補から選んでください(${[f, t].filter(n => !S.net.st.has(stNorm(n))).map(n => `「${esc(n)}」`).join('')}はデータにありません)。</p>`; return; }
    results.push({ f, t, r, note, mins: estMin(r) });
  }
  // 時刻指定: 出発指定 / 到着希望から逆算 / 経由駅出発時刻の固定。いずれも所要時間の目安計算。
  const toMin = v => v ? +v.slice(0, 2) * 60 + +v.slice(3, 5) : null;
  const arrT = S.rtOpt.timeMode === 'arr' ? toMin(S.rtOpt.arr) : null;
  const depT = S.rtOpt.timeMode !== 'arr' ? toMin(S.rtDep) : null;
  const viaDepT = legs.length > 1 ? toMin(S.rtOpt.viaDep) : null;
  const starts = [null, null]; let stayActual = stay, timeNote = '';
  if (legs.length === 1) {
    starts[0] = depT != null ? depT : (arrT != null ? arrT - results[0].mins : null);
    if (arrT != null) timeNote = `${hm(arrT)}着の希望から逆算した出発目安です(所要時間は駅数からの目安計算で、時刻表に基づくものではありません)。`;
  } else if (viaDepT != null) {
    starts[1] = viaDepT;
    starts[0] = depT != null ? depT : viaDepT - stay - results[0].mins;
    stayActual = viaDepT - (starts[0] + results[0].mins);
    if (stayActual < 0) timeNote = '経由駅の出発時刻が、到着目安より前になっています。時刻を見直してください。';
    else if (arrT != null && viaDepT + results[1].mins > arrT) timeNote = `経由駅を${hm(viaDepT)}に出発すると、到着は約${hm(viaDepT + results[1].mins)}で希望時刻を過ぎる目安です。`;
  } else {
    const totalMins = results[0].mins + stay + results[1].mins;
    starts[0] = depT != null ? depT : (arrT != null ? arrT - totalMins : null);
    if (starts[0] != null) starts[1] = starts[0] + results[0].mins + stay;
    if (arrT != null) timeNote = `${hm(arrT)}着の希望から、滞在約${stay}分込みで逆算した出発目安です(所要時間は駅数からの目安計算です)。`;
  }
  // 候補ごとの発時刻: 時刻指定があればその時刻、無ければ時刻表の「次の電車」。
  // 経由ありで時刻未指定の2区間目は、1区間目の到着目安+滞在以降の次の電車を探す。
  const legLabel = li => li === 0
    ? (depT != null ? '出発指定' : arrT != null ? '到着希望から逆算' : viaDepT != null ? '経由駅出発から逆算' : '')
    : (viaDepT != null ? '経由駅出発指定' : '滞在後の目安');
  const plans = [depPlan(results[0].r, starts[0], legLabel(0))];
  if (legs.length > 1) {
    if (starts[1] != null) plans[1] = depPlan(results[1].r, starts[1], legLabel(1));
    else if (plans[0].t0 != null) {
      plans[1] = depPlan(results[1].r, null, '', plans[0].t0 + results[0].mins + stay);
      stayActual = plans[1].t0 - (plans[0].t0 + results[0].mins);
    } else plans[1] = { t0: null, kind: 'none', label: '発時刻データなし' };
  }
  let html = timeNote ? `<p class="rtnote rtoptnote">${esc(timeNote)}</p>` : '';
  const total = results.reduce((a, x) => a + x.mins, 0) + (legs.length > 1 ? Math.max(0, stayActual) : 0);
  results.forEach(({ f, t, r, note }, li) => {
    const ids = r.segs.map(x => x.line), bad = ids.filter(id => ['suspended', 'delay'].includes(statusOf(id)));
    const title = legs.length > 1 ? `${li + 1}区間目 ${f} → ${t}` : (RT_MODES[S.rtOpt.mode]?.label || '最適な経路');
    if (note) html += `<p class="rtnote rtoptnote">${esc(note)}</p>`;
    if (bad.length) html += `<p class="rtwarn s-${bad.some(id => statusOf(id) === 'suspended') ? 'suspended' : 'delay'}"><span class="rtwarn-ic" aria-hidden="true">!</span><span>${bad.some(id => statusOf(id) === 'suspended') ? '運転見合わせ' : '遅れ'}: ${[...new Set(bad)].map(id => esc(lname(LINE_BY_ID[id]))).join('、')}</span></p>`;
    html += routeCard(r, bad.length ? `${title}(影響あり)` : title, '', plans[li]);
    if (bad.length) {
      const alt = searchOpt(f, t, new Set(bad)).r;
      // 迂回ルートも候補として発時刻を出す(指定時は同発、未指定時はその路線の次の電車)
      const altPlan = !alt ? null
        : starts[li] != null ? depPlan(alt, starts[li], legLabel(li))
        : li === 1 && plans[0].t0 == null ? { t0: null, kind: 'none', label: '発時刻データなし' }
        : depPlan(alt, null, '', li === 1 ? plans[0].t0 + results[0].mins + stay : undefined);
      html += alt ? routeCard(alt, '迂回ルート(影響のある路線を避ける)', 'alt', altPlan) : '<p class="rtnote">影響のある路線を避けた迂回ルートは見つかりませんでした。</p>';
    }
    if (li + 1 < legs.length) html += `<p class="rtstay"><span aria-hidden="true">🍚</span> ${esc(via)}で約${Math.max(0, stayActual)}分滞在${plans[0].t0 != null && plans[1].t0 != null ? `(${hm(plans[0].t0 + results[0].mins)}着 → ${hm(plans[1].t0)}発の目安)` : ''}</p>`;
  });
  if (legs.length > 1) html = `<p class="rtnote">合計 約${total}分(滞在約${Math.max(0, stayActual)}分込み・目安)</p>` + html;
  html += `<div class="rtsavebar"><button class="btn tonal rtsave" data-rsave="1"><span aria-hidden="true">★</span>マイルートに保存</button></div>`;
  el.innerHTML = html;
}
const DATA_BASE = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/';
let odptFare = null, tt = null, extraTried = false;
async function loadExtra() {
  if (extraTried) return; extraTried = true;
  try {
    const [f, t] = await Promise.all([fetch(DATA_BASE + 'fares.json').then(r => r.ok ? r.json() : null).catch(() => null), fetch(DATA_BASE + 'timetable.json').then(r => r.ok ? r.json() : null).catch(() => null)]);
    if (f) { odptFare = {}; for (const [co, m] of Object.entries(f.fares)) { odptFare[co] = new Map(Object.entries(m).map(([k, v]) => [k.split('|').map(stNorm).sort().join('|'), v])); } }
    if (t) { tt = new Map(); for (const [k, v] of Object.entries(t.tt)) { const [co, n] = k.split('|'); tt.set(`${co}|${stNorm(n)}`, v); } }
    if (S.view === 'route') renderRtOut();
  } catch (e) { console.warn('extra load failed', e); }
}
// 出発駅の時刻表から、base(分)以降の次の電車を最大3本。データが無ければ null(時刻を捏造しない)
function nextTrainList(r, base) {
  const sg = r.segs[0], co = LINE_BY_ID[sg.line]?.co; if (!tt || !(sg.stations?.length > 1)) return null;
  const rows = tt.get(`${co}|${stNorm(sg.stations[0])}`); if (!rows) return null;
  const order = (S.net?.lines?.[sg.line] || []).map(stNorm), i = order.indexOf(stNorm(sg.stations[0])), j = order.indexOf(stNorm(sg.stations[1]));
  const loop = S.net?.loops?.includes(sg.line);
  const now = new Date(), dow = now.getDay(), cal = (dow === 0 || dow === 6) ? 'h' : 'w';
  const out = [];
  for (const [dn, c, enc] of rows) {
    if (c !== cal) continue; const k = order.indexOf(stNorm(dn));
    if (!loop) { if (k < 0 || i < 0 || j < 0) continue; if ((j > i) !== (k > i)) continue; }
    let m = 0; for (const d of enc.split(',').map(Number)) { m += d; if (m >= base) out.push([m, dn]); }
  }
  out.sort((a, b) => a[0] - b[0]);
  return out.length ? { list: out.slice(0, 3), cal, station: sg.stations[0] } : null;
}
function nextTrains(r, baseIn = null) {
  const now = new Date();
  const base = baseIn != null ? baseIn : now.getHours() * 60 + now.getMinutes();
  const nx = nextTrainList(r, base); if (!nx) return '';
  return `<p class="rtinfo rtnext"><span class="rtinfo-label">次の電車</span><span class="rtnext-list">${nx.list.map(([m, d]) => `<span class="rtnext-chip"><b>${hm(m)}</b> ${esc(d)}行</span>`).join('')}</span><small>${esc(nx.station)}発・${nx.cal === 'w' ? '平日' : '土休日'}ダイヤ・祝日は未判定</small></p>`;
}
let jrFare = null;
async function loadFare() {
  if (jrFare || !FARE_URL) return;
  try { jrFare = indexFare(await (await fetch(FARE_URL)).json()); if (S.view === 'route') renderRtOut(); }
  catch (e) { jrFare = null; console.warn('fare load failed', e); }
}
function fareHtml(r) {
  const jr = r.segs.every(s => LINE_BY_ID[s.line].co === 'jre');
  const cos = new Set(r.segs.map(z => LINE_BY_ID[z.line].co));
  if (!jr && cos.size === 1) {
    const co = [...cos][0], m = odptFare?.[co];
    if (!m) return '<p class="rtinfo rtmuted">運賃: 取得中、または未対応です。</p>';
    const a = r.segs[0].stations?.[0], b = r.segs[r.segs.length - 1].stations?.slice(-1)[0];
    const v = a && b ? m.get([a, b].map(stNorm).sort().join('|')) : null;
    return v ? `<p class="rtinfo rtfare"><span class="rtinfo-label">運賃</span>大人 きっぷ ${v[0]}円 / IC ${v[1]}円</p>` : '<p class="rtinfo rtmuted">運賃: この区間は未対応です。</p>';
  }
  if (!jr) return '<p class="rtinfo rtmuted">運賃: 会社をまたぐ経路は未対応です。</p>';
  if (!jrFare) return '<p class="rtinfo rtmuted">運賃: JRの運賃データが未設定です。</p>';
  const v = fare(jrFare, r.segs.flatMap(z => z.stations || []), odptFare);
  if (!v) return '<p class="rtinfo rtmuted">運賃: この区間は未対応です(101km以上など)。</p>';
  return `<p class="rtinfo rtfare"><span class="rtinfo-label">運賃</span>JR東日本・大人・2026/3改定後 きっぷ ${v.ticket}円${v.ic != null ? ` / IC ${v.ic}円` : ''}${v.special ? '(特定運賃)' : ''}</p>`;
}
function renderMy() {
  const el = $('#myList'); if (el) {
    el.innerHTML = S.myroutes.length ? S.myroutes.map((m, i) => { const w = worst(m.lines);
      return `<div class="rcard"><h3>${esc(m.name)} ${pill(w)}</h3>${m.from ? `<p class="rts">${esc(m.from)} → ${esc(m.to)}</p>` : ''}<ul class="rtchips">${m.lines.map(id => `<li style="--c:${LINE_BY_ID[id]?.color}">${esc(lname(LINE_BY_ID[id] || { ja: id, en: id }))} ${pill(statusOf(id))}</li>`).join('')}</ul>
      <div class="rtact">${m.from ? `<button class="btn tonal" data-rload="${i}">この区間を検索</button>` : ''}<button class="ib" data-rdel="${i}" aria-label="削除">✕</button></div></div>`; }).join('')
      : '<p class="rtnote">まだありません。「ルート検索」の結果から保存するか、下で路線を選んで作れます。</p>';
  }
  const d = $('#myDraft'); if (d) d.innerHTML = S.draft.length ? `<ul class="rtchips">${S.draft.map((id, i) => `<li style="--c:${LINE_BY_ID[id].color}">${esc(lname(LINE_BY_ID[id]))} <button class="ib" data-mydel="${i}" aria-label="外す">✕</button></li>`).join('')}</ul>` : '';
}
const saveMy = () => { store.set('myroutes', S.myroutes); if (S.user) savePrefs(); };

const THEME = () => { try { return localStorage.getItem('theme') || 'auto'; } catch { return 'auto'; } };
const applyTheme = v => { const r = document.documentElement; v === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', v); try { localStorage.setItem('theme', v); } catch {} };
applyTheme(THEME());
function pushBox() {
  const p = PUSH.loadPrefs(), on = p.on;
  const sw = (k, n) => `<button class="fchip${p[k] ? ' on' : ''}" data-pushopt="${k}">${n}: ${p[k] ? 'オン' : 'オフ'}</button>`;
  return `<div class="groupbox"><div class="gl col"><span>プッシュ通知(アプリを閉じていても届きます)</span>
    <small>地震(関東・震度3以上)、気象警報・注意報(関東)、登録した路線の遅延・運転見合わせをお知らせします。iPhone・iPadは「ホーム画面に追加」したアプリから使えます。</small>
    <div class="chips"><button class="btn ${on ? 'tonal' : 'filled'}" data-push="${on ? 'off' : 'on'}">${on ? '通知をオフにする' : '通知をオンにする'}</button></div>
    ${on ? `<div class="chips">${sw('quake', '地震')}${sw('warn', '警報・注意報')}${sw('delay', '登録路線の遅延')}</div>
    <small>通知を出す路線(ここで登録した路線だけ)</small>
    <div class="chips">${p.lines.map(id => `<button class="fchip on" data-pushdel="${esc(id)}">${esc(LINE_BY_ID[id]?.ja || id)} ✕</button>`).join('') || '<small>まだ登録していません</small>'}</div>
    <div class="addlang"><select id="pushSel" aria-label="路線">${LINES.map(l => `<option value="${l.id}">${esc(companyName(l) + ' ' + l.ja)}</option>`).join('')}</select><button class="btn tonal" data-push="add">路線を追加</button></div>
    <div class="chips"><button class="btn tonal" data-push="tl">この端末で表示テスト</button><button class="btn tonal" data-push="ts">サーバーから送るテスト</button></div>
    <small>サーバーからのテストは、最大1〜2分ほどで届きます。</small>` : ''}
    <small class="err" id="pushMsg">${esc(S.pushMsg || '')}</small></div></div>`;
}
function settingsView() {
  return `${topbar(t('settings'))}<div class="groupbox"><div class="gl"><span>画面の明るさ</span><div class="seg" role="group" aria-label="画面の明るさ">${[['auto', '自動'], ['light', 'ライト'], ['dark', 'ダーク']].map(([k, n]) => `<button data-themeset="${k}" class="${THEME() === k ? 'on' : ''}">${n}</button>`).join('')}</div></div></div><div class="groupbox"><div class="gl"><span>${esc(t('lang'))}</span>${langSeg()}</div></div><div id="setLogin" class="groupbox"></div>${pushBox()}
  <div class="groupbox"><div class="gl col"><small>${esc(t('updated'))}</small><span id="setUpd"></span></div></div>
  <div class="groupbox"><div class="gl col"><span>デモモード(ダミーデータで表示を確認)</span><div class="chips">${[['off', '実データ'], ['delay', '遅延'], ['suspend', '運転見合わせ'], ['normal', '全線平常'], ['quake', '地震']].map(([k, n]) => `<button class="fchip${S.demo === k ? ' on' : ''}" data-demo="${k}">${n}</button>`).join('')}</div></div>
  <div class="gl"><span>地震情報の自動表示(関東・震度3以上)</span><button class="fchip${S.quakeOn ? ' on' : ''}" data-quake="1">${S.quakeOn ? 'オン' : 'オフ'}</button></div></div>
  <div class="groupbox"><div class="gl"><span>鉄道会社が発表していない遅延も表示<br><small>列車の位置データだけで判定した遅延(原因は「〇〇未発表」。位置データを公開している会社のみ)</small></span><button class="switch${S.showUnann ? ' on' : ''}" role="switch" aria-checked="${S.showUnann}" data-unann="1"><i></i></button></div></div>
  <div class="groupbox"><div class="gl col"><span>駅表示の言語(下段・上段は常に日本語)</span><small>オンの言語が順番に切り替わります。▲▼で順番を変更</small></div>${langRows()}</div>
  ${AI.aiAvailable ? `<div class="groupbox"><div class="gl"><span>AI翻訳で原因文を補う<br><small>辞書にない案内文だけを、下段の言語へAIが翻訳(誤訳の可能性あり・「AI」と表示)</small></span><button class="switch${S.aiText ? ' on' : ''}" role="switch" aria-checked="${S.aiText}" data-aitext="1"><i></i></button></div>
  <div class="gl col"><span>好きな言語を追加(AI)</span><div class="addlang"><input id="aiLangName" placeholder="例: Español / Français / हिन्दी / Tagalog" aria-label="言語名"><button class="btn tonal" data-addlang="1">追加</button></div><small>${esc(S.aiMsg || '固定文言をAIがまとめて翻訳し、この端末に保存します')}</small></div></div>` : '<div class="groupbox"><div class="gl col"><span>AI翻訳(Firebase AI Logic)</span><small>Firebaseを設定すると、好きな言語の追加と、案内文のAI翻訳が使えます</small></div></div>'}
  <div class="groupbox"><div class="gl"><span>動画広告(この端末のみ)<br><small>音あり・30秒まで・表示期間を設定できます。他の端末とは同期されません</small></span><button class="btn tonal" data-b="vads">開く</button></div></div>
  <div class="groupbox"><div class="gl"><span>通知音<br><small>地震・警報・注意報・運転見合わせが出たときに鳴ります(画面を一度タップすると有効になります)</small></span><span class="setbtns"><button class="btn tonal" data-b="sound">オン/オフ</button><button class="btn tonal" data-soundtest="1">テスト再生</button></span></div></div>
  <div class="groupbox"><div class="gl"><span>駅表示のリモコンと広告画像<br><small>別の端末から操作するコード・QR、全画面に出す広告画像の追加と削除</small></span><button class="btn tonal" data-b="remote">開く</button></div></div>
  <p class="credit">運行情報: 公共交通オープンデータセンター(東京都交通局・横浜市交通局・首都圏新都市鉄道・東京メトロ・JR東日本ほか) / 地震情報: P2P地震情報 / 天気: 気象庁 / 営業キロ・駅名データ: <a href="https://kippu-navi.com/" target="_blank" rel="noopener">きっぷナビ</a>(JR時刻表を参照)</p>`;
}
function langRows() {
  return `<ul class="langlist">${S.blangs.map((x, i) => `<li><span class="ln">${esc(LANG_LABEL[x.id] || x.id)}${(x.id in EXTRA && EXTRA[x.id].mt !== false) || ['ko', 'mn', 'az'].includes(x.id) || x.id.startsWith('ai:') ? '<small>機械翻訳</small>' : ''}</span>
    <button class="ib" data-lmove="${i}:-1" aria-label="上へ"${i === 0 ? ' disabled' : ''}>▲</button><button class="ib" data-lmove="${i}:1" aria-label="下へ"${i === S.blangs.length - 1 ? ' disabled' : ''}>▼</button>
    ${x.id.startsWith('ai:') ? `<button class="ib" data-ldel="${esc(x.id)}" aria-label="削除">✕</button>` : ''}<button class="switch${x.on ? ' on' : ''}" role="switch" aria-checked="${x.on}" aria-label=""${esc(LANG_LABEL[x.id] || x.id)}" data-ltoggle="${i}"><i></i></button></li>`).join('')}</ul>`;
}
function savePrefs() {
  store.set('blangs', S.blangs); store.set('showUnann', S.showUnann);
  if (S.user) FB.savePrefs(S.user.uid, { blangs: S.blangs, showUnann: S.showUnann, myroutes: S.myroutes }).catch(e => console.warn(e));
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
  else if (S.view === 'route' || S.view === 'myroute') { renderRtOut(); renderMy(); }
  else paintSettings();
}
function afterMount() { if (S.view === 'board') { startBoardTimer(); startHost(); } if (S.view === 'route') loadNet(); }
setInterval(() => { if (S.view === 'trains') loadPos(); }, 60_000);

// ---------- イベント ----------
document.addEventListener('change', e => { if (e.target.id === 'trSel') { S.pLine = e.target.value; paintTrains(); } });
document.addEventListener('click', async e => {
  const g = sel => e.target.closest(sel);
  let x;
  if ((x = g('[data-fav]'))) { e.stopPropagation(); return toggleFav(x.dataset.fav); }
  if ((x = g('[data-view]'))) { S.view = x.dataset.view; closeMenu(); return mount(); }
  if ((x = g('[data-push]'))) {
    const a = x.dataset.push, say = m => { S.pushMsg = m; const e = $('#pushMsg'); if (e) e.textContent = m; };
    (async () => {
      try {
        if (a === 'on') { await PUSH.enable(); say(''); mount(); }
        else if (a === 'off') { await PUSH.disable(); say(''); mount(); }
        else if (a === 'add') { const p = PUSH.loadPrefs(), id = $('#pushSel').value; if (!p.lines.includes(id)) p.lines.push(id); await PUSH.sync(p); mount(); }
        else if (a === 'tl') { await PUSH.testLocal(); say('この端末に通知を出しました。表示されない場合は、端末の通知設定を確認してください。'); }
        else if (a === 'ts') { await PUSH.testServer(); say('送信を依頼しました。1〜2分ほどで届きます。'); }
      } catch (err) { say(err.message || String(err)); }
    })();
    return;
  }
  if ((x = g('[data-pushopt]'))) { const p = PUSH.loadPrefs(); p[x.dataset.pushopt] = !p[x.dataset.pushopt]; PUSH.sync(p).catch(() => {}); return mount(); }
  if ((x = g('[data-pushdel]'))) { const p = PUSH.loadPrefs(); p.lines = p.lines.filter(i => i !== x.dataset.pushdel); PUSH.sync(p).catch(() => {}); return mount(); }
  if ((x = g('[data-torient]'))) { store.set('torient', x.dataset.torient); return paintTrains(); }
  if ((x = g('[data-themeset]'))) { applyTheme(x.dataset.themeset); return mount(); }
  if ((x = g('[data-lang]'))) { S.lang = x.dataset.lang; store.set('lang', S.lang); return mount(); }
  if ((x = g('[data-group]'))) { S.group = x.dataset.group; store.set('group', S.group); S.sel = null; return mount(); }
  if ((x = g('[data-demo]'))) { S.demo = x.dataset.demo; store.set('demo', S.demo); await loadData(); if (S.demo === 'quake') showQuake(demoQuake()); return mount(); }
  if ((x = g('[data-aitext]'))) { S.aiText = !S.aiText; store.set('aiText', S.aiText); return mount(); }
  if ((x = g('[data-addlang]'))) { return addAiLang($('#aiLangName')?.value || ''); }
  if ((x = g('[data-ldel]'))) { return delAiLang(x.dataset.ldel); }
  if ((x = g('[data-rtab]'))) { S.rtab = x.dataset.rtab; return mount(); }
  if ((x = g('[data-rttime]'))) { const v = $('#rtDep')?.value || ''; if (S.rtOpt.timeMode === 'arr') S.rtOpt.arr = v; else S.rtDep = v; S.rtOpt.timeMode = x.dataset.rttime; saveRtOpt(); S.rt = { from: $('#rtFrom').value, to: $('#rtTo').value }; mount(); return renderRtOut(); }
  if ((x = g('[data-rtopt]'))) { const sh = $('#rtOptSheet'); if (sh) sh.innerHTML = rtOptSheetHtml(); return; }
  if ((x = g('[data-rtmode]'))) { S.rtOpt.mode = x.dataset.rtmode; saveRtOpt(); const sh = $('#rtOptSheet'); if (sh) sh.innerHTML = rtOptSheetHtml(); return; }
  if ((x = g('[data-rtoptdone]'))) { S.rtOpt.via = $('#rtVia')?.value.trim() || ''; S.rtOpt.stay = +($('#rtStay')?.value || 60); S.rtOpt.viaDep = $('#rtViaDep')?.value || ''; saveRtOpt(); S.rt = { from: $('#rtFrom').value.trim(), to: $('#rtTo').value.trim() }; if (S.rtOpt.timeMode === 'arr') S.rtOpt.arr = $('#rtDep')?.value || ''; else S.rtDep = $('#rtDep')?.value || ''; saveRtOpt(); mount(); return renderRtOut(); }
  if ((x = g('[data-rtoptclose]')) && (x.tagName === 'BUTTON' || !e.target.closest('[data-rtoptpanel]'))) { const sh = $('#rtOptSheet'); if (sh) sh.innerHTML = ''; return; }
  if ((x = g('[data-rswap]'))) { const a = $('#rtFrom').value; $('#rtFrom').value = $('#rtTo').value; $('#rtTo').value = a; S.rt = { from: $('#rtFrom').value, to: $('#rtTo').value }; return renderRtOut(); }
  if ((x = g('[data-soundtest]'))) { SND.unlock(); if (!SND.isOn()) alert('通知音がオフです。先にオンにしてください。'); else if (!SND.play('advisory')) alert('音を出せません。画面をもう一度タップしてから押してください。'); return; }
  if ((x = g('[data-rgo]'))) { S.rt = { from: $('#rtFrom').value.trim(), to: $('#rtTo').value.trim() }; if (S.rtOpt.timeMode === 'arr') { S.rtOpt.arr = $('#rtDep')?.value || ''; saveRtOpt(); } else S.rtDep = $('#rtDep')?.value || ''; return renderRtOut(); }
  if ((x = g('[data-rsave]'))) { const r = routeSearch(S.net, S.rt.from, S.rt.to); if (r) { S.myroutes.push({ name: `${S.rt.from}→${S.rt.to}`, from: S.rt.from, to: S.rt.to, lines: [...new Set(r.segs.map(z => z.line))] }); saveMy(); S.view = 'myroute'; mount(); } return; }
  if ((x = g('[data-rload]'))) { const m = S.myroutes[+x.dataset.rload]; S.rt = { from: m.from, to: m.to }; S.view = 'route'; return mount(); }
  if ((x = g('[data-rdel]'))) { S.myroutes.splice(+x.dataset.rdel, 1); saveMy(); return renderMy(); }
  if ((x = g('[data-myadd]'))) { const id = $('#myAdd').value; if (id && !S.draft.includes(id)) S.draft.push(id); return renderMy(); }
  if ((x = g('[data-mydel]'))) { S.draft.splice(+x.dataset.mydel, 1); return renderMy(); }
  if ((x = g('[data-mysave]'))) { if (!S.draft.length) return; S.myroutes.push({ name: $('#myName').value.trim() || 'マイルート', lines: [...S.draft] }); S.draft = []; saveMy(); return mount(); }
  if ((x = g('[data-xembed]'))) { S.xopen = !S.xopen; const dt = $('#detail'); if (dt) dt.dataset.sig = ''; return paintStatus(); }
  if ((x = g('[data-unann]'))) { S.showUnann = !S.showUnann; savePrefs(); return mount(); }
  if ((x = g('[data-ltoggle]'))) { const i = +x.dataset.ltoggle; if (S.blangs[i].on && plow().length <= 1) return; S.blangs[i].on = !S.blangs[i].on; S.boardLang = 0; savePrefs(); return mount(); }
  if ((x = g('[data-lmove]'))) { const [i, d] = x.dataset.lmove.split(':').map(Number), j = i + d; if (j < 0 || j >= S.blangs.length) return; [S.blangs[i], S.blangs[j]] = [S.blangs[j], S.blangs[i]]; savePrefs(); return mount(); }
  if ((x = g('[data-quake]'))) { S.quakeOn = !S.quakeOn; store.set('quakeOn', S.quakeOn); return mount(); }
  if ((x = g('[data-menu]'))) { return openMenu(); }
  if ((x = g('[data-mclose]'))) { return closeMenu(); }
  if ((x = g('[data-qclose]'))) { $('#quake')?.remove(); return; }
  if ((x = g('[data-only]'))) { S.only = !S.only; return mount(); }
  if ((x = g('[data-bgroup]'))) { S.boardGroup = x.dataset.bgroup; S.boardIdx = 0; return mount(); }
  if ((x = g('[data-open]'))) { const id = x.dataset.open; S.group = LINE_BY_ID[id].grp; S.sel = id; S.view = 'status'; mount(); return; }
  if ((x = g('[data-pick]'))) {
    S.sel = x.dataset.pick;
    paintStatus();
    return;
  }
  if ((x = g('[data-b]'))) {
    const b = x.dataset.b;
    if (b === 'next') { boardStep(1); startBoardTimer(); }
    else if (b === 'prev') { boardStep(-1); startBoardTimer(); }
    else if (b === 'play') { S.boardPlay = !S.boardPlay; mount(); }
    else if (b === 'remote') openRemote();
    else if (b === 'pip') startPip();
    else if (b === 'sound') { SND.setOn(!SND.isOn()); SND.unlock(); if (x.classList.contains('icon')) x.innerHTML = icon(SND.isOn() ? 'bell' : 'bellx'); if (SND.isOn()) { if (!SND.play('advisory')) alert('音を出せません。画面をもう一度タップしてから押してください。'); } }
    else if (b === 'vads') openVideoAds();
    else if (b === 'full') { const el = $('#board'); const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches; if (document.fullscreenElement) document.exitFullscreen(); else if (S.pseudoFs) { S.pseudoFs = false; el?.classList.remove('fs', 'pseudo'); } else if (standalone || !el?.requestFullscreen) { S.pseudoFs = true; el?.classList.add('fs', 'pseudo'); } else el.requestFullscreen(); }
    return;
  }
  if ((x = g('[data-act]'))) {
    try { x.dataset.act === 'login' ? await FB.signIn() : await FB.signOut(); } catch (err) { console.warn(err); alert(String(err.message || err)); }
  }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; paintStatus(); } });
document.addEventListener('fullscreenchange', () => { $('#board')?.classList.toggle('fs', !!document.fullscreenElement); if ($('#quake')) placeQuake(); });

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
      const pf = await FB.loadPrefs(u.uid);
      if (pf?.blangs) { S.blangs = loadBlangsFrom(pf.blangs); store.set('blangs', S.blangs); }
      if (Array.isArray(pf?.myroutes) && pf.myroutes.length) { S.myroutes = pf.myroutes; store.set('myroutes', S.myroutes); }
      if (typeof pf?.showUnann === 'boolean') { S.showUnann = pf.showUnann; store.set('showUnann', S.showUnann); }
      if (!pf) await FB.savePrefs(u.uid, { blangs: S.blangs, showUnann: S.showUnann });
    } catch (e) { console.warn(e); }
  }
  mount();
});

mount();
loadData();
setInterval(loadData, 60_000);   // 自動更新(1分ごとに配信ファイルを再取得)

// ---------- 地震(受信したら即座に全画面) / 天気 ----------
let quakeTimer = 0;
const placeQuake = d => (document.fullscreenElement || document.body).appendChild(d || $('#quake'));   // 全画面表示中は全画面の要素の中に入れる(でないと見えない)
function showQuake(e) {
  if (!S.quakeOn && S.demo !== 'quake') return;
  SND.play('quake');
  $('#quake')?.remove(); clearTimeout(quakeTimer);
  const d = document.createElement('div'); d.id = 'quake'; d.className = 'quake'; d.setAttribute('role', 'alert');
  d.innerHTML = `<div class="qk-box">${quakeHtml(e)}<button class="qk-x" data-qclose="1">閉じる</button></div>`;
  placeQuake(d);
  quakeTimer = setTimeout(() => d.remove(), 15 * 60_000);
}
startQuake(showQuake);
window.__demoQuake = () => showQuake(demoQuake());   // 確認用: コンソールから呼べる
window.__S = S;   // 確認用
const refreshWeather = () => loadCities().then(c => { S.cities = c; if (S.view === 'board') paintBoard(); else if (S.view === 'weather') mount(); }).catch(() => {});
refreshWeather(); setInterval(refreshWeather, 30 * 60_000);
const refreshAiNews = () => fetch(`${DATA_BASE}news.json?t=${Math.floor(Date.now() / 300000)}`).then(r => r.ok ? r.json() : null).then(j => { if (j) { S.aiNews = j; if (S.view === 'board') paintBoard(); } }).catch(() => {});
refreshAiNews(); setInterval(refreshAiNews, 10 * 60_000);
function soundWarn(w) {
  const prev = S.warnSeen; S.warnSeen = Object.fromEntries(w.map(x => [x.n, x.text || '']));
  if (!prev) return;
  const fresh = w.filter(x => x.text && x.text !== prev[x.n]);
  if (!fresh.length) return;
  SND.play(fresh.some(x => /警報/.test(x.text)) ? 'warn' : 'advisory');
}
function soundSuspend() {
  const now = new Set(LINES.map(l => l.id).filter(id => statusOf(id) === 'suspended')), prev = S.suspSeen; S.suspSeen = now;
  if (prev && [...now].some(id => !prev.has(id))) SND.play('suspend');
}
loadVads().then(() => { if (S.view === 'board') paintBoard(); }).catch(() => {});
const refreshWarn = () => loadWarnings().then(w => { soundWarn(w); S.warn = w; if (S.view === 'board') paintBoard(); else if (S.view === 'weather') mount(); }).catch(() => {});
refreshWarn(); setInterval(refreshWarn, 5 * 60_000);

// ---------- ハンバーガーメニュー(ホーム) ----------
function openMenu() {
  closeMenu();
  const items = [['home', 'home', t('home')], ['status', 'train', t('status')], ['route', 'route', 'ルート検索'], ['myroute', 'star', 'マイルート'], ['weather', 'sun', '天気'], ['trains', 'pos', '走行位置'], ['board', 'board', t('board')], ['settings', 'settings', t('settings')]]
    .map(([v, ic, n]) => `<button class="mi${S.view === v ? ' on' : ''}" data-view="${v}" data-mclose="1">${icon(ic)}<span>${esc(n)}</span></button>`).join('');
  const d = document.createElement('div'); d.id = 'menu'; d.className = 'menu';
  d.innerHTML = `<div class="mscrim" data-mclose="1"></div><nav class="mpanel" aria-label="メニュー"><div class="mhead"><b>${esc(t('appTitle'))}</b><button class="icon" data-mclose="1" aria-label="閉じる">${icon('close')}</button></div>${items}<div class="mlang">${langSeg()}</div></nav>`;
  document.body.appendChild(d);
  document.querySelector('.menubtn')?.setAttribute('aria-expanded', 'true');
}
function closeMenu() { $('#menu')?.remove(); document.querySelector('.menubtn')?.setAttribute('aria-expanded', 'false'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

AI.onTranslated(() => { if (S.view === 'board') paintBoard(); });

document.addEventListener('keydown', e => {
  if (sugState && e.target === sugState.input && !sugState.box.hidden) {
    const rows = [...sugState.box.querySelectorAll('[data-stsug]')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sugState.active = (sugState.active + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
      rows.forEach((r, i) => { r.classList.toggle('on', i === sugState.active); r.setAttribute('aria-selected', i === sugState.active); });
      rows[sugState.active]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); pickSug(sugState.items[sugState.active].name); return; }
    if (e.key === 'Escape') { e.preventDefault(); closeSug(); return; }
  }
  if (e.key === 'Enter' && (e.target.id === 'rtFrom' || e.target.id === 'rtTo' || e.target.id === 'rtVia')) document.querySelector('[data-rgo]')?.click();
});
