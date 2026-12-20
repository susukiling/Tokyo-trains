// 地震情報(P2P地震情報 JSON API v2)・天気(気象庁/Open-Meteo/Yahoo!気象情報API)・デモデータ
import { LINES } from './lines.js';

const KANTO = ['東京都', '神奈川県', '埼玉県', '千葉県', '茨城県', '栃木県', '群馬県'];
const MIN_SCALE = 30;   // 震度3以上(関東圏の観測点)
const SHOW_MS = 15 * 60_000;
const SC = { 10: '1', 20: '2', 30: '3', 40: '4', 45: '5弱', 50: '5強', 55: '6弱', 60: '6強', 70: '7' };
export const scaleLabel = n => SC[n] || '–';
const TSUNAMI = { None: '津波の心配はありません', Unknown: '津波の有無は不明です', Checking: '津波の有無を調査中です', NonEffective: '若干の海面変動の可能性(被害の心配なし)', Watch: '津波注意報が発表されています', Warning: '津波予報が発表されています' };
const TSUNAMI_L = {
  en: { None: 'No tsunami concern.', Unknown: 'Tsunami occurrence unknown.', Checking: 'Checking for tsunami.', NonEffective: 'Slight sea-level changes possible (no damage expected).', Watch: 'A tsunami advisory is in effect.', Warning: 'A tsunami forecast is in effect.' },
  zh: { None: '无海啸之忧。', Unknown: '有无海啸不明。', Checking: '正在调查有无海啸。', NonEffective: '可能有轻微海面变动（无灾害之忧）。', Watch: '已发布海啸注意报。', Warning: '已发布海啸预报。' },
  ko: { None: '쓰나미 걱정은 없습니다.', Unknown: '쓰나미 유무는 불명입니다.', Checking: '쓰나미 유무를 조사 중입니다.', NonEffective: '약간의 해면 변동 가능성(피해 걱정 없음).', Watch: '쓰나미 주의보가 발표되었습니다.', Warning: '쓰나미 예보가 발표되었습니다.' },
};
const QK = {
  ja: { eew:'緊急地震速報', eewBig:'強い揺れに警戒してください', hypo:'震源', info:'地震情報', around:'頃', kantoMax:'関東の最大震度', allMax:'全国の最大震度', depth:'深さ', obs:'で震度3以上を観測' },
  en: { eew:'Earthquake Early Warning', eewBig:'Be alert for strong shaking', hypo:'Hypocenter', info:'Earthquake information', around:'around', kantoMax:'Max intensity in Kanto', allMax:'Max intensity nationwide', depth:'Depth', obs:'observed intensity 3 or higher' },
  zh: { eew:'紧急地震速报', eewBig:'请警戒强烈摇晃', hypo:'震源', info:'地震信息', around:'左右', kantoMax:'关东最大震度', allMax:'全国最大震度', depth:'深度', obs:'观测到震度3以上' },
  ko: { eew:'긴급 지진 속보', eewBig:'강한 흔들림에 경계해 주세요', hypo:'진원', info:'지진 정보', around:'경', kantoMax:'간토 최대 진도', allMax:'전국 최대 진도', depth:'깊이', obs:'에서 진도 3 이상 관측' },
};
const fmt = s => { const d = new Date(String(s).replace(/\//g, '-').replace(' ', 'T') + (/[+Z]/.test(String(s)) ? '' : '+09:00')); return isNaN(d) ? '' : d.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }); };
const age = s => { const d = new Date(String(s).replace(/\//g, '-').replace(' ', 'T') + '+09:00'); return isNaN(d) ? 0 : Date.now() - d.getTime(); };

// ---- 地震: 受信したら即座に全画面表示 ----
let onQuake = () => {}, ws = null, retry = 0;
export function startQuake(cb) {
  onQuake = cb;
  fetch('https://api.p2pquake.net/v2/history?codes=551&codes=556&limit=10').then(r => r.json()).then(a => {
    for (const m of a.reverse()) { const e = toEvent(m); if (e && age(e.time) < 10 * 60_000) onQuake(e); }
  }).catch(() => {});
  connect();
}
function connect() {
  try { ws = new WebSocket('wss://api.p2pquake.net/v2/ws'); } catch { return; }
  ws.onopen = () => { retry = 0; };
  ws.onmessage = ev => { try { const e = toEvent(JSON.parse(ev.data)); if (e) onQuake(e); } catch {} };
  ws.onclose = () => setTimeout(connect, Math.min(60_000, 2000 * 2 ** retry++));
  ws.onerror = () => ws.close();
}
export function toEvent(m) {
  if (m.code === 551 && m.earthquake) {
    const pts = (m.points || []).filter(p => KANTO.includes(p.pref) && p.scale >= MIN_SCALE);
    if (!pts.length) return null;
    const mx = Math.max(...pts.map(p => p.scale)), prefs = [...new Set(pts.map(p => p.pref))];
    const eq = m.earthquake, hp = eq.hypocenter || {};
    return { kind: 'quake', id: m.id, time: eq.time || m.time, place: hp.name || '調査中', mag: hp.magnitude >= 0 ? hp.magnitude : null, depth: hp.depth, max: eq.maxScale, kantoMax: mx, prefs, tsunami: TSUNAMI[eq.domesticTsunami] || '', tsunamiKey: eq.domesticTsunami };
  }
  if (m.code === 556 && !m.test && !m.cancelled) {
    const ar = (m.areas || []).filter(a => KANTO.includes(a.pref));
    if (!ar.length) return null;
    return { kind: 'eew', id: m.id, time: m.time, place: m.earthquake?.hypocenter?.name || '', prefs: [...new Set(ar.map(a => a.pref))] };
  }
  return null;
}
export function quakeHtml(e, lang = 'ja') {
  const q = QK[lang] || QK.ja, ts = (TSUNAMI_L[lang] && e.tsunamiKey && TSUNAMI_L[lang][e.tsunamiKey]) || e.tsunami || '';
  if (e.kind === 'eew') return `<b class="qk-t">${q.eew}</b><p class="qk-big">${q.eewBig}</p><p>${e.prefs.join('・')}${e.place ? ` ／ ${q.hypo}: ${e.place}` : ''}</p>`;
  return `<b class="qk-t">${q.info} ${fmt(e.time)}${q.around}</b><div class="qk-row"><span class="qk-n"><small>${q.kantoMax}</small>${scaleLabel(e.kantoMax)}</span><span class="qk-n"><small>${q.allMax}</small>${scaleLabel(e.max)}</span></div>
    <p class="qk-big">${q.hypo}: ${e.place}${e.mag != null ? `　M${e.mag}` : ''}${e.depth > 0 ? `　${q.depth}${e.depth}km` : ''}</p><p>${e.prefs.join('・')} ${q.obs}</p><p>${ts}</p>`;
}
export const demoQuake = () => ({ kind: 'quake', id: 'demo', time: new Date().toISOString(), place: '千葉県東方沖(デモ)', mag: 5.8, depth: 40, max: 50, kantoMax: 40, prefs: ['千葉県', '東京都', '茨城県'], tsunami: TSUNAMI.None, tsunamiKey: 'None' });

// ---- 天気(気象庁 東京地方) ----
export async function loadWeather() {
  const j = await (await fetch('https://www.jma.go.jp/bosai/forecast/data/forecast/130000.json')).json();
  const ts = j[0].timeSeries, a = ts[0].areas[0], pops = ts[1].areas[0].pops || [], temps = ts[2].areas[0].temps || [];
  const num = x => (x === '' || x == null ? null : x);
  return { text: (a.weathers[0] || '').replace(/[\s　]+/g, ' '), code: a.weatherCodes[0], pop: num(pops.find(Boolean)), max: num(temps[1]) || num(temps[0]), min: num(temps[0]) };
}

// ---- デモデータ ----
export function demoData(kind) {
  const lines = {}; for (const l of LINES) lines[l.id] = { s: 'normal', t: '現在、平常どおり運転しています。', te: 'Operating normally.' };
  const put = (id, o) => { if (lines[id]) lines[id] = o; };
  if (kind === 'delay' || kind === 'quake') {
    put('jr-yamanote', { s: 'delay', t: '人身事故の影響で、一部列車に遅れが出ています。', te: 'Delays due to a passenger accident.', c: '人身事故', n: 11, run: 30, mx: 15 });
    put('jr-chuo-rapid', { s: 'delay', t: '6本の列車に遅れが出ています(最大約9分)。', te: '6 trains are delayed.', u: 1, n: 6, run: 24, mx: 9 });
    put('tm-tozai', { s: 'delay', t: '車両点検の影響で、一部列車に遅れが出ています。', te: 'Delays due to vehicle inspection.' });
  }
  if (kind === 'suspend' || kind === 'quake') {
    put('jr-saikyo', { s: 'suspended', t: '信号トラブルのため、一部区間で運転を見合わせています。', te: 'Service suspended on a section due to a signal problem.', r: '池袋〜大宮間' });
    put('seibu-ikebukuro', { s: 'suspended', t: '人身事故の影響で、運転を見合わせています。', te: 'Suspended due to a passenger accident.' });
  }
  return { ok: true, demo: true, updatedAt: new Date().toISOString(), sources: ['demo'], lines };
}

// ---- 関東の主要都市の天気(気象庁 府県予報) ----
export const CITIES = [
  { n: '東京', c: '130000', lat: 35.69, lon: 139.69, side: 'l' }, { n: '横浜', c: '140000', lat: 35.44, lon: 139.64, side: 'l' },
  { n: 'さいたま', c: '110000', lat: 35.86, lon: 139.65, side: 'l' }, { n: '千葉', c: '120000', lat: 35.61, lon: 140.12, side: 'r' },
  { n: '水戸', c: '080000', lat: 36.34, lon: 140.45, side: 'r' }, { n: '宇都宮', c: '090000', lat: 36.57, lon: 139.88, side: 'r' },
  { n: '前橋', c: '100000', lat: 36.39, lon: 139.06, side: 'l' },
];
const jd = t => String(t).slice(0, 10);   // 日付(JST)
const jh = t => +String(t).slice(11, 13);
const flat = s => (s || '').replace(/[\s\u3000]+/g, ' ');
// 気象庁の予報JSONから、今日・明日・週間を取り出す(最高/最低気温、降水確率つき)
export function parseForecast(j) {
  const sh = j[0].timeSeries, wk = j[1]?.timeSeries || [];
  const dates = sh[0].timeDefines.map(jd), A = sh[0].areas[0];
  const popBy = {}; const P = sh[1]?.areas?.[0];
  (P?.pops || []).forEach((v, i) => { const d = jd(sh[1].timeDefines[i]); if (v !== '') popBy[d] = Math.max(popBy[d] ?? 0, +v); });
  const tmin = {}, tmax = {}; const T = sh[2]?.areas?.[0];
  (T?.temps || []).forEach((v, i) => { const t = sh[2].timeDefines[i], d = jd(t); if (v === '') return; (jh(t) < 9 ? tmin : tmax)[d] = v; });
  const days = dates.map((d, i) => ({ d, code: A.weatherCodes[i], text: flat(A.weathers[i]), pop: popBy[d] ?? null, min: tmin[d] ?? null, max: tmax[d] ?? null }));
  const week = [];
  if (wk[0]) {
    const w0 = wk[0], w1 = wk[1], wa = w0.areas[0], ta = w1?.areas?.[0];
    w0.timeDefines.forEach((t, i) => {
      const d = jd(t), ex = days.find(x => x.d === d);
      const mn = ta?.tempsMin?.[i], mx = ta?.tempsMax?.[i];
      week.push({ d, code: ex?.code || wa.weatherCodes[i], pop: ex?.pop ?? (wa.pops?.[i] !== '' && wa.pops?.[i] != null ? +wa.pops[i] : null), min: (mn !== '' && mn != null) ? mn : ex?.min ?? null, max: (mx !== '' && mx != null) ? mx : ex?.max ?? null });
    });
  }
  const today = days[0]; if (today && !week.some(x => x.d === today.d)) week.unshift({ d: today.d, code: today.code, pop: today.pop, min: today.min, max: today.max });
  return { days, week };
}
// 気象庁の警報・注意報の見出し(都県ごと)。発表がなければ空
const PREF = [['東京都', '130000'], ['神奈川県', '140000'], ['埼玉県', '110000'], ['千葉県', '120000'], ['茨城県', '080000'], ['栃木県', '090000'], ['群馬県', '100000']];
export async function loadWarnings() {
  const r = await Promise.all(PREF.map(async ([n, c]) => {
    try {
      const j = await (await fetch(`https://www.jma.go.jp/bosai/warning/data/warning/${c}.json`, { cache: 'no-store' })).json();
      // 発表中・継続中の警報/注意報が実際にある県だけ。「解除します」だけの見出しや、古い発表は出さない
      const active = (j.areaTypes || []).some(t => (t.areas || []).some(a => (a.warnings || []).some(w => w.code && ['発表', '継続'].includes(w.status))));
      const age = Date.now() - new Date(j.reportDatetime).getTime();
      const text = flat(j.headlineText || '');
      const ok = active && text && !/^[^。]*を解除します。?$/.test(text) && age < 36 * 3600e3;
      return { n, text: ok ? text : '', at: j.reportDatetime };
    }
    catch { return { n, text: '', at: null, ng: true }; }
  }));
  return r;
}
export async function loadCities() {
  return Promise.all(CITIES.map(async c => {
    try {
      const j = await (await fetch(`https://www.jma.go.jp/bosai/forecast/data/forecast/${c.c}.json`)).json();
      const ts = j[0].timeSeries, a = ts[0].areas[0], temps = (ts[2]?.areas?.[0]?.temps) || [];
      let f = null; try { f = parseForecast(j); } catch (e) { console.warn('forecast parse', e); }
      return { ...c, text: flat(a.weathers[0] || ''), code: a.weatherCodes[0], max: temps[1] || temps[0] || null, f };
    } catch { return { ...c, text: '', code: null, max: null, f: null }; }
  }));
}
// 関東の簡略図(正確な地図ではありません)
const OUT = [[138.5,36.4],[138.7,36.9],[139.4,37.0],[139.9,37.1],[140.3,36.95],[140.6,36.6],[140.85,36.2],[140.75,35.8],[140.85,35.7],[140.4,35.5],[140.35,35.15],[139.9,34.9],[139.8,35.15],[139.8,35.4],[140.05,35.55],[139.9,35.65],[139.8,35.65],[139.7,35.55],[139.65,35.3],[139.7,35.15],[139.55,35.2],[139.15,35.15],[139.1,35.4],[138.95,35.45],[138.7,35.5],[138.6,35.8],[138.5,36.1]];
export const proj = (lon, lat) => [(lon - 138.3) * 130 + 26, (37.2 - lat) * 160];
export const outlinePath = () => 'M' + OUT.map(([x, y]) => proj(x, y).map(v => v.toFixed(1)).join(',')).join('L') + 'Z';

// ---- 時間別予報(Open-Meteo、キー不要・非商用・CC BY 4.0) ----
// 関東7都市を1リクエストで取得。失敗したら呼び出し側で既存表示を維持する
export function parseHourly(j, cities = CITIES) {
  const arr = Array.isArray(j) ? j : [j];
  return cities.map((c, i) => {
    const h = arr[i]?.hourly; if (!h?.time) return { ...c, hours: [] };
    const hours = h.time.map((t, k) => ({ t, temp: h.temperature_2m?.[k] ?? null, pop: h.precipitation_probability?.[k] ?? null, code: h.weather_code?.[k] ?? null }));
    return { ...c, hours };
  });
}
export async function loadHourly() {
  const lat = CITIES.map(c => c.lat).join(','), lon = CITIES.map(c => c.lon).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,precipitation_probability,weather_code&timezone=Asia%2FTokyo&forecast_days=2`;
  const r = await fetch(url); if (!r.ok) throw new Error('open-meteo ' + r.status);
  return parseHourly(await r.json());
}

// ---- この先1時間の雨の強さ(Yahoo!気象情報API、Cloudflare Workersプロキシ経由) ----
// Client IDは第三者が参照できる場所に記載できないため、WorkerのSecretに置く。
// サイト側はWorkerのURLだけを持つ(プレースホルダの間は取得しない)。
// 手順: docs/YAHOO_RAIN_WORKER.md
// 規約: クレジット表記必須・キャッシュ保存禁止(毎回取得し、保存しない)
export const RAIN_WORKER_URL = 'https://tokyo-trains-rain.susukiling5.workers.dev';
export const rainReady = () => !!RAIN_WORKER_URL && RAIN_WORKER_URL !== 'RAIN_WORKER_URL_PLACEHOLDER';
export function parseRain(j) {
  const w = j?.Feature?.[0]?.Property?.WeatherList?.Weather;
  if (!Array.isArray(w)) return null;
  return w.map(x => ({ type: x.Type, date: String(x.Date || ''), rain: x.Rainfall == null ? null : +x.Rainfall }))
    .filter(x => x.rain != null && !isNaN(x.rain));
}
export async function loadRain(city) {
  if (!rainReady() || !city) return null;
  // 座標はWorker側の許可リストで引く。ブラウザからは都市コードだけ送る
  const r = await fetch(`${RAIN_WORKER_URL}?city=${encodeURIComponent(city.c)}`, { cache: 'no-store' });
  if (!r.ok) throw new Error('rain worker ' + r.status);
  return parseRain(await r.json());
}
