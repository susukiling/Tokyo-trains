import { LINES, LINE_BY_ID, COMPANIES, GROUPS, companyName } from './lines.js';
import { IO } from './icons.js';
import * as SND from './sound.js';
import * as PUSH from './push.js';
import * as LA from './localads.js';
import { BOARD_LANGS, LANG_LABEL, HTML_LANG, STATUS_ICON, tr, statusLabel, boardText } from './i18n.js';
import * as FB from './firebase.js';
import { causeText } from './causes.js';
import { startQuake, quakeHtml, demoQuake, demoData, loadCities, loadWarnings, loadHourly, loadRain, rainReady, CITIES } from './extras.js';
import { symbolSvg } from './symbols.js';
import { s2t } from './zhtw.js';
import { EXTRA } from './langs.js';
import * as AI from './ai.js';
import { indexNet, search as routeSearch, norm as stNorm, minPerStop } from './route.js';
import { createDuration } from './duration.js';
import { registerLang } from './i18n.js';
import { FARE_URL } from './config.js';
import { officialUrl } from './officialurls.js';
import * as RM from './remote.js';
import { indexFare, fare } from './jrfare.js';
import { registerCauses, CAUSES, sentence } from './causes.js';
import { zhConv, lineName, companyLabel } from './names.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const IC = {
  star:'M12 17.3l-6.2 3.7 1.6-7L2 9.2l7.2-.6L12 2l2.8 6.6 7.2.6-5.4 4.8 1.6 7z',
  route:'M21.71 11.29l-9-9a.996.996 0 0 0-1.41 0l-9 9a.996.996 0 0 0 0 1.41l9 9c.39.39 1.02.39 1.41 0l9-9a.996.996 0 0 0 0-1.41zM14 14.5V12h-4v3H8v-4c0-.55.45-1 1-1h5V7.5l3.5 3.5-3.5 3.5z', close:'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z',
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
  help:'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.93 2.25z',
  google:'M21.35 11.1H12v2.9h5.35c-.5 2.4-2.5 3.7-5.35 3.7a5.9 5.9 0 110-11.8c1.5 0 2.8.55 3.8 1.45l2.1-2.1A9 9 0 1012 21c5.2 0 8.6-3.65 8.6-8.8 0-.4-.05-.8-.15-1.1z',
};
const icon = (n, cls = '') => IO[n] ? `<svg class="ic ${cls}" viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round" aria-hidden="true">${IO[n]}</svg>` : `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

// ---------- 状態 ----------
const S = {
  lang: store.get('lang', 'ja'), view: 'home', desktop: false, group: (g => GROUPS[g] ? g : 'jr')(store.get('group', 'jr')),
  tab: 'list', only: false, q: '', sel: null,
  data: null, fetchedOk: true, user: null, favs: new Set(store.get('favs', [])),
  demo: store.get('demo', 'off'), rtab: 'search', rt: { from: '', to: '' }, rtOpt: { mode: 'best', via: '', stay: 60, timeMode: 'dep', arr: '', viaDep: '', ...store.get('rtOpt', {}) }, net: null, myroutes: store.get('myroutes', []), draft: [], showUnann: store.get('showUnann', true), aiText: store.get('aiText', false), blangs: loadBlangs(), quakeOn: store.get('quakeOn', true), cities: null, hourly: null, rain: null, wxCity: store.get('wxCity', '東京'),
  boardGroup: 'all', boardStyle: 'panel', boardIdx: 0, boardLang: 0, boardPlay: true, boardTick: 0,
};
let boardTimer = 0;
const loadKinds = () => { try { return { delay: true, ad: true, weather: true, news: true, furi: true, ...JSON.parse(localStorage.getItem('bkinds') || '{}') }; } catch { return { delay: true, ad: true, weather: true, news: true }; } };
S.kinds = loadKinds(); S.ads = [];
const DATA_URL = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/delay.json';
const BOARD_MS = 9000;

const t = k => tr(S.lang, k);
// ルート検索・マイルート・天気のUI文言(日本語/English/中文/한국어)。
// 駅名・路線名はローマ字併記まで(中国語・韓国語表記は作らない)。
const U = {
  ja: { route:'ルート検索', myroute:'マイルート', weather:'天気', loadingStations:'駅のデータを読み込み中…', noStationData:'駅のデータがまだありません(取得後に使えます)。',
    fromPh:'出発駅', toPh:'到着駅', swap:'入れ替え', timeSpec:'時刻指定', dep:'出発', arr:'到着', arrWish:'到着希望', depTime:'出発時刻', blankNote:'空欄なら所要時間のみ',
    options:'オプション', viaPrefix:'経由', search:'検索', rtNote:'乗換え回数と駅数が少ない経路を探します。所要時間は駅数からの目安です。同じ名前の駅は乗換えできるとみなします。急行・快速の停車パターンと直通列車も考慮します。',
    stationAirport:'駅/空港', moreLines:'他{0}路線', myCreate:'マイルートを作る(路線を選ぶ)', myNamePh:'名前(例: 通勤)', name:'名前', line:'路線', addLine:'路線を追加', save:'保存',
    myEmpty:'まだありません。「ルート検索」の結果から保存するか、下で路線を選んで作れます。', searchThis:'この区間を検索', del:'削除', remove:'外す', saveMy:'マイルートに保存', myDefault:'マイルート',
    mode_best:'最適な経路', mode_transfers:'乗換回数が少ない', mode_walk:'徒歩が少ない', mode_wheelchair:'車椅子対応', mode_cheap:'料金が安い', mode_fast:'最も到着が早い', mode_simple:'わかりやすい経路', mode_slow:'ゆっくり乗り換え',
    sub_wheelchair:'ゆっくり歩く前提で計算', sub_simple:'乗換えが少なく、主要路線を通る', sub_slow:'乗換えに約10分の余裕を見る',
    note_walk:'徒歩連絡の距離(OpenStreetMapで事前計算)が少ない経路を優先しています。データが無い区間は推定です。', note_wheelchair:'徒歩速度を落として計算し、乗換えが少ない経路を優先しています。エレベーターや段差の有無は保証できないため、各駅でご確認ください。', walkInfo:'徒歩 約{0}分・{1}m', walkTransfer:'徒歩連絡 約{0}分・{1}m', walkEst:'徒歩連絡 約{0}分(推定)', walkLabel:'徒歩', walkSub:'約{0}分、{1} m', walkSubEst:'約{0}分（推定）',
    note_slow:'乗換え1回あたり約10分の余裕を見て所要時間・到着目安を計算しています。', cheapNote:'この区間は運賃が計算できないため、最適な経路を表示しています。',
    rtOptions:'経路オプション', close:'閉じる', viaTitle:'途中でご飯(経由駅)', viaStation:'経由駅', viaPh:'例: 池袋(空欄なら経由なし)', viaDep:'経由駅を出発', stay:'滞在時間', stayMin:'約{0}分',
    viaNote:'経由駅で降りて、滞在後に続きの経路を表示します。「経由駅を出発」を入れると、ご飯のあとの再出発時刻を固定できます(滞在時間より優先)。',
    departure:'出発', transfer:'乗換え', wait:'待ち約{0}分', transferMins:'乗り換え 約{0}分', transferBreak:'乗り換え 約{0}分（徒歩{1}分＋待ち{2}分）', transferTotal:'乗り換え合計 約{0}分', stopsMin:'{0}駅・約{1}分', expressStops:'通過駅あり・停車駅のみ表示', throughTrain:'直通（乗り換えなし）', showMid:'途中{0}駅を表示', hideMid:'途中駅を隠す', arrival:'到着', midAria:'途中{0}駅を表示・非表示',
    suspended:'運転見合わせ', delayMax:'最大約{0}分の遅れ', delayUnknown:'遅れあり(遅れ時間は未公表)', delayWord:'遅れ',
    specDep:'出発指定', nextTrain:'次の電車', stayEst:'滞在後の目安', noDepData:'発時刻データなし', arrCalc:'到着希望から逆算', viaDepCalc:'経由駅出発から逆算', viaDepSpec:'経由駅出発指定',
    duration:'所要', about:'約', min:'分', depSuffix:'発', arrSuffix:'着', arrEst:'{0}・到着は目安', noDepText:'発時刻は時刻表データ未対応', durationOnly:'所要時間のみ表示しています',
    stopsTransfers:'{0}駅 ・ 乗換え{1}回', delayIncl:'遅れ込み 約{0}分', gmaps:'Googleマップで開く', badgeNext:'次の電車 {0}発', badgeDep:'{0}発',
    noteNone:'この出発駅・路線は時刻表データ未対応のため、発時刻は表示していません。所要時間は時刻表・駅間距離からの目安です。', notePlan:'発時刻は指定時刻または出発駅の時刻表(次の電車)に基づきます。所要時間は時刻表の実測時間を優先し、無い区間は駅間距離から推定しています。',
    notFound:'経路が見つかりませんでした。駅名を候補から選んでください({0}はデータにありません)。', legTitle:'{0}区間目 {1} → {2}', affected:'影響あり', altRoute:'迂回ルート(影響のある路線を避ける)',
    altNone:'影響のある路線を避けた迂回ルートは見つかりませんでした。', stayAt:'{0}で約{1}分滞在', stayTimes:'({0}着 → {1}発の目安)', total:'合計 約{0}分(滞在約{1}分込み・目安)',
    timeNoteArr:'{0}着の希望から逆算した出発目安です(所要時間は時刻表・駅間距離からの目安です)。', timeNoteArrStay:'{0}着の希望から、滞在約{1}分込みで逆算した出発目安です(所要時間は時刻表・駅間距離からの目安です)。',
    viaDepEarly:'経由駅の出発時刻が、到着目安より前になっています。時刻を見直してください。', viaDepLate:'経由駅を{0}に出発すると、到着は約{1}で希望時刻を過ぎる目安です。',
    boundFor:'{0}行', depFrom:'{0}発', weekday:'平日', holiday:'土休日', diaNote:'{0}ダイヤ・祝日は未判定',
    fare:'運賃', fareLoading:'運賃: 取得中、または未対応です。', fareNASection:'運賃: この区間は未対応です。', fareAdult:'大人 きっぷ {0}円 / IC {1}円', fareCross:'運賃: 運賃データのない会社を含むため未対応です。', fareNote:'各社運賃の合算です。連絡割引等により実際と異なる場合があります。', fareDiscount:'東京メトロ⇔都営 連絡割引 −{0}円', fareTicketOnly:'大人 きっぷ {0}円',
    fareNoJr:'運賃: JRの運賃データが未設定です。', fareNA:'運賃: この区間は未対応です(101km以上など)。', fareJr:'JR東日本・大人・2026/3改定後 きっぷ {0}円', fareIc:' / IC {0}円', fareSpecial:'(特定運賃)',
    warnings:'気象警報・注意報', todayTomorrow:'今日と明日', weekly:'週間天気', wxLoading:'天気を読み込み中です…', wxSource:'出典: 気象庁。今日の気温は、夕方以降は発表されません。',
    kantoWx:'関東の天気', kantoTT:'関東の天気 ・ 今日と明日', kantoWeekly:'関東の週間天気(上: 最高気温 / 下: 最低気温 ℃)', today:'今日', tomorrow:'明日', pop:'降水確率', minMax:'最低/最高', sourceJma:'出典: 気象庁',
    tokyoHigh:'最高{0}℃' },
  en: { route:'Route search', myroute:'My routes', weather:'Weather', loadingStations:'Loading station data…', noStationData:'Station data is not available yet.',
    fromPh:'From station', toPh:'To station', swap:'Swap', timeSpec:'Time', dep:'Depart', arr:'Arrive', arrWish:'Arrive by', depTime:'Departure time', blankNote:'Leave blank for duration only',
    options:'Options', viaPrefix:'Via', search:'Search', rtNote:'Finds a route with few transfers and stops. Times are estimated from the number of stops. Stations with the same name are treated as transferable. Express stopping patterns and through services are considered.',
    stationAirport:'Stations', moreLines:'+{0} more lines', myCreate:'Create a route (choose lines)', myNamePh:'Name (e.g. Commute)', name:'Name', line:'Line', addLine:'Add line', save:'Save',
    myEmpty:'None yet. Save from a route search result, or build one below.', searchThis:'Search this section', del:'Delete', remove:'Remove', saveMy:'Save to My routes', myDefault:'My route',
    mode_best:'Best route', mode_transfers:'Fewest transfers', mode_walk:'Less walking', mode_wheelchair:'Wheelchair accessible', mode_cheap:'Cheapest fare', mode_fast:'Earliest arrival', mode_simple:'Easy-to-understand route', mode_slow:'Relaxed transfers',
    sub_wheelchair:'Calculated at a slower walking pace', sub_simple:'Few transfers, major lines', sub_slow:'Allow about 10 min per transfer',
    note_walk:'Routes with less walking between stations (precomputed from OpenStreetMap) are preferred. Sections without data are estimates.', note_wheelchair:'Calculated at a slower walking speed, preferring fewer transfers. Elevators and steps cannot be guaranteed; please check at each station.', walkInfo:'Walk ~{0} min · {1} m', walkTransfer:'Walk ~{0} min · {1} m', walkEst:'Walk ~{0} min (estimate)', walkLabel:'Walk', walkSub:'~{0} min, {1} m', walkSubEst:'~{0} min (estimate)',
    note_slow:'Duration and arrival are estimated allowing about 10 minutes per transfer.', cheapNote:'Fares cannot be calculated for this section, so the best route is shown.',
    rtOptions:'Route options', close:'Close', viaTitle:'Stop over for a meal (via station)', viaStation:'Via station', viaPh:'e.g. Ikebukuro (blank = no stopover)', viaDep:'Leave via station at', stay:'Stay', stayMin:'About {0} min',
    viaNote:'Get off at the via station and continue after your stay. Setting a departure time from the via station fixes the restart time (takes priority over stay length).',
    departure:'Depart', transfer:'Transfer', wait:'Wait ~{0} min', transferMins:'Transfer ~{0} min', transferBreak:'Transfer ~{0} min (walk {1} + wait {2})', transferTotal:'Transfers total ~{0} min', stopsMin:'{0} stops · ~{1} min', expressStops:'Skips some stations · stops only', throughTrain:'Through service (no transfer)', showMid:'Show {0} stops', hideMid:'Hide stops', arrival:'Arrive', midAria:'Show or hide {0} intermediate stops',
    suspended:'Suspended', delayMax:'Delays up to ~{0} min', delayUnknown:'Delayed (delay time not announced)', delayWord:'Delayed',
    specDep:'Specified departure', nextTrain:'Next train', stayEst:'Estimate after stay', noDepData:'No departure data', arrCalc:'Back-calculated from arrival', viaDepCalc:'Back-calculated from via departure', viaDepSpec:'Specified via departure',
    duration:'Duration', about:'~', min:'min', depSuffix:' dep', arrSuffix:' arr', arrEst:'{0} · arrival is an estimate', noDepText:'No timetable data for departure time', durationOnly:'Showing duration only',
    stopsTransfers:'{0} stops · {1} transfers', delayIncl:'~{0} min incl. delay', gmaps:'Open in Google Maps', badgeNext:'Next train {0}', badgeDep:'Dep {0}',
    noteNone:'No timetable data for this station/line, so no departure time is shown. Duration is estimated from timetables and station distances.', notePlan:'Departure is based on the specified time or the station timetable (next train). Duration uses timetable running times where available, otherwise station-distance estimates.',
    notFound:'No route found. Please choose station names from the suggestions ({0} not in the data).', legTitle:'Leg {0}: {1} → {2}', affected:'affected', altRoute:'Detour (avoiding affected lines)',
    altNone:'No detour avoiding the affected lines was found.', stayAt:'Stay about {1} min at {0}', stayTimes:'(arr {0} → dep {1}, estimate)', total:'Total ~{0} min (incl. ~{1} min stay, estimate)',
    timeNoteArr:'Departure estimate back-calculated from your {0} arrival (duration from timetables / station distances).', timeNoteArrStay:'Departure estimate back-calculated from your {0} arrival including a ~{1} min stay (duration from timetables / station distances).',
    viaDepEarly:'The via-station departure is before the estimated arrival. Please check the times.', viaDepLate:'Leaving the via station at {0} gives an estimated arrival of {1}, past your desired time.',
    boundFor:'for {0}', depFrom:'from {0}', weekday:'Weekday', holiday:'Weekend/holiday', diaNote:'{0} timetable · holidays not judged',
    fare:'Fare', fareLoading:'Fare: loading or not supported.', fareNASection:'Fare: not supported for this section.', fareAdult:'Adult: ticket ¥{0} / IC ¥{1}', fareCross:'Fare: not supported (includes an operator without fare data).', fareNote:'Sum of each operator\u2019s fare. May differ from the actual fare due to transfer discounts, etc.', fareDiscount:'Tokyo Metro \u21d4 Toei transfer discount \u2212¥{0}', fareTicketOnly:'Adult: ticket ¥{0}',
    fareNoJr:'Fare: JR fare data is not set.', fareNA:'Fare: not supported for this section (e.g. over 101 km).', fareJr:'JR East, adult, after Mar 2026 revision: ticket ¥{0}', fareIc:' / IC ¥{0}', fareSpecial:' (special fare)',
    warnings:'Weather warnings / advisories', todayTomorrow:'Today & tomorrow', weekly:'Weekly forecast', wxLoading:'Loading weather…', wxSource:'Source: Japan Meteorological Agency. Today\u2019s temperatures are not announced after the evening.',
    kantoWx:'Kanto weather', kantoTT:'Kanto weather · Today & tomorrow', kantoWeekly:'Kanto weekly forecast (top: high / bottom: low °C)', today:'Today', tomorrow:'Tomorrow', pop:'Rain %', minMax:'Low/High', sourceJma:'Source: JMA',
    tokyoHigh:'High {0}°C' },
  zh: { route:'路线搜索', myroute:'我的路线', weather:'天气', loadingStations:'正在加载车站数据…', noStationData:'车站数据尚未就绪。',
    fromPh:'出发站', toPh:'到达站', swap:'交换', timeSpec:'时间指定', dep:'出发', arr:'到达', arrWish:'希望到达', depTime:'出发时间', blankNote:'留空则只显示所需时间',
    options:'选项', viaPrefix:'经由', search:'搜索', rtNote:'查找换乘次数和站数较少的路线。所需时间按站数估算。同名车站视为可换乘。考虑快车停靠模式和直通列车。',
    stationAirport:'车站', moreLines:'另有{0}条线路', myCreate:'创建我的路线（选择线路）', myNamePh:'名称（例：通勤）', name:'名称', line:'线路', addLine:'添加线路', save:'保存',
    myEmpty:'尚无路线。可从路线搜索结果保存，或在下方选择线路创建。', searchThis:'搜索此区间', del:'删除', remove:'移除', saveMy:'保存到我的路线', myDefault:'我的路线',
    mode_best:'最佳路线', mode_transfers:'换乘最少', mode_walk:'步行较少', mode_wheelchair:'无障碍（轮椅）', mode_cheap:'票价便宜', mode_fast:'最早到达', mode_simple:'易懂路线', mode_slow:'从容换乘',
    sub_wheelchair:'按较慢步行速度计算', sub_simple:'换乘少，走主要线路', sub_slow:'每次换乘预留约10分钟',
    note_walk:'优先选择站间步行距离（用 OpenStreetMap 预先计算）较少的路线。无数据区间为估算。', note_wheelchair:'按较慢的步行速度计算，优先换乘较少的路线。电梯和台阶情况无法保证，请在各站确认。', walkInfo:'步行约{0}分钟・{1}m', walkTransfer:'步行换乘约{0}分钟・{1}m', walkEst:'步行换乘约{0}分钟（估算）', walkLabel:'步行', walkSub:'约{0}分钟、{1} m', walkSubEst:'约{0}分钟（估算）',
    note_slow:'按每次换乘预留约10分钟计算所需时间和到达估算。', cheapNote:'此区间无法计算票价，显示最佳路线。',
    rtOptions:'路线选项', close:'关闭', viaTitle:'中途吃饭（经由站）', viaStation:'经由站', viaPh:'例：池袋（留空则不经由）', viaDep:'从经由站出发', stay:'停留时间', stayMin:'约{0}分钟',
    viaNote:'在经由站下车，停留后继续显示后续路线。填写「从经由站出发」可固定再出发时间（优先于停留时间）。',
    departure:'出发', transfer:'换乘', wait:'等待约{0}分钟', transferMins:'换乘约{0}分钟', transferBreak:'换乘约{0}分钟（步行{1}分钟＋等待{2}分钟）', transferTotal:'换乘合计约{0}分钟', stopsMin:'{0}站・约{1}分钟', expressStops:'有通过站・仅显示停靠站', throughTrain:'直通（无需换乘）', showMid:'显示中间{0}站', hideMid:'隐藏中间站', arrival:'到达', midAria:'显示或隐藏中间{0}站',
    suspended:'暂停运行', delayMax:'最长约延误{0}分钟', delayUnknown:'有延误（延误时间未公布）', delayWord:'延误',
    specDep:'指定出发', nextTrain:'下一班车', stayEst:'停留后估算', noDepData:'无出发时刻数据', arrCalc:'按希望到达倒推', viaDepCalc:'按经由站出发倒推', viaDepSpec:'指定经由站出发',
    duration:'所需时间', about:'约', min:'分钟', depSuffix:'出发', arrSuffix:'到达', arrEst:'{0}・到达为估算', noDepText:'无时刻表数据，无法显示出发时刻', durationOnly:'仅显示所需时间',
    stopsTransfers:'{0}站 ・ 换乘{1}次', delayIncl:'含延误约{0}分钟', gmaps:'在 Google 地图中打开', badgeNext:'下一班 {0}出发', badgeDep:'{0}出发',
    noteNone:'该出发站・线路暂无时刻表数据，不显示出发时刻。所需时间根据时刻表和站间距离估算。', notePlan:'出发时刻基于指定时间或出发站时刻表（下一班车）。所需时间优先使用时刻表实际运行时间，无数据区间按站间距离估算。',
    notFound:'未找到路线。请从候选里选择站名（{0}不在数据中）。', legTitle:'第{0}段 {1} → {2}', affected:'受影响', altRoute:'绕行路线（避开受影响线路）',
    altNone:'未找到避开受影响线路的绕行路线。', stayAt:'在{0}停留约{1}分钟', stayTimes:'（{0}到达 → {1}出发，估算）', total:'合计约{0}分钟（含停留约{1}分钟，估算）',
    timeNoteArr:'按{0}到达的希望倒推的出发估算（所需时间根据时刻表・站间距离估算）。', timeNoteArrStay:'按{0}到达的希望、含约{1}分钟停留倒推的出发估算（所需时间根据时刻表・站间距离估算）。',
    viaDepEarly:'经由站出发时刻早于到达估算，请检查时间。', viaDepLate:'若{0}从经由站出发，预计约{1}到达，超过希望时刻。',
    boundFor:'开往{0}', depFrom:'{0}出发', weekday:'平日', holiday:'周末/节假日', diaNote:'{0}时刻表・节假日未判定',
    fare:'票价', fareLoading:'票价：加载中或暂不支持。', fareNASection:'票价：此区间暂不支持。', fareAdult:'成人 车票 {0}日元 / IC {1}日元', fareCross:'票价：包含无票价数据的公司，暂不支持。', fareNote:'为各公司票价的合计。因联程优惠等，可能与实际票价不同。', fareDiscount:'东京地铁⇔都营 联程优惠 −{0}日元', fareTicketOnly:'成人 车票 {0}日元',
    fareNoJr:'票价：JR票价数据未设置。', fareNA:'票价：此区间暂不支持（101km以上等）。', fareJr:'JR东日本・成人・2026年3月修订后 车票 {0}日元', fareIc:' / IC {0}日元', fareSpecial:'（特定票价）',
    warnings:'气象警报・注意报', todayTomorrow:'今天和明天', weekly:'一周天气', wxLoading:'正在加载天气…', wxSource:'来源：日本气象厅。今天的气温在傍晚以后不再发布。',
    kantoWx:'关东天气', kantoTT:'关东天气 ・ 今天和明天', kantoWeekly:'关东一周天气（上：最高气温 / 下：最低气温 ℃）', today:'今天', tomorrow:'明天', pop:'降水概率', minMax:'最低/最高', sourceJma:'来源：日本气象厅',
    tokyoHigh:'最高{0}℃' },
  ko: { route:'경로 검색', myroute:'내 경로', weather:'날씨', loadingStations:'역 데이터를 불러오는 중…', noStationData:'역 데이터가 아직 없습니다.',
    fromPh:'출발역', toPh:'도착역', swap:'바꾸기', timeSpec:'시간 지정', dep:'출발', arr:'도착', arrWish:'도착 희망', depTime:'출발 시간', blankNote:'비우면 소요 시간만 표시',
    options:'옵션', viaPrefix:'경유', search:'검색', rtNote:'환승 횟수와 역 수가 적은 경로를 찾습니다. 소요 시간은 역 수 기준의 추정치입니다. 같은 이름의 역은 환승 가능한 것으로 봅니다. 급행 정차 패턴과 직통 열차도 고려합니다.',
    stationAirport:'역', moreLines:'외 {0}개 노선', myCreate:'내 경로 만들기(노선 선택)', myNamePh:'이름(예: 통근)', name:'이름', line:'노선', addLine:'노선 추가', save:'저장',
    myEmpty:'아직 없습니다. 경로 검색 결과에서 저장하거나 아래에서 노선을 골라 만들 수 있습니다.', searchThis:'이 구간 검색', del:'삭제', remove:'제거', saveMy:'내 경로에 저장', myDefault:'내 경로',
    mode_best:'최적 경로', mode_transfers:'환승 최소', mode_walk:'도보 적게', mode_wheelchair:'휠체어 대응', mode_cheap:'요금 저렴', mode_fast:'가장 빠른 도착', mode_simple:'알기 쉬운 경로', mode_slow:'여유로운 환승',
    sub_wheelchair:'느린 도보 속도로 계산', sub_simple:'환승이 적고 주요 노선 경유', sub_slow:'환승마다 약 10분 여유',
    note_walk:'역 간 도보 거리(OpenStreetMap으로 사전 계산)가 적은 경로를 우선합니다. 데이터가 없는 구간은 추정입니다.', note_wheelchair:'도보 속도를 낮춰 계산하고 환승이 적은 경로를 우선합니다. 엘리베이터와 단차 유무는 보장할 수 없으니 각 역에서 확인해 주세요.', walkInfo:'도보 약 {0}분・{1}m', walkTransfer:'도보 환승 약 {0}분・{1}m', walkEst:'도보 환승 약 {0}분(추정)', walkLabel:'도보', walkSub:'약 {0}분, {1} m', walkSubEst:'약 {0}분(추정)',
    note_slow:'환승 1회당 약 10분의 여유를 보고 소요 시간·도착 추정을 계산합니다.', cheapNote:'이 구간은 요금을 계산할 수 없어 최적 경로를 표시합니다.',
    rtOptions:'경로 옵션', close:'닫기', viaTitle:'중간에 식사(경유역)', viaStation:'경유역', viaPh:'예: 이케부쿠로(비우면 경유 없음)', viaDep:'경유역 출발', stay:'체류 시간', stayMin:'약 {0}분',
    viaNote:'경유역에서 내려 체류한 뒤 이어지는 경로를 표시합니다. 「경유역 출발」을 넣으면 재출발 시간을 고정할 수 있습니다(체류 시간보다 우선).',
    departure:'출발', transfer:'환승', wait:'대기 약 {0}분', transferMins:'환승 약 {0}분', transferBreak:'환승 약 {0}분(도보 {1}분+대기 {2}분)', transferTotal:'환승 합계 약 {0}분', stopsMin:'{0}역・약 {1}분', expressStops:'통과역 있음・정차역만 표시', throughTrain:'직통（환승 없음）', showMid:'중간 {0}역 표시', hideMid:'중간역 숨기기', arrival:'도착', midAria:'중간 {0}역 표시·숨기기',
    suspended:'운행 중단', delayMax:'최대 약 {0}분 지연', delayUnknown:'지연 있음(지연 시간 미발표)', delayWord:'지연',
    specDep:'출발 지정', nextTrain:'다음 열차', stayEst:'체류 후 추정', noDepData:'출발 시각 데이터 없음', arrCalc:'도착 희망에서 역산', viaDepCalc:'경유역 출발에서 역산', viaDepSpec:'경유역 출발 지정',
    duration:'소요', about:'약 ', min:'분', depSuffix:' 출발', arrSuffix:' 도착', arrEst:'{0}・도착은 추정', noDepText:'시간표 데이터가 없어 출발 시각을 표시할 수 없음', durationOnly:'소요 시간만 표시 중',
    stopsTransfers:'{0}역 ・ 환승 {1}회', delayIncl:'지연 포함 약 {0}분', gmaps:'Google 지도에서 열기', badgeNext:'다음 열차 {0} 출발', badgeDep:'{0} 출발',
    noteNone:'이 출발역·노선은 시간표 데이터가 없어 출발 시각을 표시하지 않습니다. 소요 시간은 시간표·역간 거리 기준 추정입니다.', notePlan:'출발 시각은 지정 시간 또는 출발역 시간표(다음 열차) 기준입니다. 소요 시간은 시간표 실측을 우선하고, 없는 구간은 역간 거리로 추정합니다.',
    notFound:'경로를 찾지 못했습니다. 역명을 후보에서 선택해 주세요({0}은(는) 데이터에 없습니다).', legTitle:'{0}구간 {1} → {2}', affected:'영향 있음', altRoute:'우회 경로(영향 있는 노선 회피)',
    altNone:'영향 있는 노선을 피한 우회 경로를 찾지 못했습니다.', stayAt:'{0}에서 약 {1}분 체류', stayTimes:'({0} 도착 → {1} 출발 추정)', total:'합계 약 {0}분(체류 약 {1}분 포함・추정)',
    timeNoteArr:'{0} 도착 희망에서 역산한 출발 추정입니다(소요 시간은 시간표·역간 거리 기준 추정).', timeNoteArrStay:'{0} 도착 희망에서 체류 약 {1}분을 포함해 역산한 출발 추정입니다(소요 시간은 시간표·역간 거리 기준 추정).',
    viaDepEarly:'경유역 출발 시간이 도착 추정보다 빠릅니다. 시간을 확인해 주세요.', viaDepLate:'경유역을 {0}에 출발하면 도착은 약 {1}로 희망 시간을 넘을 추정입니다.',
    boundFor:'{0}행', depFrom:'{0} 출발', weekday:'평일', holiday:'토·휴일', diaNote:'{0} 시간표・공휴일 미판정',
    fare:'요금', fareLoading:'요금: 불러오는 중이거나 미지원입니다.', fareNASection:'요금: 이 구간은 미지원입니다.', fareAdult:'성인 승차권 {0}엔 / IC {1}엔', fareCross:'요금: 요금 데이터가 없는 회사를 포함해 미지원입니다.', fareNote:'각 회사 요금의 합계입니다. 연락 할인 등으로 실제와 다를 수 있습니다.', fareDiscount:'도쿄 메트로⇔도에이 연락 할인 −{0}엔', fareTicketOnly:'성인 승차권 {0}엔',
    fareNoJr:'요금: JR 요금 데이터가 설정되지 않았습니다.', fareNA:'요금: 이 구간은 미지원입니다(101km 이상 등).', fareJr:'JR 동일본・성인・2026년 3월 개정 후 승차권 {0}엔', fareIc:' / IC {0}엔', fareSpecial:'(특정 요금)',
    warnings:'기상 경보・주의보', todayTomorrow:'오늘과 내일', weekly:'주간 날씨', wxLoading:'날씨를 불러오는 중…', wxSource:'출처: 일본 기상청. 오늘 기온은 저녁 이후에는 발표되지 않습니다.',
    kantoWx:'간토 날씨', kantoTT:'간토 날씨 ・ 오늘과 내일', kantoWeekly:'간토 주간 날씨(위: 최고 기온 / 아래: 최저 기온 ℃)', today:'오늘', tomorrow:'내일', pop:'강수 확률', minMax:'최저/최고', sourceJma:'출처: 일본 기상청',
    tokyoHigh:'최고 {0}℃' },
};
// 全画面共通の追加辞書(ホーム・運行情報・走行位置・駅表示・設定・モーダル・通知)
const U2 = {
  ja: { trains:'走行位置', officialInfo:'公式の運行情報', officialNoData:'この路線は、このアプリでは情報を取得できていません。公式でご確認ください。',
    officialJrLine:'この路線の公式運行情報(JR東日本)', officialJrList:'JR東日本 運行情報一覧', keiseiInfo:'京成電鉄の運行情報',
    keiseiNote:'京成電鉄は、ODPTに運行情報データがありません。公式Xの投稿を表示します(X公式の埋め込み。表示するとXのスクリプトを読み込みます)。',
    xShow:'公式Xの投稿を表示', xHide:'投稿を閉じる', xOpen:'Xで開く', keiseiOfficial:'京成電鉄 公式の運行情報', officialOf:'{0} 公式の運行情報',
    unannNote:'原因:公式未発表(列車の位置情報から遅れを判定しています)', furiTitle:'振替輸送のお知らせ', furiSrc:'出典: 各社の運行情報', furiSrcStaff:'、駅係員の設定',
    newsTitle:'お知らせ ・ 運転見合わせと気象情報', aiSummary:'AI要約', aiNote:'AI要約(誤りを含む場合があります)。出典: ', gsearch:'Google検索', srcJmaG:'出典: 気象庁、Google検索',
    wxInfoTag:'気象情報 {0}', issuedAt:'({0}日{1}発表)', furiDoing:'{0}では、振替輸送を実施しています。詳しくは各社の案内をご確認ください。', suspDoing:'{0}は運転を見合わせています。',
    bPrev:'前へ', bPlay:'再生/一時停止', bNext:'次へ', bFull:'全画面', bSound:'通知音', bSoundTitle:'通知音のオン・オフ', bVads:'動画広告', bVadsTitle:'動画広告(この端末のみ)',
    bPip:'ピクチャーインピクチャー', bPipTitle:'小窓で表示', bRemote:'リモコン', bRemoteTitle:'リモコン・広告', linesCount:'{0}路線',
    trainsLoading:'走行位置を読み込み中…', netLoading:'路線のデータを読み込み中…', posNone:'いま表示できる走行位置がありません(データの取得後に出ます)。',
    trainsCount:'{0}本が走行中。', asOf:'{0} 時点', trainsNote2:'(1分ごとに更新。最大5分ほど遅れて反映されます)',
    trainsNote:'丸い印が列車です。「+5分」は遅れ。位置データを公開している会社(JR東日本・都営・横浜市営・京王・東武・京急)の路線だけ出ます。京急は遅れの分数は出ません。直通運転や支線は、この路線の駅だけを表示します。',
    orient:'向き', vert:'縦', horiz:'横', inner:'内回り', outer:'外回り', boundSide:'{0}方面', sideTop:'上', sideBottom:'下', sideLeft:'左', sideRight:'右', delayPlus:'+{0}分', trainCount:'{0}本',
    theme:'画面の明るさ', themeAuto:'自動', themeLight:'ライト', themeDark:'ダーク', on:'オン', off:'オフ', fsMode:'全画面表示', fsNormal:'通常', fsIos:'iOS対応版', fsModeNote:'iPhone・iPadのホーム画面アプリで全画面ボタンが効かないときは「iOS対応版」にしてください',
    demoMode:'デモモード(ダミーデータで表示を確認)', demoReal:'実データ', demoDelay:'遅延', demoSuspend:'運転見合わせ', demoNormal:'全線平常', demoQuake:'地震',
    quakeAuto:'地震情報の自動表示(関東・震度3以上)', unannShow:'鉄道会社が発表していない遅延も表示',
    unannShowNote:'列車の位置データだけで判定した遅延(原因は「公式未発表」。位置データを公開している会社のみ)',
    boardLangs:'駅表示の言語(下段・上段は常に日本語)', boardLangsNote:'オンの言語が順番に切り替わります。▲▼で順番を変更', mt:'機械翻訳', moveUp:'上へ', moveDown:'下へ',
    aiCause:'AI翻訳で原因文を補う', aiCauseNote:'辞書にない案内文だけを、下段の言語へAIが翻訳(誤訳の可能性あり・「AI」と表示)',
    aiAddLang:'好きな言語を追加(AI)', langName:'言語名', add:'追加', aiAddNote:'固定文言をAIがまとめて翻訳し、この端末に保存します',
    aiOffTitle:'AI翻訳(Firebase AI Logic)', aiOffNote:'Firebaseを設定すると、好きな言語の追加と、案内文のAI翻訳が使えます',
    vadsSet:'動画広告(この端末のみ)', vadsSetNote:'音あり・30秒まで・表示期間を設定できます。他の端末とは同期されません', open:'開く',
    soundSet:'通知音', soundSetNote:'地震・警報・注意報・運転見合わせが出たときに鳴ります(画面を一度タップすると有効になります)', soundOnOff:'オン/オフ', soundTest:'テスト再生',
    remoteSet:'駅表示のリモコンと広告画像', remoteSetNote:'別の端末から操作するコード・QR、全画面に出す広告画像の追加と削除',
    credit:'運行情報: 公共交通オープンデータセンター(東京都交通局・横浜市交通局・首都圏新都市鉄道・東京メトロ・JR東日本ほか) / 地震情報: P2P地震情報 / 天気: 気象庁 / 営業キロ・駅名データ: ',
    creditLink:'きっぷナビ', creditTail:'(JR時刻表を参照)',
    pushTitle:'プッシュ通知(アプリを閉じていても届きます)',
    pushNote:'地震(関東・震度3以上)、気象警報・注意報(関東)、登録した路線の遅延・運転見合わせをお知らせします。iPhone・iPadは「ホーム画面に追加」したアプリから使えます。',
    pushOn:'通知をオンにする', pushOff:'通知をオフにする', pushQuake:'地震', pushWarn:'警報・注意報', pushDelay:'登録路線の遅延',
    pushLines:'通知を出す路線(ここで登録した路線だけ)', pushNone:'まだ登録していません', pushAddLine:'路線を追加',
    pushTestLocal:'この端末で表示テスト', pushTestServer:'サーバーから送るテスト', pushServerNote:'サーバーからのテストは、最大1〜2分ほどで届きます。',
    pushShown:'この端末に通知を出しました。表示されない場合は、端末の通知設定を確認してください。', pushSent:'送信を依頼しました。1〜2分ほどで届きます。',
    soundOffAlert:'通知音がオフです。先にオンにしてください。', soundFailAlert:'音を出せません。画面をもう一度タップしてから押してください。',
    pipIos:'iPhone・iPadでは、この小窓表示は使えません。iPadの「Split View / Slide Over」をお使いください。', pipPrep:'準備中です。もう一度押してください。', pipPrepWait:'準備中です。数秒後にもう一度押してください。',
    pipFail:'iPhone・iPadでは、この小窓表示(ピクチャーインピクチャー)は使えません。iOSの制限で、動画以外の画面は小窓にできないためです。\n代わりに、iPadの「Split View / Slide Over」(画面を分けて別のアプリと並べる機能)をお使いください。\nPCのChrome・Edgeでは使える場合があります。\n',
    pipNoSupport:'このブラウザは小窓表示に対応していません。', pipOpenFail:'小窓を開けませんでした: ', fbNotSet:'Firebaseが未設定です。',
    aiTranslating:'AIが「{0}」に翻訳しています…', aiAdded:'「{0}」を追加しました(AI翻訳)', aiAddFail:'追加できませんでした。Firebase AI Logic の設定と言語名を確認してください。',
    vadsNote1:'この端末のブラウザにだけ保存されます。', vadsNote1b:'他の端末やリモコンとは同期されません。ブラウザのデータを消すと無くなります。表示するのは、駅表示を開いたこの端末です。',
    vadsLimits:'{0}秒まで・{1}MBまで・mp4(H.264)がおすすめ。音ありで再生します(画面を一度タップしたあと)。', vadsPeriod:'表示の期間(空欄なら常に表示)',
    vadsNone:'まだありません', vadsAdd:'動画を追加', vadsSec:'{0}秒', vadsNoPeriod:'期間なし', vadsOutPeriod:' (いまは期間外)', vadsOnly:'この端末のみ', vadsDelConfirm:'この動画を削除しますか?', adding:'追加中…',
    remoteTitle:'リモコン', remoteNote:'別の端末で下のQRを読み取るか、リモコンのページでコードを入力します。', remoteNewCode:'新しいコードにする',
    adsTitle:'広告画像', adsNote:'全画面の表示に、遅延・天気と一緒に切り替えて出ます。画像は自動で縮小します。', adsAdd:'画像を追加',
    qrFail:'(QRを作れませんでした。URLかコードを使ってください)', fbConnFail:'Firebaseに接続できません。',
    codeConfirm:'今のコードは使えなくなります。よろしいですか?', reloadNote:'ページを再読み込みしてから、もう一度開いてください。', extNote:'※運行情報・ニュースの本文は日本語のまま表示される場合があります。' },
  en: { trains:'Train positions', officialInfo:'Official service information', officialNoData:'This app cannot obtain information for this line. Please check the official source.',
    officialJrLine:'Official information for this line (JR East)', officialJrList:'JR East service information list', keiseiInfo:'Keisei Electric Railway information',
    keiseiNote:'Keisei does not provide service data via ODPT. Showing posts from its official X account (official X embed; loading it loads X scripts).',
    xShow:'Show official X posts', xHide:'Hide posts', xOpen:'Open in X', keiseiOfficial:'Keisei official service information', officialOf:'{0} official service information',
    unannNote:'Cause: not officially announced yet (delay estimated from train positions)', furiTitle:'Transfer transport notice', furiSrc:'Source: operator service information', furiSrcStaff:', station staff settings',
    newsTitle:'Notices · Suspensions and weather', aiSummary:'AI summary', aiNote:'AI summary (may contain errors). Source: ', gsearch:'Google Search', srcJmaG:'Source: JMA, Google Search',
    wxInfoTag:'Weather {0}', issuedAt:'(issued {1} on day {0})', furiDoing:'Transfer transport is in effect on the {0}. Please check operator announcements for details.', suspDoing:'Services on the {0} are suspended.',
    bPrev:'Previous', bPlay:'Play / pause', bNext:'Next', bFull:'Fullscreen', bSound:'Notification sound', bSoundTitle:'Toggle notification sound', bVads:'Video ads', bVadsTitle:'Video ads (this device only)',
    bPip:'Picture in picture', bPipTitle:'Show in a small window', bRemote:'Remote', bRemoteTitle:'Remote and ads', linesCount:'{0} lines',
    trainsLoading:'Loading train positions…', netLoading:'Loading line data…', posNone:'No train positions to show right now (they appear once data is fetched).',
    trainsCount:'{0} trains running. ', asOf:'As of {0}', trainsNote2:' (updated every minute; may lag by up to about 5 minutes)',
    trainsNote:'The round marks are trains. "+5 min" is the delay. Only lines of operators that publish position data (JR East, Toei, Yokohama Municipal, Keio, Tobu, Keikyu) are shown. Keikyu does not show delay minutes. Through services and branches show only this line\u2019s stations.',
    orient:'Orientation', vert:'Vertical', horiz:'Horizontal', inner:'Inner loop', outer:'Outer loop', boundSide:'for {0}', sideTop:'Top', sideBottom:'Bottom', sideLeft:'Left', sideRight:'Right', delayPlus:'+{0} min', trainCount:'{0} trains',
    theme:'Appearance', themeAuto:'Auto', themeLight:'Light', themeDark:'Dark', on:'On', off:'Off', fsMode:'Fullscreen', fsNormal:'Standard', fsIos:'iOS mode', fsModeNote:'If the fullscreen button does not work in the home-screen app on iPhone/iPad, switch to iOS mode',
    demoMode:'Demo mode (check display with dummy data)', demoReal:'Real data', demoDelay:'Delay', demoSuspend:'Suspended', demoNormal:'All normal', demoQuake:'Earthquake',
    quakeAuto:'Show earthquake info automatically (Kanto, intensity 3+)', unannShow:'Also show delays not announced by operators',
    unannShowNote:'Delays judged from train position data only (cause shown as "not officially announced"; only operators publishing position data)',
    boardLangs:'Station board languages (lower row; upper row always Japanese)', boardLangsNote:'Enabled languages cycle in order. Use ▲▼ to reorder', mt:'Machine translation', moveUp:'Move up', moveDown:'Move down',
    aiCause:'Fill in cause text with AI translation', aiCauseNote:'Only notices not in the dictionary are AI-translated into the lower-row language (may mistranslate; marked "AI")',
    aiAddLang:'Add a language you like (AI)', langName:'Language name', add:'Add', aiAddNote:'AI translates the fixed phrases and saves them on this device',
    aiOffTitle:'AI translation (Firebase AI Logic)', aiOffNote:'With Firebase configured, you can add languages and AI-translate notices',
    vadsSet:'Video ads (this device only)', vadsSetNote:'With sound, up to 30 seconds, display period can be set. Not synced with other devices', open:'Open',
    soundSet:'Notification sound', soundSetNote:'Sounds for earthquakes, warnings, advisories and suspensions (tap the screen once to enable)', soundOnOff:'On / Off', soundTest:'Test playback',
    remoteSet:'Station board remote and ad images', remoteSetNote:'Code and QR to control from another device; add/remove ad images shown fullscreen',
    credit:'Service information: Public Transportation Open Data Center (Tokyo Metropolitan Bureau of Transportation, Yokohama City Transportation Bureau, Metropolitan Intercity Railway, Tokyo Metro, JR East, etc.) / Earthquakes: P2P Earthquake Information / Weather: JMA / Operating km and station data: ',
    creditLink:'Kippu Navi', creditTail:' (based on the JR timetable)',
    pushTitle:'Push notifications (arrive even when the app is closed)',
    pushNote:'Notifies earthquakes (Kanto, intensity 3+), weather warnings/advisories (Kanto), and delays/suspensions on registered lines. On iPhone/iPad, use the app added to the Home Screen.',
    pushOn:'Turn notifications on', pushOff:'Turn notifications off', pushQuake:'Earthquakes', pushWarn:'Warnings / advisories', pushDelay:'Delays on registered lines',
    pushLines:'Lines to notify (only lines registered here)', pushNone:'None registered yet', pushAddLine:'Add line',
    pushTestLocal:'Display test on this device', pushTestServer:'Test sent from server', pushServerNote:'The server test arrives within about 1–2 minutes.',
    pushShown:'Sent a notification to this device. If it does not appear, check the device notification settings.', pushSent:'Requested sending. It arrives within about 1–2 minutes.',
    soundOffAlert:'The notification sound is off. Turn it on first.', soundFailAlert:'Cannot play sound. Tap the screen again, then press.',
    pipIos:'This small-window display cannot be used on iPhone/iPad. Use iPad Split View / Slide Over.', pipPrep:'Preparing. Press again.', pipPrepWait:'Preparing. Press again in a few seconds.',
    pipFail:'This small-window display (picture in picture) cannot be used on iPhone/iPad, due to iOS restrictions.\nInstead, use iPad Split View / Slide Over.\nIt may work in Chrome/Edge on PC.\n',
    pipNoSupport:'This browser does not support the small-window display.', pipOpenFail:'Could not open the small window: ', fbNotSet:'Firebase is not configured.',
    aiTranslating:'AI is translating into "{0}"…', aiAdded:'Added "{0}" (AI translation)', aiAddFail:'Could not add it. Check the Firebase AI Logic settings and the language name.',
    vadsNote1:'Saved only in this device\u2019s browser. ', vadsNote1b:'Not synced with other devices or the remote. Clearing browser data deletes them. They are shown on this device when the station board is open.',
    vadsLimits:'Up to {0} seconds, {1} MB; mp4 (H.264) recommended. Plays with sound (after tapping the screen once).', vadsPeriod:'Display period (blank = always)',
    vadsNone:'None yet', vadsAdd:'Add video', vadsSec:'{0} sec', vadsNoPeriod:'No period', vadsOutPeriod:' (outside period now)', vadsOnly:'This device only', vadsDelConfirm:'Delete this video?', adding:'Adding…',
    remoteTitle:'Remote', remoteNote:'Scan the QR below with another device, or enter the code on the remote page.', remoteNewCode:'Use a new code',
    adsTitle:'Ad images', adsNote:'Shown in rotation with delays and weather on the fullscreen display. Images are resized automatically.', adsAdd:'Add image',
    qrFail:'(Could not create the QR. Use the URL or code.)', fbConnFail:'Cannot connect to Firebase.',
    codeConfirm:'The current code will stop working. OK?', reloadNote:'Reload the page, then open it again.', extNote:'Note: service information and news text may remain in Japanese.' },
  zh: { trains:'列车位置', officialInfo:'官方运行信息', officialNoData:'本应用无法获取此线路的信息，请查看官方信息。',
    officialJrLine:'此线路的官方运行信息（JR东日本）', officialJrList:'JR东日本 运行信息一览', keiseiInfo:'京成电铁运行信息',
    keiseiNote:'京成电铁在ODPT上没有运行信息数据。显示其官方X的帖子（X官方嵌入，显示时会加载X的脚本）。',
    xShow:'显示官方X帖子', xHide:'关闭帖子', xOpen:'在X中打开', keiseiOfficial:'京成电铁 官方运行信息', officialOf:'{0} 官方运行信息',
    unannNote:'原因：官方尚未发布（根据列车位置判定延误）', furiTitle:'换乘运输通知', furiSrc:'来源：各公司运行信息', furiSrcStaff:'、车站工作人员设置',
    newsTitle:'通知 ・ 暂停运行与气象信息', aiSummary:'AI摘要', aiNote:'AI摘要（可能有误）。来源：', gsearch:'Google搜索', srcJmaG:'来源：日本气象厅、Google搜索',
    wxInfoTag:'气象信息 {0}', issuedAt:'（{0}日{1}发布）', furiDoing:'{0}正在实施换乘运输，详情请查看各公司公告。', suspDoing:'{0}暂停运行。',
    bPrev:'上一页', bPlay:'播放/暂停', bNext:'下一页', bFull:'全屏', bSound:'通知音', bSoundTitle:'通知音开关', bVads:'视频广告', bVadsTitle:'视频广告（仅此设备）',
    bPip:'画中画', bPipTitle:'小窗显示', bRemote:'遥控器', bRemoteTitle:'遥控器・广告', linesCount:'{0}条线路',
    trainsLoading:'正在加载列车位置…', netLoading:'正在加载线路数据…', posNone:'目前没有可显示的列车位置（获取数据后显示）。',
    trainsCount:'{0}列运行中。', asOf:'截至{0}', trainsNote2:'（每分钟更新，最多延迟约5分钟反映）',
    trainsNote:'圆点标记是列车。「+5分钟」是延误。仅显示公开位置数据的公司（JR东日本・都营・横滨市营・京王・东武・京急）的线路。京急不显示延误分钟。直通运行和支线只显示本线路的车站。',
    orient:'方向', vert:'纵向', horiz:'横向', inner:'内环', outer:'外环', boundSide:'开往{0}', sideTop:'上', sideBottom:'下', sideLeft:'左', sideRight:'右', delayPlus:'+{0}分钟', trainCount:'{0}列',
    theme:'画面明暗', themeAuto:'自动', themeLight:'浅色', themeDark:'深色', on:'开', off:'关', fsMode:'全屏显示', fsNormal:'标准', fsIos:'iOS模式', fsModeNote:'在iPhone/iPad主屏幕应用中全屏按钮无效时，请切换到iOS模式',
    demoMode:'演示模式（用虚拟数据确认显示）', demoReal:'真实数据', demoDelay:'延误', demoSuspend:'暂停运行', demoNormal:'全线正常', demoQuake:'地震',
    quakeAuto:'自动显示地震信息（关东・震度3以上）', unannShow:'也显示铁路公司未发布的延误',
    unannShowNote:'仅根据列车位置数据判定的延误（原因显示为「官方未发布」，仅限公开位置数据的公司）',
    boardLangs:'车站显示语言（下段・上段始终为日语）', boardLangsNote:'开启的语言依次切换。用▲▼更改顺序', mt:'机器翻译', moveUp:'上移', moveDown:'下移',
    aiCause:'用AI翻译补充原因文', aiCauseNote:'仅将词典中没有的公告文用AI翻译成下段语言（可能误译，标示「AI」）',
    aiAddLang:'添加喜欢的语言（AI）', langName:'语言名', add:'添加', aiAddNote:'AI批量翻译固定文言并保存在此设备',
    aiOffTitle:'AI翻译（Firebase AI Logic）', aiOffNote:'设置Firebase后，可添加喜欢的语言并AI翻译公告文',
    vadsSet:'视频广告（仅此设备）', vadsSetNote:'有声音・最长30秒・可设置显示期间。不与其他设备同步', open:'打开',
    soundSet:'通知音', soundSetNote:'地震・警报・注意报・暂停运行时响起（点按一次画面后生效）', soundOnOff:'开/关', soundTest:'测试播放',
    remoteSet:'车站显示遥控器与广告图片', remoteSetNote:'从其他设备操作的代码・二维码，全屏显示的广告图片添加与删除',
    credit:'运行信息：公共交通开放数据中心（东京都交通局・横滨市交通局・首都圈新都市铁道・东京地铁・JR东日本等）/ 地震信息：P2P地震信息 / 天气：日本气象厅 / 营业公里・站名数据：',
    creditLink:'きっぷナビ', creditTail:'（参照JR时刻表）',
    pushTitle:'推送通知（关闭应用也能收到）',
    pushNote:'通知地震（关东・震度3以上）、气象警报・注意报（关东）、已注册线路的延误・暂停运行。iPhone・iPad请使用「添加到主屏幕」的应用。',
    pushOn:'开启通知', pushOff:'关闭通知', pushQuake:'地震', pushWarn:'警报・注意报', pushDelay:'注册线路延误',
    pushLines:'发送通知的线路（仅此处注册的线路）', pushNone:'尚未注册', pushAddLine:'添加线路',
    pushTestLocal:'在此设备显示测试', pushTestServer:'从服务器发送测试', pushServerNote:'服务器测试最多约1～2分钟送达。',
    pushShown:'已在此设备显示通知。如未显示，请确认设备通知设置。', pushSent:'已请求发送，约1～2分钟送达。',
    soundOffAlert:'通知音已关闭，请先开启。', soundFailAlert:'无法播放声音。请再点按一次画面后按下。',
    pipIos:'iPhone・iPad无法使用此小窗显示，请使用iPad的「分屏 / 侧拉」。', pipPrep:'准备中，请再按一次。', pipPrepWait:'准备中，请几秒后再按一次。',
    pipFail:'iPhone・iPad无法使用此小窗显示（画中画），因iOS限制，非视频画面不能小窗化。\n请改用iPad的「分屏 / 侧拉」。\nPC的Chrome・Edge可能可用。\n',
    pipNoSupport:'此浏览器不支持小窗显示。', pipOpenFail:'无法打开小窗：', fbNotSet:'Firebase未设置。',
    aiTranslating:'AI正在翻译为「{0}」…', aiAdded:'已添加「{0}」（AI翻译）', aiAddFail:'无法添加，请确认Firebase AI Logic设置和语言名。',
    vadsNote1:'仅保存在此设备的浏览器中。', vadsNote1b:'不与其他设备或遥控器同步。清除浏览器数据会消失。在打开车站显示的此设备上显示。',
    vadsLimits:'最长{0}秒・{1}MB・推荐mp4（H.264）。有声音播放（点按一次画面后）。', vadsPeriod:'显示期间（留空则始终显示）',
    vadsNone:'尚无', vadsAdd:'添加视频', vadsSec:'{0}秒', vadsNoPeriod:'无期间', vadsOutPeriod:'（目前不在期间内）', vadsOnly:'仅此设备', vadsDelConfirm:'删除此视频吗？', adding:'添加中…',
    remoteTitle:'遥控器', remoteNote:'用其他设备扫描下方二维码，或在遥控器页面输入代码。', remoteNewCode:'换新代码',
    adsTitle:'广告图片', adsNote:'在全屏显示中与延误・天气轮流显示。图片自动缩小。', adsAdd:'添加图片',
    qrFail:'（无法生成二维码，请使用URL或代码）', fbConnFail:'无法连接Firebase。',
    codeConfirm:'当前代码将失效，可以吗？', reloadNote:'请重新加载页面后再打开。', extNote:'※运行信息・新闻正文可能仍以日语显示。' },
  ko: { trains:'열차 위치', officialInfo:'공식 운행 정보', officialNoData:'이 앱에서는 이 노선 정보를 가져올 수 없습니다. 공식 정보를 확인해 주세요.',
    officialJrLine:'이 노선의 공식 운행 정보(JR 동일본)', officialJrList:'JR 동일본 운행 정보 목록', keiseiInfo:'게이세이 전철 운행 정보',
    keiseiNote:'게이세이 전철은 ODPT에 운행 정보 데이터가 없습니다. 공식 X 게시물을 표시합니다(X 공식 임베드. 표시하면 X 스크립트를 불러옵니다).',
    xShow:'공식 X 게시물 표시', xHide:'게시물 닫기', xOpen:'X에서 열기', keiseiOfficial:'게이세이 전철 공식 운행 정보', officialOf:'{0} 공식 운행 정보',
    unannNote:'원인: 공식 미발표(열차 위치 정보로 지연 판정)', furiTitle:'대체 수송 안내', furiSrc:'출처: 각 회사 운행 정보', furiSrcStaff:', 역무원 설정',
    newsTitle:'안내 ・ 운행 중단과 기상 정보', aiSummary:'AI 요약', aiNote:'AI 요약(오류가 있을 수 있습니다). 출처: ', gsearch:'Google 검색', srcJmaG:'출처: 일본 기상청, Google 검색',
    wxInfoTag:'기상 정보 {0}', issuedAt:'({0}일 {1} 발표)', furiDoing:'{0}에서는 대체 수송을 실시하고 있습니다. 자세한 내용은 각 회사 안내를 확인해 주세요.', suspDoing:'{0} 운행을 중단하고 있습니다.',
    bPrev:'이전', bPlay:'재생/일시정지', bNext:'다음', bFull:'전체 화면', bSound:'알림음', bSoundTitle:'알림음 켜기/끄기', bVads:'동영상 광고', bVadsTitle:'동영상 광고(이 기기만)',
    bPip:'화면 속 화면', bPipTitle:'작은 창으로 표시', bRemote:'리모컨', bRemoteTitle:'리모컨・광고', linesCount:'{0}개 노선',
    trainsLoading:'열차 위치를 불러오는 중…', netLoading:'노선 데이터를 불러오는 중…', posNone:'지금 표시할 수 있는 열차 위치가 없습니다(데이터 취득 후 표시).',
    trainsCount:'{0}편 운행 중. ', asOf:'{0} 시점', trainsNote2:'(1분마다 업데이트. 최대 5분 정도 늦게 반영됩니다)',
    trainsNote:'둥근 표시가 열차입니다. 「+5분」은 지연입니다. 위치 데이터를 공개하는 회사(JR 동일본・도영・요코하마 시영・게이오・도부・게이큐)의 노선만 표시됩니다. 게이큐는 지연 분수가 나오지 않습니다. 직통 운행이나 지선은 이 노선의 역만 표시합니다.',
    orient:'방향', vert:'세로', horiz:'가로', inner:'내선 순환', outer:'외선 순환', boundSide:'{0} 방면', sideTop:'위', sideBottom:'아래', sideLeft:'왼쪽', sideRight:'오른쪽', delayPlus:'+{0}분', trainCount:'{0}편',
    theme:'화면 밝기', themeAuto:'자동', themeLight:'라이트', themeDark:'다크', on:'켜짐', off:'꺼짐', fsMode:'전체 화면', fsNormal:'일반', fsIos:'iOS 모드', fsModeNote:'iPhone/iPad 홈 화면 앱에서 전체 화면 버튼이 작동하지 않으면 iOS 모드로 바꿔 주세요',
    demoMode:'데모 모드(더미 데이터로 표시 확인)', demoReal:'실데이터', demoDelay:'지연', demoSuspend:'운행 중단', demoNormal:'전선 평상', demoQuake:'지진',
    quakeAuto:'지진 정보 자동 표시(간토・진도 3 이상)', unannShow:'철도 회사가 발표하지 않은 지연도 표시',
    unannShowNote:'열차 위치 데이터만으로 판정한 지연(원인은 「공식 미발표」. 위치 데이터를 공개하는 회사만)',
    boardLangs:'역 표시 언어(하단・상단은 항상 일본어)', boardLangsNote:'켜진 언어가 순서대로 바뀝니다. ▲▼로 순서 변경', mt:'기계 번역', moveUp:'위로', moveDown:'아래로',
    aiCause:'AI 번역으로 원인 문장 보완', aiCauseNote:'사전에 없는 안내문만 하단 언어로 AI가 번역(오역 가능성 있음・「AI」로 표시)',
    aiAddLang:'좋아하는 언어 추가(AI)', langName:'언어명', add:'추가', aiAddNote:'고정 문구를 AI가 한꺼번에 번역해 이 기기에 저장합니다',
    aiOffTitle:'AI 번역(Firebase AI Logic)', aiOffNote:'Firebase를 설정하면 좋아하는 언어 추가와 안내문 AI 번역을 쓸 수 있습니다',
    vadsSet:'동영상 광고(이 기기만)', vadsSetNote:'소리 있음・30초까지・표시 기간 설정 가능. 다른 기기와 동기화되지 않습니다', open:'열기',
    soundSet:'알림음', soundSetNote:'지진・경보・주의보・운행 중단이 나오면 울립니다(화면을 한 번 탭하면 유효)', soundOnOff:'켜기/끄기', soundTest:'테스트 재생',
    remoteSet:'역 표시 리모컨과 광고 이미지', remoteSetNote:'다른 기기에서 조작하는 코드・QR, 전체 화면에 나오는 광고 이미지 추가와 삭제',
    credit:'운행 정보: 공공교통 오픈데이터 센터(도쿄도 교통국・요코하마시 교통국・수도권 신도시 철도・도쿄 메트로・JR 동일본 등) / 지진 정보: P2P 지진 정보 / 날씨: 일본 기상청 / 영업 km・역명 데이터: ',
    creditLink:'きっぷナビ', creditTail:'(JR 시간표 참조)',
    pushTitle:'푸시 알림(앱을 닫아도 도착)',
    pushNote:'지진(간토・진도 3 이상), 기상 경보・주의보(간토), 등록한 노선의 지연・운행 중단을 알려줍니다. iPhone・iPad는 「홈 화면에 추가」한 앱에서 사용하세요.',
    pushOn:'알림 켜기', pushOff:'알림 끄기', pushQuake:'지진', pushWarn:'경보・주의보', pushDelay:'등록 노선 지연',
    pushLines:'알림을 보낼 노선(여기서 등록한 노선만)', pushNone:'아직 등록하지 않았습니다', pushAddLine:'노선 추가',
    pushTestLocal:'이 기기에서 표시 테스트', pushTestServer:'서버에서 보내는 테스트', pushServerNote:'서버 테스트는 최대 1~2분 정도면 도착합니다.',
    pushShown:'이 기기에 알림을 표시했습니다. 표시되지 않으면 기기 알림 설정을 확인해 주세요.', pushSent:'전송을 요청했습니다. 1~2분 정도면 도착합니다.',
    soundOffAlert:'알림음이 꺼져 있습니다. 먼저 켜 주세요.', soundFailAlert:'소리를 낼 수 없습니다. 화면을 다시 탭한 뒤 눌러 주세요.',
    pipIos:'iPhone・iPad에서는 이 작은 창 표시를 쓸 수 없습니다. iPad의 「Split View / Slide Over」를 사용하세요.', pipPrep:'준비 중입니다. 다시 눌러 주세요.', pipPrepWait:'준비 중입니다. 몇 초 후 다시 눌러 주세요.',
    pipFail:'iPhone・iPad에서는 이 작은 창 표시(화면 속 화면)를 쓸 수 없습니다. iOS 제한으로 동영상 외 화면은 작은 창으로 만들 수 없기 때문입니다.\n대신 iPad의 「Split View / Slide Over」를 사용하세요.\nPC Chrome・Edge에서는 쓸 수 있는 경우가 있습니다.\n',
    pipNoSupport:'이 브라우저는 작은 창 표시를 지원하지 않습니다.', pipOpenFail:'작은 창을 열 수 없었습니다: ', fbNotSet:'Firebase가 설정되지 않았습니다.',
    aiTranslating:'AI가 「{0}」로 번역 중…', aiAdded:'「{0}」를 추가했습니다(AI 번역)', aiAddFail:'추가할 수 없었습니다. Firebase AI Logic 설정과 언어명을 확인해 주세요.',
    vadsNote1:'이 기기의 브라우저에만 저장됩니다. ', vadsNote1b:'다른 기기나 리모컨과 동기화되지 않습니다. 브라우저 데이터를 지우면 없어집니다. 역 표시를 연 이 기기에서 표시됩니다.',
    vadsLimits:'{0}초까지・{1}MB까지・mp4(H.264) 권장. 소리 있게 재생합니다(화면을 한 번 탭한 뒤).', vadsPeriod:'표시 기간(비우면 항상 표시)',
    vadsNone:'아직 없습니다', vadsAdd:'동영상 추가', vadsSec:'{0}초', vadsNoPeriod:'기간 없음', vadsOutPeriod:' (지금은 기간 외)', vadsOnly:'이 기기만', vadsDelConfirm:'이 동영상을 삭제할까요?', adding:'추가 중…',
    remoteTitle:'리모컨', remoteNote:'다른 기기로 아래 QR을 읽거나, 리모컨 페이지에서 코드를 입력하세요.', remoteNewCode:'새 코드로 바꾸기',
    adsTitle:'광고 이미지', adsNote:'전체 화면 표시에 지연・날씨와 함께 번갈아 나옵니다. 이미지는 자동으로 축소합니다.', adsAdd:'이미지 추가',
    qrFail:'(QR을 만들 수 없었습니다. URL이나 코드를 사용하세요)', fbConnFail:'Firebase에 연결할 수 없습니다.',
    codeConfirm:'지금 코드는 쓸 수 없게 됩니다. 괜찮을까요?', reloadNote:'페이지를 다시 불러온 뒤 다시 열어 주세요.', extNote:'※운행 정보・뉴스 본문은 일본어 그대로 표시될 수 있습니다.' },
};
for (const k of Object.keys(U2)) Object.assign(U[k], U2[k]);
// 経路候補一覧・ヘルプの追加辞書
const U3 = {
  ja: { candTitle:'経路候補（{0}件）', candTap:'タップで詳細を表示', cheapest:'最安', fareNoData:'料金データなし', icFare:'IC {0}円', ticketFare:'きっぷ {0}円',
    delayMaybe:'遅延の可能性あり', delayMaybeLine:'{0}は遅延の可能性あり', transfersN:'乗換え{0}回', direct:'乗換えなし', help:'ヘルプ',
    helpHow:'使い方', helpHowBody:'「ルート検索」で出発駅と到着駅を入れて検索すると、行き方の候補が一覧で出ます。オプションで「乗換回数が少ない」「料金が安い」などの条件や、経由駅・時刻指定もできます。',
    helpCand:'候補の見方', helpCandBody:'各候補には所要時間・発着時刻の目安・料金・使う路線・乗換回数が出ます。料金が計算できる候補の中でいちばん安いものに「最安」が付きます。料金データがない候補はその旨を表示します。候補をタップすると、途中駅や乗換えの詳しい表示が出ます。',
    helpLang:'言語とテーマ', helpLangBody:'言語は設定から日本語・English・中文・한국어に切り替えられます。画面の明るさ（自動／ライト／ダーク）も設定で変えられます。',
    helpSrc:'データ出典', helpSrcBody:'運行情報・駅・路線などのデータは公共交通オープンデータセンター（ODPT）等を利用しています。天気は気象庁、運賃の計算にはきっぷナビのデータを利用しています。',
    helpEst:'料金・時刻は目安です', helpEstBody:'所要時間と到着時刻は時刻表の停車パターン（快速・急行・直通を含む）からの目安で、列車によって停車駅が違う場合があります。有料ライナー・特急は通常候補に入れていません。料金も計算できる範囲の目安です。実際の運行・料金は各社の案内でご確認ください。',
    helpDelay:'遅延表示の意味', helpDelayBody:'「遅延の可能性あり」は、リアルタイムの列車位置などと静的なデータ（時刻表・通常の運行）の差から遅れが見込まれる場合の表示です。鉄道会社が発表していない遅延も含むため、断定ではなく可能性として表示しています。' },
  en: { candTitle:'Route options ({0})', candTap:'Tap for details', cheapest:'Cheapest', fareNoData:'No fare data', icFare:'IC ¥{0}', ticketFare:'Ticket ¥{0}',
    delayMaybe:'Possible delay', delayMaybeLine:'Possible delay on {0}', transfersN:'{0} transfers', direct:'No transfers', help:'Help',
    helpHow:'How to use', helpHowBody:'Enter departure and arrival stations in Route search to see a list of route options. Options let you prefer fewer transfers or cheaper fares, and set a via station or time.',
    helpCand:'Reading the options', helpCandBody:'Each option shows duration, estimated departure/arrival, fare, lines used and transfers. The cheapest among options with fare data is marked. Options without fare data say so. Tap an option for intermediate stops and transfer details.',
    helpLang:'Language & theme', helpLangBody:'Switch language (Japanese / English / Chinese / Korean) in Settings. Screen brightness (Auto / Light / Dark) is also in Settings.',
    helpSrc:'Data sources', helpSrcBody:'Service, station and line data use the Public Transportation Open Data Center (ODPT) and others. Weather is from the Japan Meteorological Agency; fare calculation uses Kippu Navi data.',
    helpEst:'Fares & times are estimates', helpEstBody:'Duration and arrival are estimated from timetable stopping patterns (including express and through services); stops may differ by train. Paid liners and limited expresses are not included in normal options. Fares are estimates where calculable. Please check operator information for actual services and fares.',
    helpDelay:'About delay notices', helpDelayBody:'"Possible delay" means a delay is expected from differences between real-time train positions and static data (timetables / normal operation). It includes delays not announced by operators, so it is shown as a possibility, not a certainty.' },
  zh: { candTitle:'路线候选（{0}条）', candTap:'点击查看详情', cheapest:'最便宜', fareNoData:'无票价数据', icFare:'IC {0}日元', ticketFare:'车票 {0}日元',
    delayMaybe:'可能延误', delayMaybeLine:'{0}可能延误', transfersN:'换乘{0}次', direct:'无需换乘', help:'帮助',
    helpHow:'使用方法', helpHowBody:'在「路线搜索」输入出发站和到达站即可看到候选路线列表。选项中可选择换乘较少、票价便宜等条件，也可设置经由站和时间。',
    helpCand:'候选的看法', helpCandBody:'每条候选显示所需时间、出发/到达估算、票价、使用线路和换乘次数。有票价数据的候选中最便宜的会标为「最便宜」，无票价数据的会注明。点击候选可看中间站和换乘详情。',
    helpLang:'语言与主题', helpLangBody:'可在设置中切换日语・English・中文・한국어。画面明暗（自动／浅色／深色）也在设置中更改。',
    helpSrc:'数据来源', helpSrcBody:'运行信息・车站・线路等数据使用公共交通开放数据中心（ODPT）等。天气来自日本气象厅，票价计算使用きっぷナビ的数据。',
    helpEst:'票价・时间为估算', helpEstBody:'所需时间和到达时刻根据时刻表停靠模式（含快车与直通列车）估算，不同列车停靠站可能不同。收费列车与特急不纳入普通候选。票价也是可计算范围内的估算。实际运行和票价请以各公司公告为准。',
    helpDelay:'延误显示的含义', helpDelayBody:'「可能延误」表示根据实时列车位置等与静态数据（时刻表・通常运行）的差异预计会有延误。包含铁路公司未发布的延误，因此只显示为可能性而非确定。' },
  ko: { candTitle:'경로 후보({0}건)', candTap:'탭하면 상세 표시', cheapest:'최저가', fareNoData:'요금 데이터 없음', icFare:'IC {0}엔', ticketFare:'승차권 {0}엔',
    delayMaybe:'지연 가능성 있음', delayMaybeLine:'{0}은(는) 지연 가능성 있음', transfersN:'환승 {0}회', direct:'환승 없음', help:'도움말',
    helpHow:'사용 방법', helpHowBody:'「경로 검색」에서 출발역과 도착역을 입력하면 경로 후보 목록이 나옵니다. 옵션에서 환승 적게, 요금 저렴하게 등의 조건과 경유역·시간 지정도 가능합니다.',
    helpCand:'후보 보는 법', helpCandBody:'각 후보에는 소요 시간, 출발/도착 추정, 요금, 이용 노선, 환승 횟수가 표시됩니다. 요금 데이터가 있는 후보 중 가장 저렴한 것에 「최저가」가 붙고, 데이터가 없는 후보는 그 사실을 표시합니다. 후보를 탭하면 중간역과 환승 상세가 나옵니다.',
    helpLang:'언어와 테마', helpLangBody:'언어는 설정에서 일본어・English・中文・한국어로 바꿀 수 있습니다. 화면 밝기(자동/라이트/다크)도 설정에서 변경합니다.',
    helpSrc:'데이터 출처', helpSrcBody:'운행 정보・역・노선 등의 데이터는 공공교통 오픈데이터센터(ODPT) 등을 이용합니다. 날씨는 일본 기상청, 요금 계산에는 킷푸나비 데이터를 이용합니다.',
    helpEst:'요금・시간은 추정입니다', helpEstBody:'소요 시간과 도착 시각은 시간표 정차 패턴(급행·직통 포함) 기준의 추정이며 열차마다 정차역이 다를 수 있습니다. 유료 라이너·특급은 일반 후보에 넣지 않습니다. 요금도 계산 가능한 범위의 추정입니다. 실제 운행・요금은 각 회사 안내를 확인해 주세요.',
    helpDelay:'지연 표시의 의미', helpDelayBody:'「지연 가능성 있음」은 실시간 열차 위치 등과 정적 데이터(시간표・통상 운행)의 차이로 지연이 예상될 때의 표시입니다. 철도 회사가 발표하지 않은 지연도 포함하므로 단정이 아닌 가능성으로 표시합니다.' },
};
for (const k of Object.keys(U3)) Object.assign(U[k], U3[k]);

// 経路詳細画面・チュートリアルの追加辞書
const U4 = {
  ja: { backList:'候補一覧に戻る', tutTitle:'はじめに設定しましょう', tutStep:'{0} / {1}',
    tutLang:'言語', tutLangBody:'表示する言語を選んでください。あとから設定でも変えられます。',
    tutTheme:'画面の明るさ', tutThemeBody:'自動は端末の設定に合わせます。あとから設定でも変えられます。',
    tutMy:'マイルート登録', tutMyBody:'よく使う出発駅と到着駅を登録すると、あとで素早く検索できます。空欄のまま次へ進むとスキップできます。',
    tutMyInvalid:'駅名を確認してください。出発駅と到着駅の両方を入れるか、両方空欄でスキップしてください。',
    tutNotify:'通知', tutNotifyBody:'地震・気象警報・登録路線の遅延などを通知できます。オンにすると、ブラウザや端末の許可画面が出る場合があります。',
    tutNotifyNote:'通知の許可はブラウザ・端末の設定に従います。あとから設定でも変えられます。',
    tutHow:'使い方の要点', tutHowBody:'ルート検索では行き方の候補が一覧で出ます。候補をタップすると詳細画面に切り替わり、「候補一覧に戻る」で一覧に戻れます。「遅延の可能性あり」は、リアルタイム情報と通常のデータの差から遅れが見込まれる場合の表示です。',
    tutSkip:'スキップ', tutBack:'戻る', tutNext:'次へ', tutDone:'はじめる', tutReopen:'チュートリアル・初期設定' },
  en: { backList:'Back to options', tutTitle:'Let’s set things up', tutStep:'{0} / {1}',
    tutLang:'Language', tutLangBody:'Choose the display language. You can change it later in Settings.',
    tutTheme:'Screen brightness', tutThemeBody:'Auto follows your device setting. You can change it later in Settings.',
    tutMy:'Save a route', tutMyBody:'Save stations you use often for quick searches later. Leave both blank and tap Next to skip.',
    tutMyInvalid:'Check the station names. Enter both stations, or leave both blank to skip.',
    tutNotify:'Notifications', tutNotifyBody:'Get notified about earthquakes, weather warnings and delays on registered lines. Turning this on may show a browser or device permission prompt.',
    tutNotifyNote:'Notification permission follows your browser/device settings. You can change this later in Settings.',
    tutHow:'Key points', tutHowBody:'Route search shows a list of options. Tap one to switch to its detail screen, and use “Back to options” to return. “Possible delay” means a delay is expected from differences between real-time information and normal data.',
    tutSkip:'Skip', tutBack:'Back', tutNext:'Next', tutDone:'Get started', tutReopen:'Tutorial & initial setup' },
  zh: { backList:'返回候选列表', tutTitle:'先来做初始设置', tutStep:'{0} / {1}',
    tutLang:'语言', tutLangBody:'请选择显示语言。之后也可以在设置中更改。',
    tutTheme:'画面明暗', tutThemeBody:'自动会跟随设备设置。之后也可以在设置中更改。',
    tutMy:'注册我的路线', tutMyBody:'注册常用的出发站和到达站，之后可快速搜索。两项都留空并点下一步即可跳过。',
    tutMyInvalid:'请确认站名。请输入出发站和到达站，或两项都留空以跳过。',
    tutNotify:'通知', tutNotifyBody:'可通知地震、气象警报和已注册线路的延误等。开启时可能会出现浏览器或设备的许可画面。',
    tutNotifyNote:'通知许可遵循浏览器・设备设置。之后也可以在设置中更改。',
    tutHow:'使用要点', tutHowBody:'路线搜索会列出候选路线。点击候选会切换到详情画面，点「返回候选列表」可返回。「可能延误」表示根据实时信息与通常数据的差异预计会有延误。',
    tutSkip:'跳过', tutBack:'返回', tutNext:'下一步', tutDone:'开始使用', tutReopen:'教程・初始设置' },
  ko: { backList:'후보 목록으로 돌아가기', tutTitle:'처음 설정을 해 봅시다', tutStep:'{0} / {1}',
    tutLang:'언어', tutLangBody:'표시 언어를 선택해 주세요. 나중에 설정에서도 바꿀 수 있습니다.',
    tutTheme:'화면 밝기', tutThemeBody:'자동은 기기 설정을 따릅니다. 나중에 설정에서도 바꿀 수 있습니다.',
    tutMy:'내 경로 등록', tutMyBody:'자주 쓰는 출발역과 도착역을 등록하면 나중에 빠르게 검색할 수 있습니다. 둘 다 비우고 다음을 누르면 건너뜁니다.',
    tutMyInvalid:'역 이름을 확인해 주세요. 출발역과 도착역을 모두 입력하거나, 둘 다 비워 건너뛰세요.',
    tutNotify:'알림', tutNotifyBody:'지진・기상 경보・등록 노선 지연 등을 알릴 수 있습니다. 켜면 브라우저나 기기의 허용 화면이 나올 수 있습니다.',
    tutNotifyNote:'알림 허용은 브라우저・기기 설정을 따릅니다. 나중에 설정에서도 바꿀 수 있습니다.',
    tutHow:'사용 요점', tutHowBody:'경로 검색에서는 후보 목록이 나옵니다. 후보를 탭하면 상세 화면으로 바뀌고, 「후보 목록으로 돌아가기」로 돌아올 수 있습니다. 「지연 가능성 있음」은 실시간 정보와 통상 데이터의 차이로 지연이 예상될 때의 표시입니다.',
    tutSkip:'건너뛰기', tutBack:'뒤로', tutNext:'다음', tutDone:'시작하기', tutReopen:'튜토리얼・초기 설정' },
};
for (const k of Object.keys(U4)) Object.assign(U[k], U4[k]);

// 経由あり候補の全体表示(両区間+滞在)の追加辞書
const U5 = {
  ja: { viaTotal:'合計・滞在込み', viaBreak:'1区間目 約{0}分 ・ {1}で滞在約{2}分 ・ 2区間目 約{3}分',
    viaLegTimes:'1区間目 {0}発→{1}着 ・ 2区間目 {2}発→{3}着',
    viaOverall:'全体: {0}発 → {1}着 ・ 合計約{2}分(1区間目約{3}分+滞在約{4}分+2区間目約{5}分)',
    viaOverallNoTime:'全体: 合計約{0}分(1区間目約{1}分+滞在約{2}分+2区間目約{3}分)' },
  en: { viaTotal:'Total incl. stay', viaBreak:'Leg 1 ~{0} min · Stay ~{2} min at {1} · Leg 2 ~{3} min',
    viaLegTimes:'Leg 1 dep {0} → arr {1} · Leg 2 dep {2} → arr {3}',
    viaOverall:'Whole trip: dep {0} → arr {1} · Total ~{2} min (leg 1 ~{3} + stay ~{4} + leg 2 ~{5})',
    viaOverallNoTime:'Whole trip: Total ~{0} min (leg 1 ~{1} + stay ~{2} + leg 2 ~{3})' },
  zh: { viaTotal:'合计（含停留）', viaBreak:'第1段约{0}分钟 ・ 在{1}停留约{2}分钟 ・ 第2段约{3}分钟',
    viaLegTimes:'第1段 {0}出发→{1}到达 ・ 第2段 {2}出发→{3}到达',
    viaOverall:'全程：{0}出发 → {1}到达 ・ 合计约{2}分钟（第1段约{3}+停留约{4}+第2段约{5}）',
    viaOverallNoTime:'全程：合计约{0}分钟（第1段约{1}+停留约{2}+第2段约{3}）' },
  ko: { viaTotal:'합계・체류 포함', viaBreak:'1구간 약 {0}분 ・ {1}에서 체류 약 {2}분 ・ 2구간 약 {3}분',
    viaLegTimes:'1구간 {0} 출발→{1} 도착 ・ 2구간 {2} 출발→{3} 도착',
    viaOverall:'전체: {0} 출발 → {1} 도착 ・ 합계 약 {2}분(1구간 약 {3}+체류 약 {4}+2구간 약 {5})',
    viaOverallNoTime:'전체: 합계 약 {0}분(1구간 약 {1}+체류 약 {2}+2구간 약 {3})' },
};
for (const k of Object.keys(U5)) Object.assign(U[k], U5[k]);

// 次の電車まで待ちが長い候補の表示
const U6 = {
  ja: { longWait:'次の電車 {0}発・待ち約{1}', waitHM:'{0}時間{1}分', waitM:'{0}分' },
  en: { longWait:'Next train {0} · wait ~{1}', waitHM:'{0}h {1}m', waitM:'{0} min' },
  zh: { longWait:'下一班车 {0}出发・需等约{1}', waitHM:'{0}小时{1}分钟', waitM:'{0}分钟' },
  ko: { longWait:'다음 열차 {0} 출발・대기 약 {1}', waitHM:'{0}시간 {1}분', waitM:'{0}분' },
};
for (const k of Object.keys(U6)) Object.assign(U[k], U6[k]);

// 時間別予報(Open-Meteo)と雨の強さ(Yahoo!気象情報API)
const U7 = {
  ja: { hourly:'時間別予報(今日〜明日)', rainNext:'この先1時間の雨の強さ', rainNow:'いま {0}mm/h', rainMax:'最大 {0}mm/h({1})', rainNone:'雨の心配はなさそうです', rainForecast:'予測', rainObs:'実測',
    yahooNotSet:'雨の強さプロキシが未設定のため、雨の強さは表示していません。', sourceOpenMeteo:'出典: Open-Meteo(CC BY 4.0)', wxClear:'晴れ', wxCloudy:'くもり', wxFog:'霧', wxRain:'雨', wxSnow:'雪', wxThunder:'雷雨' },
  en: { hourly:'Hourly forecast (today–tomorrow)', rainNext:'Rain intensity, next hour', rainNow:'Now {0} mm/h', rainMax:'Max {0} mm/h ({1})', rainNone:'No rain expected', rainForecast:'forecast', rainObs:'observed',
    yahooNotSet:'Rain intensity is not shown because the rain proxy is not set up yet.', sourceOpenMeteo:'Source: Open-Meteo (CC BY 4.0)', wxClear:'Clear', wxCloudy:'Cloudy', wxFog:'Fog', wxRain:'Rain', wxSnow:'Snow', wxThunder:'Thunderstorm' },
  zh: { hourly:'逐小时预报（今天〜明天）', rainNext:'未来1小时的雨势', rainNow:'现在 {0}mm/h', rainMax:'最大 {0}mm/h（{1}）', rainNone:'预计不会下雨', rainForecast:'预测', rainObs:'实测',
    yahooNotSet:'因尚未设置雨势代理，未显示雨势。', sourceOpenMeteo:'来源：Open-Meteo（CC BY 4.0）', wxClear:'晴', wxCloudy:'多云', wxFog:'雾', wxRain:'雨', wxSnow:'雪', wxThunder:'雷雨' },
  ko: { hourly:'시간별 예보(오늘~내일)', rainNext:'앞으로 1시간 비의 강도', rainNow:'지금 {0}mm/h', rainMax:'최대 {0}mm/h({1})', rainNone:'비 걱정은 없을 것 같습니다', rainForecast:'예측', rainObs:'실측',
    yahooNotSet:'비의 강도 프록시가 설정되지 않아 비의 강도를 표시하지 않습니다.', sourceOpenMeteo:'출처: Open-Meteo(CC BY 4.0)', wxClear:'맑음', wxCloudy:'흐림', wxFog:'안개', wxRain:'비', wxSnow:'눈', wxThunder:'뇌우' },
};
for (const k of Object.keys(U7)) Object.assign(U[k], U7[k]);


const u = k => (U[S.lang] || U.ja)[k] ?? U.ja[k] ?? k;
const uf = (k, ...a) => a.reduce((s, v, i) => s.split(`{${i}}`).join(v), u(k));
// 駅名のローマ字併記(駅ID由来。無ければ日本語のまま)
const stName = n => {
  if (S.lang === 'ja' || !n) return n;
  const e = stationEntries().find(x => x.key === stNorm(n) || x.raws.includes(n));
  const r = e?.roma?.[0];
  return r ? `${n} (${r[0].toUpperCase() + r.slice(1)})` : n;
};
const CITY_EN = { '東京':'Tokyo', '横浜':'Yokohama', 'さいたま':'Saitama', '千葉':'Chiba', '水戸':'Mito', '宇都宮':'Utsunomiya', '前橋':'Maebashi',
  '東京都':'Tokyo', '神奈川県':'Kanagawa', '埼玉県':'Saitama', '千葉県':'Chiba', '茨城県':'Ibaraki', '栃木県':'Tochigi', '群馬県':'Gunma' };
const cityName = n => S.lang === 'ja' ? n : (CITY_EN[n] ? `${n} (${CITY_EN[n]})` : n);
const WD4 = { ja:['日','月','火','水','木','金','土'], en:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], zh:['日','一','二','三','四','五','六'], ko:['일','월','화','수','목','금','토'] };
// 天気文・警報文のキーワード置換(気象庁の日本語文をそのまま機械的に置き換える。残りは日本語のまま)
const WX_WORDS = {
  en: [['大雨警報','heavy rain warning'],['洪水警報','flood warning'],['暴風警報','storm warning'],['大雪警報','heavy snow warning'],['波浪警報','high wave warning'],['高潮警報','storm surge warning'],['警報','warning'],['注意報','advisory'],
    ['大雨','heavy rain'],['洪水','flood'],['暴風','storm'],['大雪','heavy snow'],['強風','strong wind'],['波浪','high waves'],['雷','thunder'],['乾燥','dry air'],['濃霧','dense fog'],['着雪','snow accretion'],['雪崩','avalanche'],['高潮','storm surge'],['融雪','snowmelt'],['低温','low temperature'],['霜','frost'],
    ['晴れ','sunny'],['曇り','cloudy'],['雨','rain'],['雪','snow'],['霧','fog'],['所により','in places'],['時々','sometimes'],['一時','occasionally'],['のち','later'],['を伴う','with'],['伴う','with'],
    ['明け方','dawn'],['朝','morning'],['昼前','before noon'],['昼過ぎ','afternoon'],['夕方','evening'],['夜','night'],['北の風','north wind'],['南の風','south wind'],['東の風','east wind'],['西の風','west wind'],['風','wind'],['波','waves'],['高い','high'],['低い','low'],['発表','issued'],['継続','in effect'],['解除','lifted'],['から',' from '],['まで',' until '],['・',' / '],['を',' '],['に',' '],['は',' '],['が',' '],['、',', '],['。','. ']],
  zh: [['警報','警报'],['注意報','注意报'],['大雨','大雨'],['洪水','洪水'],['暴風','暴风'],['大雪','大雪'],['強風','强风'],['波浪','海浪'],['雷','雷'],['乾燥','干燥'],['濃霧','浓雾'],['着雪','积雪'],['雪崩','雪崩'],['高潮','风暴潮'],['融雪','融雪'],['低温','低温'],['霜','霜'],
    ['晴れ','晴'],['曇り','多云'],['雨','雨'],['雪','雪'],['霧','雾'],['所により','局部'],['時々','有时'],['一時','短时'],['のち','之后'],['を伴う','伴有'],['伴う','伴有'],
    ['明け方','凌晨'],['朝','早上'],['昼前','午前'],['昼過ぎ','午后'],['夕方','傍晚'],['夜','夜晚'],['北の風','北风'],['南の風','南风'],['東の風','东风'],['西の風','西风'],['風','风'],['波','浪'],['高い','高'],['低い','低'],['発表','发布'],['継続','持续'],['解除','解除'],['から','起'],['まで','至'],['・','・'],['を',''],['に',''],['は',''],['が','']],
  ko: [['警報','경보'],['注意報','주의보'],['大雨','호우'],['洪水','홍수'],['暴風','폭풍'],['大雪','대설'],['強風','강풍'],['波浪','풍랑'],['雷','천둥'],['乾燥','건조'],['濃霧','짙은 안개'],['着雪','착설'],['雪崩','눈사태'],['高潮','폭풍해일'],['融雪','융설'],['低温','저온'],['霜','서리'],
    ['晴れ','맑음'],['曇り','흐림'],['雨','비'],['雪','눈'],['霧','안개'],['所により','곳에 따라'],['時々','때때로'],['一時','한때'],['のち','후'],['を伴う','동반'],['伴う','동반'],
    ['明け方','새벽'],['朝','아침'],['昼前','오전'],['昼過ぎ','오후'],['夕方','저녁'],['夜','밤'],['北の風','북풍'],['南の風','남풍'],['東の風','동풍'],['西の風','서풍'],['風','바람'],['波','파도'],['高い','높음'],['低い','낮음'],['発表','발표'],['継続','계속'],['解除','해제'],['から','부터'],['まで','까지'],['・','・'],['を','을'],['に','에'],['は','은'],['が','이']],
};
const wxText = s => { if (S.lang === 'ja' || !s) return s; let out = s; for (const [a, b] of WX_WORDS[S.lang] || []) out = out.split(a).join(b); return out.replace(/\s+/g, ' ').trim(); };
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
  S.aiMsg = uf('aiTranslating', name); mount();
  try {
    const causesEn = Object.fromEntries(CAUSES.map(c => [c.id, c.t.en]));
    const dict = await AI.buildDict(name, causesEn);
    const list = store.get('customLangs', []); list.push({ id, dict }); store.set('customLangs', list);
    registerCustom(); S.blangs.push({ id, on: true }); savePrefs(); S.aiMsg = uf('aiAdded', dict.label);
  } catch (e) { console.warn(e); S.aiMsg = u('aiAddFail'); }
  mount();
}
function delAiLang(id) {
  store.set('customLangs', store.get('customLangs', []).filter(c => c.id !== id));
  S.blangs = S.blangs.filter(x => x.id !== id); if (!S.blangs.some(x => x.on)) S.blangs[0].on = true; savePrefs(); mount();
}
const plow = () => { const a = S.blangs.filter(x => x.on).map(x => x.id); return a.length ? a : ['ko']; };
const SEV = { suspended: 0, delay: 1, resumed: 2, other: 3, normal: 4, unknown: 5 };

function statusOf(id) {
  if (id === 'jr-keiyo-nishifuna') id = 'jr-keiyo';   // 支線の遅延は京葉線の情報で見る
  const l = LINE_BY_ID[id], d = S.data?.lines?.[id];
  if (d) return (d.u && !S.showUnann && d.s === 'delay') ? 'normal' : d.s;
  // データに項目が無い路線は「情報なし」。(項目なし=平常とみなすのは、有志の遅延JSONが生きているときだけ)
  if (!S.data?.ok || !l?.cov || !S.data.sources?.includes('rti-giken')) return 'unknown';
  return 'normal';
}
const noteOf = (id, lang) => { const d = S.data?.lines?.[id]; if (!d) return ''; if (lang === 'en') return d.te || causeText(d.t, 'en') || d.t || ''; if (lang === 'zh' || lang === 'ko') { const st = statusOf(id); return st === 'normal' ? tr(lang, 'allNormal') : sentence(lang, st, lineName(LINE_BY_ID[id], lang), causeText(d.t, lang)); } return d.t || ''; };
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
const lname = (l, lang = S.lang) => lang === 'ja' ? l.ja : (lang === 'zh' || lang === 'ko') ? lineName(l, lang) : (l.en || l.ja);
const coName = l => (S.lang === 'zh' || S.lang === 'ko') ? companyLabel(l.co, S.lang) : companyName(l, S.lang === 'ja' ? 'ja' : 'en');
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
const NAV = () => [['home', 'home', t('home')], ['status', 'train', t('status')], ['route', 'route', u('route')], ['myroute', 'star', u('myroute')], ['weather', 'sun', u('weather')], ['trains', 'pos', u('trains')], ...(S.desktop ? [['board', 'board', t('board')]] : []), ['settings', 'settings', t('settings')]];
function navHtml() {
  return `<nav class="nav ${S.desktop ? 'rail' : 'bar glass'}" aria-label="main">${NAV().map(([v, ic, lb]) =>
    `<button class="navitem${S.view === v ? ' on' : ''}" data-view="${v}"><span class="pillind">${icon(ic)}</span><span class="lb">${esc(lb)}</span></button>`).join('')}</nav>`;
}
function langSeg() {
  return `<div class="seg" role="group" aria-label="${esc(t('lang'))}">${['ja', 'en', 'zh', 'ko'].map(l => `<button data-lang="${l}" class="${S.lang === l ? 'on' : ''}">${LANG_LABEL[l]}</button>`).join('')}</div>`;
}
function topbar(title) {
  return `<header class="top"><h1>${esc(title)}</h1><div class="topr"><span class="upd" id="upd"></span>${S.desktop ? langSeg() : ''}</div></header>`;
}

// 同一画面内の再描画(定期更新・チップ切替等)でスクロール位置が先頭に戻らないよう保持する。
// 画面遷移時は保持しない(先頭から表示)。
function captureScroll() {
  const counts = {}, pos = new Map();
  document.querySelectorAll('#app *').forEach(el => {
    const base = el.dataset.scrollKey || (el.id ? '#' + el.id : el.tagName + '.' + [...el.classList].filter(c => !['on', 'show', 'sel'].includes(c)).join('.'));
    const key = el.dataset.scrollKey || el.id ? base : base + ':' + (counts[base] = (counts[base] || 0) + 1);
    if (el.scrollTop || el.scrollLeft) pos.set(key, [el.scrollTop, el.scrollLeft]);
  });
  return { win: [window.scrollY, window.scrollX], pos };
}
function restoreScroll(sv) {
  if (!sv) return;
  const counts = {};
  document.querySelectorAll('#app *').forEach(el => {
    const base = el.dataset.scrollKey || (el.id ? '#' + el.id : el.tagName + '.' + [...el.classList].filter(c => !['on', 'show', 'sel'].includes(c)).join('.'));
    const key = el.dataset.scrollKey || el.id ? base : base + ':' + (counts[base] = (counts[base] || 0) + 1);
    const p = sv.pos.get(key);
    if (p) { el.scrollTop = p[0]; el.scrollLeft = p[1]; }
  });
  window.scrollTo(sv.win[1], sv.win[0]);
}
function mount() {
  clearInterval(boardTimer); boardTimer = 0;
  if (!S.desktop && S.view === 'board') S.view = 'status';
  const sameView = document.body.dataset.page === S.view;
  const sv = sameView ? captureScroll() : null;
  document.documentElement.lang = HTML_LANG[S.lang] || 'ja';
  document.title = t('appTitle');
  document.body.dataset.page = S.view; document.body.dataset.layout = S.desktop ? 'desktop' : 'mobile';
  const v = { home: homeView, status: statusView, route: () => routeView('search'), myroute: () => routeView('my'), weather: weatherView, trains: trainsView, board: boardView, settings: settingsView, help: helpView }[S.view] || homeView;
  $('#app').innerHTML = `<div class="shell ${S.desktop ? 'is-desktop' : 'is-mobile'}">${navHtml()}<main class="main v-${S.view}">${v()}</main></div>`;
  afterMount();
  paint();
  if (sv) restoreScroll(sv); else window.scrollTo(0, 0);
}

// ---------- ホーム(オーロラ) ----------
function homeView() {
  return `<div class="aurora" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <section class="home">
    <header class="top home-top"><div class="homet"><p class="eyebrow">${esc(new Date().toLocaleDateString({ en:'en-US', zh:'zh-CN', ko:'ko-KR' }[S.lang] || 'ja-JP', { timeZone: 'Asia/Tokyo', month: 'long', day: 'numeric', weekday: 'long' }))}</p><h1>${esc(t('appTitle'))}</h1></div>${S.desktop ? langSeg() : ''}</header>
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
  $('#homeDelay').innerHTML = ids.length ? ids.slice(0, 24).map(id => { const l = LINE_BY_ID[id]; return `<button class="chip s-${statusOf(id)}" data-open="${id}" style="--c:${l.color}"><span class="dot"></span>${lineChip(l)}</button>`; }).join('') : `<p class="glass card empty">${esc(t('allNormal'))}</p>`;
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
  const groups = Object.keys(GROUPS).map(g => `<button class="fchip${S.group === g ? ' on' : ''}" data-group="${g}">${esc((g === 'jr' || g === 'metro' || g === 'private') ? t(g) : GROUPS[g][S.lang === 'ja' ? 'ja' : 'en'])}</button>`).join('');
  const toolbar = `<div class="toolbar"><div class="chips" data-scroll-key="status-filter">${groups}<button class="fchip${S.only ? ' on' : ''}" data-only="1">${esc(t('delayedOnly'))}</button></div>
    <label class="search">${icon('search')}<input id="q" type="search" placeholder="${esc(t('search'))}" value="${esc(S.q)}" autocomplete="off"></label></div>`;
  if (S.desktop) {
    return `${topbar(t('status'))}${toolbar}<div class="split"><section class="pane list" data-scroll-key="status-list"><ul id="list" class="rows"></ul></section><section class="pane mapwrap"><div id="detail" class="detail glass"></div></section></div>`;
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
  if (l.co === 'jre') return `<div class="official"><h4>${esc(u('officialInfo'))}</h4>${noData ? `<p class="note">${esc(u('officialNoData'))}</p>` : ''}<a class="btn tonal" href="${officialUrl(l)}" target="_blank" rel="noopener noreferrer">${esc(u('officialJrLine'))}</a> <a class="btn" href="https://www.jreast.co.jp/t_i/" target="_blank" rel="noopener noreferrer">${esc(u('officialJrList'))}</a></div>`;
  if (l.co === 'keisei') return `<div class="official"><h4>${esc(u('keiseiInfo'))}</h4><p class="note">${esc(u('keiseiNote'))}</p>
    <div class="xrow"><button class="btn tonal" data-xembed="keiseirailway">${esc(S.xopen ? u('xHide') : u('xShow'))}</button><a class="btn" href="https://x.com/keiseirailway" target="_blank" rel="noopener noreferrer">${esc(u('xOpen'))}</a></div><p><a class="btn tonal" href="${officialUrl(l)}" target="_blank" rel="noopener noreferrer">${esc(u('keiseiOfficial'))}</a></p><div id="xbox" class="xbox"></div></div>`;
  const ou = officialUrl(l);
  return ou ? `<div class="official"><h4>${esc(u('officialInfo'))}</h4><a class="btn tonal" href="${ou}" target="_blank" rel="noopener noreferrer">${esc(uf('officialOf', coName(l)))}</a></div>` : '';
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
  return `<div class="dh" style="--c:${l.color}"><span class="bar"></span><div><small>${esc(coName(l))}</small><h3>${esc(lname(l))}</h3></div>${heart(id)}</div>${pill(s)}<h4>${esc(t('reason'))}</h4><p>${esc(n || t('noReason'))}</p>${unann(id) ? `<p class="note">${esc(u('unannNote'))}</p>` : ''}${officialHtml(id)}`;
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
  for (const l of LINES) if (statusOf(l.id) === 'suspended' && (S.boardGroup === 'all' || l.grp === S.boardGroup)) out.push({ tag: u('suspended'), text: uf('suspDoing', lname(l)), cls: 'bad' });
  for (const w of S.warn || []) if (w.text) out.push({ tag: uf('wxInfoTag', cityName(w.n)), text: `${wxText(w.text)}${uf('issuedAt', new Date(w.at).getDate(), String(new Date(w.at).getHours()).padStart(2, '0') + ':' + String(new Date(w.at).getMinutes()).padStart(2, '0'))}`, cls: 'warn' });
  const ok = new Set(S.newsOk || []);
  for (const n of S.aiNews?.items || []) if (ok.has(n.id)) out.push({ tag: u('aiSummary'), text: `${n.title}: ${n.summary}`, cls: 'ai', ai: true });
  return out;
}
// 振替輸送: 運行情報の文章に「振替輸送」とある路線(自動) + リモコンで手動指定した路線
const FURI_RE = /振替輸送|振り替え輸送|振替乗車/;
S.furi = (() => { try { return JSON.parse(localStorage.getItem('bfuri') || '[]'); } catch { return []; } })();
// 本文から振替区間を取り出す。【振替区間】■…■… の一覧があればそれを、無ければ具体的な一文を。
// 「下記の区間で実施しています」「振替輸送を実施しています」だけの宙ぶらりんな文は出さず furiDoing に寄せる
function furiExtract(t) {
  const body = (t || '').replace(/\u3000/g, ' ');
  const m = body.match(/【振替区間】([\s\S]*)$/) || (body.includes('■') ? [null, body.slice(body.indexOf('■'))] : null);
  if (m) {
    const sections = m[1].split('■').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (sections.length) return { sections, text: '' };
  }
  const sent = (body.split(/(?<=。)/).find(x => FURI_RE.test(x)) || '').trim();
  if (!sent || /下記|以下|次の区間|下の区間/.test(sent) || /^(?:[^、。]{0,20}では、?)?振替(輸送|乗車)を実施しています。?$/.test(sent)) return { sections: [], text: '' };
  return { sections: [], text: sent };
}
function furiItems() {
  const groups = new Map();
  for (const l of LINES) {
    if (S.boardGroup !== 'all' && l.grp !== S.boardGroup) continue;
    const t = noteOf(l.id, 'ja'), auto = FURI_RE.test(t || ''), man = S.furi.includes(l.id);
    if (!auto && !man) continue;
    const ex = auto ? furiExtract(t) : { sections: [], text: '' };
    const text = ex.text || (ex.sections.length ? '' : uf('furiDoing', lname(l)));
    const key = ex.sections.length ? 's:' + ex.sections.join('|') : 't:' + text;
    if (!groups.has(key)) groups.set(key, { l, lines: [], text, sections: ex.sections, man: false });
    const g = groups.get(key); g.lines.push(l); g.man = g.man || man;
  }
  return [...groups.values()];
}
const furiLabel = f => f.lines.length > 1 && f.lines.every(l => l.co === f.l.co) ? `${coName(f.l)}各線` : f.lines.map(l => lname(l)).join('・');
const furiTick = () => furiItems().map(f => `＜${esc(furiLabel(f))}振替輸送＞ ${esc(f.sections.length ? '振替区間: ' + f.sections.map(x => '■' + x).join(' ') : f.text)}`);
function furiPage() {
  const it = furiItems().slice(0, 6);
  const row = f => `<li class="warn furili"><div class="furih"><b>${esc(furiLabel(f))}</b>${f.lines.length > 1 ? `<small>${esc(f.lines.map(l => lname(l)).join('・'))}</small>` : ''}</div>${f.sections.length ? `<ul class="furisec">${f.sections.map(x => `<li>■${esc(x)}</li>`).join('')}</ul>` : `<span>${esc(f.text)}</span>`}</li>`;
  return `<div class="pnl wxd"><div class="pbody"><small class="psec">${esc(u('furiTitle'))}</small><ul class="newsl">${it.map(row).join('')}</ul><small class="src">${esc(u('furiSrc'))}${it.some(f => f.man) ? esc(u('furiSrcStaff')) : ''}</small></div></div>`;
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
  return `<div class="pnl wxd"><div class="pbody"><small class="psec">${esc(u('newsTitle'))}</small><ul class="newsl">${it.map(n => `<li class="${n.cls}"><b>${esc(n.tag)}</b><span>${esc(n.text)}</span></li>`).join('')}</ul>${it.some(n => n.ai) ? `<small class="src">${esc(u('aiNote'))}${esc((S.aiNews?.sources || []).slice(0, 4).map(x => x.t).filter(Boolean).join(' / '))}</small>${S.aiNews?.entry ? `<iframe class="gse" sandbox srcdoc="${esc(S.aiNews.entry)}" title="${esc(u('gsearch'))}"></iframe>` : ''}` : ''}<small class="src">${esc(it.some(n => n.ai) ? u('srcJmaG') : u('sourceJma'))}</small></div></div>`;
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
  const gs = ['all', ...Object.keys(GROUPS)].map(g => `<button class="fchip${S.boardGroup === g ? ' on' : ''}" data-bgroup="${g}">${esc(g === 'all' ? t('all') : (g === 'jr' || g === 'metro' || g === 'private') ? t(g) : GROUPS[g][S.lang === 'ja' ? 'ja' : 'en'])}</button>`).join('');
  return `${topbar(t('board'))}<div class="boardctl"><div class="chips">${gs}</div><div class="bbtns">
    <button class="icon" data-b="prev" aria-label="${esc(u('bPrev'))}">${icon('prev')}</button><button class="icon" data-b="play" aria-label="${esc(u('bPlay'))}">${icon(S.boardPlay ? 'pause' : 'play')}</button><button class="icon" data-b="next" aria-label="${esc(u('bNext'))}">${icon('next')}</button><button class="icon" data-b="full" aria-label="${esc(u('bFull'))}">${icon('full')}</button>${`<button class="icon" data-b="sound" aria-label="${esc(u('bSound'))}" title="${esc(u('bSoundTitle'))}">${icon(SND.isOn() ? 'bell' : 'bellx')}</button><button class="icon" data-b="vads" aria-label="${esc(u('bVads'))}" title="${esc(u('bVadsTitle'))}">${icon('film')}</button><button class="icon" data-b="pip" aria-label="${esc(u('bPip'))}" title="${esc(u('bPipTitle'))}">${icon('pip')}</button>`}<button class="icon" data-b="remote" aria-label="${esc(u('bRemote'))}" title="${esc(u('bRemoteTitle'))}">${icon('cast')}</button></div></div>
    <div id="board" class="board"><button class="fsclose" data-b="fullclose" aria-label="${esc(t('close'))}">${icon('close')}</button><div id="bleft" class="bleft"></div><div id="bright" class="bright" hidden></div><div id="bfoot" class="bfoot"></div></div>`;
}
const LOW = BOARD_LANGS.filter(l => l !== 'ja');   // 下段の言語(上段は常に日本語)
const unann = id => !!S.data?.lines?.[id]?.u;
// 列車の位置データだけで遅れが分かったとき(会社の発表はまだ無い)は、「遅延」ではなく「一部列車遅延」と表示する
const PARTIAL = { ja: '一部列車遅延', en: 'Some trains delayed', ko: '일부 열차 지연', zh: '部分列车延误', 'zh-tw': '部分列車延誤', easy: 'いちぶの でんしゃが おくれています' };
const stLabel = (lang, st, id) => (st === 'delay' && id && unann(id) && PARTIAL[lang]) || statusLabel(lang, st);
const causeIn = (id, lang) => {
  if (unann(id)) { return { ja: '公式未発表', en: 'Not officially announced yet', ko: '공식 미발표', zh: '官方尚未发布', 'zh-tw': '官方尚未發布', mn: 'Албан ёсоор зарлаагүй', az: 'Rəsmi elan edilməyib', ...Object.fromEntries(Object.entries(EXTRA).map(([k, v]) => [k, v.unann])) }[lang] || ''; }   // 列車位置からの判定のみ(公式未発表)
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
// 路線チップ: 路線記号 + 路線カラー塗りつぶしチップ(白文字、明るい色は濃い文字)
function lineChip(l, cls = '') {
  if (!l) return '';
  const c = l.color || '#888';
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  let on = '#fff';
  if (m) {
    const rgb = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255)
      .map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    on = lum > 0.35 ? '#111' : '#fff'; // 明るい路線カラーだけ濃い文字
  }
  const svg = symbolSvg(l.id);
  return `<span class="linechip ${cls}" style="--c:${c};--on-c:${on}">${svg ? `<span class="psym">${svg}</span>` : ''}<span class="linechip-name">${esc(lname(l))}</span></span>`;
}
const logo = (co, id) => { const svg = symbolSvg(id); return svg ? `<span class="psym">${svg}</span>` : `<span class="plogo"><b>${esc((companyLabel(co, S.lang === 'ja' ? 'ja' : S.lang) || '?')[0])}</b></span>`; };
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
  return `<ul class="wlist${big ? ' big' : ''}">${cs.map(c => `<li><svg viewBox="0 0 48 48" class="wi">${WX_ICON[String(c.code)[0]] || WX_ICON[2]}</svg><b>${esc(cityName(c.n))}</b><span class="wt">${c.max ? esc(c.max) + '℃' : '–'}</span></li>`).join('')}</ul>`;
}
const tokyoText = () => { const c = S.cities?.find(x => x.n === '東京'); return c?.text ? `${cityName('東京')} ${wxText(c.text)}${c.max ? `　${uf('tokyoHigh', c.max)}` : ''}` : ''; };
const md = d => { const x = new Date(d + 'T00:00:00+09:00'); return `${x.getMonth() + 1}/${x.getDate()}(${(WD4[S.lang] || WD4.ja)[x.getDay()]})`; };
const wxIc = code => `<svg viewBox="0 0 48 48" class="wi">${WX_ICON[String(code)[0]] || WX_ICON[2]}</svg>`;
const tp = v => v == null || v === '' ? '–' : `${esc(v)}`;
function wxDetail() {
  const rows = (S.cities || []).filter(c => c.f).map(c => { const [t, n] = c.f.days;
    return `<tr><th>${esc(cityName(c.n))}</th><td class="wc">${wxIc(t?.code)}</td><td class="wp">${t?.pop != null ? t.pop + '%' : '–'}</td><td><span class="lo">${tp(t?.min)}</span>/<span class="hi">${tp(t?.max)}</span>℃</td>
      <td class="wc">${wxIc(n?.code)}</td><td class="wp">${n?.pop != null ? n.pop + '%' : '–'}</td><td><span class="lo">${tp(n?.min)}</span>/<span class="hi">${tp(n?.max)}</span>℃</td></tr>`; }).join('');
  return `<div class="pnl wxd"><div class="pbody"><small class="psec">${esc(u('kantoTT'))}</small><table class="wxtbl"><thead><tr><th></th><th colspan="3">${esc(u('today'))}</th><th colspan="3">${esc(u('tomorrow'))}</th></tr><tr class="sub"><th></th><th></th><th>${esc(u('pop'))}</th><th>${esc(u('minMax'))}</th><th></th><th>${esc(u('pop'))}</th><th>${esc(u('minMax'))}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
function wxWeek() {
  const cs = (S.cities || []).filter(c => c.f?.week?.length); if (!cs.length) return '';
  // 気温が1つもない日(例: 17時以降の「今日」)は列に出さない
  const dates = [...new Set(cs.flatMap(c => c.f.week.map(w => w.d)))].sort()
    .filter(d => cs.some(c => { const w = c.f.week.find(x => x.d === d); return w && (w.max != null || w.min != null); })).slice(0, 7);
  const head = dates.map(d => `<th>${md(d)}</th>`).join('');
  const rows = cs.map(c => `<tr><th>${esc(cityName(c.n))}</th>${dates.map(d => { const w = c.f.week.find(x => x.d === d);
    return w ? `<td>${wxIc(w.code)}<div class="tb"><span class="hi">${tp(w.max)}</span><span class="lo">${tp(w.min)}</span></div></td>` : '<td>–</td>'; }).join('')}</tr>`).join('');
  return `<div class="pnl wxd"><div class="pbody"><small class="psec">${esc(u('kantoWeekly'))}</small><table class="wxtbl wkt"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table><small class="src">${esc(u('sourceJma'))}</small></div></div>`;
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
    return `<span class="trm${x.between ? ' mv' : ''}" style="${st}" title="${esc(lname(l))} ${esc(x.no)}">${icon('train')}${x.d >= 1 ? `<b class="trd ${bad}">${esc(uf('delayPlus', x.d))}</b>` : ''}</span>`;
  };
  const side = d => loop ? (d > 0 ? u('inner') : u('outer')) : uf('boundSide', stName(d > 0 ? L[n - 1] : L[0]));
  const names = L.map((nm, i) => `<span class="trn" style="${orient === 'h' ? `left:${i * H}px;width:${H}px` : `top:${i * H}px;height:${H}px`}"><i></i><em>${esc(stName(nm))}</em></span>`).join('');
  const head = `<div class="trhead"><span>${esc(orient === 'h' ? u('sideTop') : u('sideLeft'))}: ${esc(side(-1))}</span><span>${esc(orient === 'h' ? u('sideBottom') : u('sideRight'))}: ${esc(side(1))}</span></div>`;
  return `${head}<div class="trwrap ${orient === 'h' ? 'trh' : 'trv'}" style="--c:${l.color};${orient === 'h' ? `width:${n * H}px` : `height:${n * H}px`}"><div class="trs"></div>${names}<div class="trl a">${tr.filter(x => x.dir < 0).map(mark).join('')}</div><div class="trl b">${tr.filter(x => x.dir > 0).map(mark).join('')}</div></div>`;
}
function trainsBody() {
  if (!S.pos) return `<p class="note">${esc(u('trainsLoading'))}</p>`;
  if (!S.net) return `<p class="note">${esc(S.netLoading ? u('netLoading') : u('noStationData'))}</p>`;
  const ids = posLines();
  if (!ids.length) return `<p class="note">${esc(u('posNone'))}</p>`;
  if (!ids.includes(S.pLine)) S.pLine = ids.includes('jr-yamanote') ? 'jr-yamanote' : ids[0];
  const cnt = id => (S.pos.lines[id] || []).length, at = new Date(S.pos.at);
  const groups = {}; ids.forEach(id => (groups[coName(LINE_BY_ID[id])] ||= []).push(id));
  const sel = `<select id="trSel" aria-label="${esc(u('line'))}">${Object.entries(groups).map(([c, a]) => `<optgroup label="${esc(c)}">${a.map(id => `<option value="${id}"${id === S.pLine ? ' selected' : ''}>${esc(lname(LINE_BY_ID[id]))}(${esc(uf('trainCount', cnt(id)))})</option>`).join('')}</optgroup>`).join('')}</select>`;
  const orient = store.get('torient', 'v');
  return `<div class="trbar">${sel}<div class="seg" role="group" aria-label="${esc(u('orient'))}"><button data-torient="v" class="${orient === 'v' ? 'on' : ''}">${esc(u('vert'))}</button><button data-torient="h" class="${orient === 'h' ? 'on' : ''}">${esc(u('horiz'))}</button></div></div>
    <p class="note">${esc(uf('trainsCount', cnt(S.pLine)))}${isNaN(at) ? '' : esc(uf('asOf', String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0')))}${esc(u('trainsNote2'))}</p>
    <div class="trscroll${orient === 'h' ? ' h' : ''}">${trainDiagram(S.pLine, orient)}</div>
    <p class="note">${esc(u('trainsNote'))}</p>`;
}
function trainsView() { loadNet(); if (!S.pos) loadPos(); return `${topbar(u('trains'))}<div class="trview"><div id="trbody">${trainsBody()}</div></div>`; }
function paintTrains() { const b = $('#trbody'); if (b) { const sc = b.querySelector('.trscroll'), top = sc?.scrollTop, left = sc?.scrollLeft; b.innerHTML = trainsBody(); const n = b.querySelector('.trscroll'); if (n && sc) { n.scrollTop = top; n.scrollLeft = left; } } }

// WMO天気コード(Open-Meteo)を既存アイコン群と文言キーに対応づける
const wmoIcon = c => c == null ? 2 : c <= 1 ? 1 : c <= 3 || c === 45 || c === 48 ? 2 : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 4 : 3;
const wmoKey = c => c == null ? 'wxCloudy' : c <= 1 ? 'wxClear' : c <= 3 ? 'wxCloudy' : c === 45 || c === 48 ? 'wxFog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'wxSnow' : c >= 95 ? 'wxThunder' : 'wxRain';
const wxCityObj = () => CITIES.find(c => c.n === S.wxCity) || CITIES[0];
function wxHourly() {
  const sel = wxCityObj();
  const chips = CITIES.map(c => `<button class="wxchip${c.n === sel.n ? ' on' : ''}" data-wxcity="${esc(c.n)}">${esc(cityName(c.n))}</button>`).join('');
  const city = (S.hourly || []).find(c => c.n === sel.n);
  let body = `<p class="note">${esc(u('wxLoading'))}</p>`;
  if (city?.hours?.length) {
    const nowH = new Date(); nowH.setMinutes(0, 0, 0);
    const rows = city.hours.filter(h => new Date(h.t + ':00+09:00') >= nowH).slice(0, 24);
    body = `<div class="wxhours" data-scroll-key="wx-hours">${rows.map(h => `<div class="wxhour"><small>${esc(h.t.slice(5, 10).replace('-', '/'))} ${esc(h.t.slice(11, 16))}</small>${wxIc(wmoIcon(h.code))}<b>${h.temp != null ? Math.round(h.temp) + '℃' : '–'}</b><small>${esc(u(wmoKey(h.code)))}</small><small class="wxpop">${esc(u('pop'))} ${h.pop != null ? h.pop + '%' : '–'}</small></div>`).join('')}</div>
      <small class="src">${esc(u('sourceOpenMeteo'))}</small>`;
  }
  return `<section class="card" data-scroll-key="wx-hourly-card"><h3>${esc(u('hourly'))}</h3><div class="wxchips">${chips}</div>${body}${wxRain(sel)}</section>`;
}
function wxRain(sel) {
  const credit = `<small class="src"><a href="https://developer.yahoo.co.jp/sitemap/" target="_blank" rel="noopener">Webサービス by Yahoo! JAPAN</a></small>`;
  if (!rainReady()) return `<h3 class="wxrain-h">${esc(u('rainNext'))}(${esc(cityName(sel.n))})</h3><p class="note">${esc(u('yahooNotSet'))}</p>${credit}`;
  const list = S.rain?.city === sel.n ? S.rain.list : null;
  if (!list?.length) return `<h3 class="wxrain-h">${esc(u('rainNext'))}(${esc(cityName(sel.n))})</h3><p class="note">${esc(u('wxLoading'))}</p>${credit}`;
  const fc = list.filter(x => x.type === 'forecast'), obs = list.filter(x => x.type === 'observation');
  const now = obs.length ? obs[obs.length - 1] : list[0];
  const mx = fc.reduce((a, x) => x.rain > (a?.rain ?? -1) ? x : a, null);
  const hm = d => d.length >= 12 ? `${d.slice(8, 10)}:${d.slice(10, 12)}` : d;
  const maxRain = Math.max(1, ...list.map(x => x.rain));
  const bars = list.map(x => `<div class="wxbar" title="${esc(hm(x.date))} ${x.rain}mm/h"><i style="height:${Math.max(2, Math.round(x.rain / maxRain * 44))}px"></i><small>${esc(hm(x.date))}</small></div>`).join('');
  return `<h3 class="wxrain-h">${esc(u('rainNext'))}(${esc(cityName(sel.n))})</h3>
    <p class="note">${esc(uf('rainNow', now.rain))}${mx && mx.rain > 0 ? ' ・ ' + esc(uf('rainMax', mx.rain, hm(mx.date))) : ' ・ ' + esc(u('rainNone'))}</p>
    <div class="wxbars" data-scroll-key="wx-rain-bars">${bars}</div>${credit}`;
}
function weatherView() {
  const warn = (S.warn || []).filter(w => w.text);
  const has = S.cities?.some(c => c.f);
  return `${topbar(u('weather'))}<div class="wxview">
    ${warn.length ? `<section class="card wxw" data-scroll-key="wx-warn-card"><h3>${esc(u('warnings'))}</h3><ul>${warn.map(w => `<li><b>${esc(cityName(w.n))}</b> ${esc(wxText(w.text))}</li>`).join('')}</ul></section>` : ''}
    ${has ? `<section class="card" data-scroll-key="wx-today-card"><h3>${esc(u('todayTomorrow'))}</h3>${wxDetail().replace(/^<div class="pnl wxd"><div class="pbody"><small class="psec">[^<]*<\/small>/, '').replace(/<\/div><\/div>$/, '')}</section>
    <section class="card" data-scroll-key="wx-week-card"><h3>${esc(u('weekly'))}</h3>${wxWeek().replace(/^<div class="pnl wxd"><div class="pbody"><small class="psec">[^<]*<\/small>/, '').replace(/<small class="src">.*$/, '')}</section>` : `<p class="note">${esc(u('wxLoading'))}</p>`}
    ${wxHourly()}
    <p class="note">${esc(u('wxSource'))}</p></div>`;
}
function weatherPanel() {
  const m = weatherMap(false); if (!m) return '';
  return `<div class="pnl wx"><div class="pbody"><small class="psec">${esc(u('kantoWx'))}</small>${m}<div class="wxt">${esc(tokyoText())}</div></div></div>`;
}
function weatherHtml() {
  const m = weatherMap(true); if (!m) return '';
  return `<div class="wxside"><small class="psec">${esc(u('kantoWx'))}</small>${m}<div class="wxt">${esc(tokyoText())}</div></div>`;
}
function normalCompanies() {
  const by = {};
  for (const l of LINES) {
    if ((S.boardGroup !== 'all' && l.grp !== S.boardGroup) || statusOf(l.id) !== 'normal') continue;
    (by[l.co] ||= []).push(l);
  }
  const rows = Object.entries(by).map(([co, ls]) => {
    const syms = [...new Set(ls.map(l => symbolSvg(l.id)).filter(Boolean))].slice(0, 3).map(v => `<span class="psym">${v}</span>`).join('') || logo(co, ls[0].id);
    return `<li>${syms}<b>${esc(companyLabel(co, 'ja'))}</b><small>${esc(uf('linesCount', ls.length))}</small></li>`;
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
  el.className = 'board panels' + ((document.fullscreenElement || (FSMODE() === 'ios' && S.pseudoFs)) ? ' fs' : '') + (FSMODE() === 'ios' && S.pseudoFs ? ' pseudo' : '');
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
    g.fillStyle = '#333'; g.font = `400 26px ${F}`; g.fillText(causeIn(id, 'ja') ? boardText(S.lang, 'cause') + ': ' + causeIn(id, S.lang === 'ja' ? 'ja' : S.lang) : '', x + 34, y + 130, w - 50);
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
  const v = pipVideo; if (!v) { pipPrep(); alert(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? u('pipIos') : u('pipPrep')); return; }
  if (v.readyState < 1) { alert(u('pipPrepWait')); return; }
  try {
    window.__pipAc?.resume?.();
    if (v.webkitSupportsPresentationMode?.('picture-in-picture') && v.webkitSetPresentationMode) { v.webkitSetPresentationMode(v.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture'); pipActive = true; }
    else if (v.requestPictureInPicture) v.requestPictureInPicture().then(() => { pipActive = true; }).catch(e => { alert(u('pipFail') + '(' + (e.message || e) + ')'); });
    else alert(u('pipNoSupport'));
  } catch (e) { alert(u('pipOpenFail') + (e.message || e)); }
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
    langs: plow().map(l => LANG_LABEL[l] || l), furi: S.furi, snd: { on: SND.isOn(), ready: SND.ready() }, lines: LINES.map(l => ({ id: l.id, n: lname(l) })), groups: [{ id: 'all', n: 'すべて' }, ...Object.keys(GROUPS).map(k => ({ id: k, n: GROUPS[k].ja }))] };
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
  m.innerHTML = `<div class="rbox"><button class="ib rx" aria-label="${esc(u('close'))}">✕</button><h3>${esc(u('bVads'))}</h3>
    <p class="note"><b>${esc(u('vadsNote1'))}</b>${esc(u('vadsNote1b'))}</p>
    <p class="note">${esc(uf('vadsLimits', LA.MAX_SEC, LA.MAX_MB))}</p>
    <div class="vrow"><label>${esc(u('vadsPeriod'))}<br><input type="date" class="vfrom"> 〜 <input type="date" class="vto"></label></div>
    <div class="radlist vlist"></div><input type="file" accept="video/*" hidden class="vfile"><button class="btn tonal" data-vadd>${esc(u('vadsAdd'))}</button><p class="err verr"></p></div>`;
  document.body.appendChild(m);
  const paint = () => { m.querySelector('.vlist').innerHTML = (S.vads || []).map(v => `<div class="vitem"><b>${esc(v.name)}</b><small>${esc(uf('vadsSec', Math.round(v.dur)))} ・ ${(v.size / 1048576).toFixed(1)}MB ・ ${v.from || v.to ? `${esc(v.from || '')}〜${esc(v.to || '')}` : esc(u('vadsNoPeriod'))}${LA.active(v) ? '' : esc(u('vadsOutPeriod'))}</small><span class="vbadge">${esc(u('vadsOnly'))}</span><button data-vdel="${esc(v.id)}">${esc(u('del'))}</button></div>`).join('') || `<small>${esc(u('vadsNone'))}</small>`; };
  paint();
  m.addEventListener('click', async e => {
    if (e.target === m || e.target.closest('.rx')) return m.remove();
    if (e.target.closest('[data-vadd]')) return m.querySelector('.vfile').click();
    const d = e.target.closest('[data-vdel]'); if (d && confirm(u('vadsDelConfirm'))) { await LA.remove(d.dataset.vdel); URL.revokeObjectURL(vurl[d.dataset.vdel]); delete vurl[d.dataset.vdel]; await loadVads(); paint(); }
  });
  m.querySelector('.vfile').addEventListener('change', async e => {
    const er = m.querySelector('.verr'); er.textContent = '';
    for (const f of e.target.files) { try { er.textContent = u('adding'); await LA.add(f, m.querySelector('.vfrom').value, m.querySelector('.vto').value); er.textContent = ''; await loadVads(); paint(); } catch (x) { er.textContent = x.message || String(x); } }
    e.target.value = '';
  });
}
async function openRemote() {
  if (!RM.configured) return alert(u('fbNotSet'));
  startHost();
  const code = hostCode || bcode(), url = new URL(`remote.html?c=${code}`, location.href).href;
  const m = document.createElement('div'); m.className = 'rmodal';
  m.innerHTML = `<div class="rbox"><button class="ib rx" aria-label="${esc(u('close'))}">✕</button><h3>${esc(u('remoteTitle'))}</h3>
    <p>${esc(u('remoteNote'))}</p>
    <div class="rcode">${code}</div><div class="rqr"></div><p><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a></p>
    <button class="btn tonal" data-rnew>${esc(u('remoteNewCode'))}</button>
    <h3>${esc(u('adsTitle'))}</h3><p class="note">${esc(u('adsNote'))}</p>
    <div class="radlist"></div><input type="file" accept="image/*" multiple hidden class="rfile"><button class="btn tonal" data-radd>${esc(u('adsAdd'))}</button><p class="err rerr"></p></div>`;
  document.body.appendChild(m);
  RM.qrSvg(url).then(v => { m.querySelector('.rqr').innerHTML = v; }).catch(() => { m.querySelector('.rqr').textContent = u('qrFail'); });
  const paintAds = () => { m.querySelector('.radlist').innerHTML = S.ads.map(a => `<span class="rad"><img src="${a.d}" alt=""><button data-rdel="${esc(a.id)}">${esc(u('del'))}</button></span>`).join('') || `<small>${esc(u('vadsNone'))}</small>`; };
  paintAds();
  let un = null; const close = () => { un && un(); m.remove(); };
  RM.watchAds(hostCode, list => { if (list) { S.ads = list; paintAds(); } }).then(u => { un = u; }).catch(() => { m.querySelector('.rerr').textContent = u('fbConnFail'); });
  m.addEventListener('click', async e => {
    if (e.target === m || e.target.closest('.rx')) return close();
    if (e.target.closest('[data-rnew]')) { if (confirm(u('codeConfirm'))) { try { localStorage.setItem('bcode', RM.newCode()); } catch {} close(); alert(u('reloadNote')); location.reload(); } return; }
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
    // 徒歩連絡データ(Valhalla/OSM事前計算)。無ければ既存3組の推定で動く
    const wk = await fetch(`${DATA_BASE}walking.json?t=${Math.floor(Date.now() / 3600000)}`).then(x => x.ok ? x.json() : null).catch(() => null);
    if (r && r.ok) { S.net = indexNet(await r.json(), wk); refreshDuration(); }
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
  // 同名別駅(小川町など)は路線名で区別した候補を別々に出す。
  // 選ぶと入力欄に「小川町（都営新宿線）」と入り、検索時に resolveStation() が
  // 「小川町@toei-shinjuku」の指定に変えて、選んだ駅の同一性を経路検索まで保持する。
  const lineLabel = id => { const l = LINE_BY_ID[id]; if (!l) return id;
    const co = l.co === 'jre' ? 'JR' : companyLabel(l.co, 'ja'), ja = l.ja.replace(/[（(].*$/, '');
    return ja.startsWith(co) ? ja : co + ja; };
  const groupLabel = (name, ids) => {
    const byCo = new Map();
    for (const id of ids) { const l = LINE_BY_ID[id], co = l?.co || id;
      if (!byCo.has(co)) byCo.set(co, []); byCo.get(co).push(id); }
    const parts = [...byCo.values()].map(g => g.length === 1 ? lineLabel(g[0])
      : lineLabel(g[0]) + g.slice(1).map(id => '・' + (LINE_BY_ID[id]?.ja || id).replace(/[（(].*$/, '')).join(''));
    return `${name}（${parts.join('・')}）`;
  };
  const entries = [...S.net.st.entries()].flatMap(([name, occ]) => {
    const raws = [...new Set(occ.map(o => o.raw))].filter(r => r !== name);
    const base = { key: name, raws, roma: [...(roma.get(name) || [])], kana: toHira(name) };
    const groups = S.net.sameName?.get(name);
    if (!groups) { const lineIds = [...new Set(occ.map(o => o.line))];
      return [{ ...base, name, lineIds, lines: lineIds.map(id => LINE_BY_ID[id]?.ja || id) }]; }
    return groups.map(gr => ({ ...base, name: groupLabel(name, gr.lines), spec: `${name}@${gr.lines.join(',')}`,
      lineIds: gr.lines, lines: gr.lines.map(id => LINE_BY_ID[id]?.ja || id) }));
  }).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  S.net._entries = entries;
  return entries;
}
// 入力欄の表示名を経路検索用の指定に変える。同名別駅のラベル(小川町（都営新宿線）)は
// 路線付き指定に、それ以外はそのまま。素の同名(小川町とだけ入力)は曖昧なまま検索するが、
// 同名別駅をまたぐ乗換えは route.js 側で禁止しているのでワープはしない。
function resolveStation(v) {
  const s = String(v || '').trim();
  return stationEntries().find(e => e.spec && e.name === s)?.spec || s;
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
  box.innerHTML = `<div class="stsug-head">${esc(u('stationAirport'))}</div>` + items.map((e, i) => `<button type="button" class="stsug-row${i === 0 ? ' on' : ''}" data-stsug="${esc(e.name)}" role="option" aria-selected="${i === 0}"><span class="stsug-name">${esc(stName(e.name))}</span><small>${esc(e.lineIds.slice(0, 3).map(id => LINE_BY_ID[id] ? lname(LINE_BY_ID[id]) : id).join('・'))}${e.lines.length > 3 ? ` ${esc(uf('moreLines', e.lines.length - 3))}` : ''}</small></button>`).join('');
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
  else if (input.id === 'rtVia') applyRtOpt();
}
document.addEventListener('input', e => { if (e.target.matches?.('[data-stinput]')) showSug(e.target); });
document.addEventListener('focusin', e => { if (e.target.matches?.('[data-stinput]') && e.target.value.trim()) showSug(e.target); });
document.addEventListener('mousedown', e => {
  const row = e.target.closest?.('[data-stsug]');
  if (row) { e.preventDefault(); pickSug(row.dataset.stsug); return; }
  if (sugState && !e.target.closest('.stsug') && e.target !== sugState.input) closeSug();
});
function routeView(tab) {
  if (tab === 'search' && S.rtDetail) return `${topbar(u('route'))}<div id="rtOut"></div>`;
  const body = tab === 'search' ? `
    ${S.net ? '' : `<p class="rtnote">${esc(S.netLoading ? u('loadingStations') : u('noStationData'))}</p>`}
    <div class="rtform">
      <div class="rtfields">
        <label class="rtfield"><span class="rtmark from" aria-hidden="true"></span><input id="rtFrom" data-stinput="1" placeholder="${esc(u('fromPh'))}" value="${esc(S.rt.from)}" aria-label="${esc(u('fromPh'))}" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list"><span class="stsug" role="listbox" hidden></span></label>
        <label class="rtfield"><span class="rtmark to" aria-hidden="true"></span><input id="rtTo" data-stinput="1" placeholder="${esc(u('toPh'))}" value="${esc(S.rt.to)}" aria-label="${esc(u('toPh'))}" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list"><span class="stsug" role="listbox" hidden></span></label>
      </div>
      <button class="ib rtswap" data-rswap="1" aria-label="${esc(u('swap'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v13.2M3.8 8.2 7 5l3.2 3.2M17 20V6.8m-3.2 10L17 20l3.2-3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>
    <div class="rtbar"><div class="rtdep"><span class="rttimemode" role="group" aria-label="${esc(u('timeSpec'))}"><button data-rttime="dep" class="${S.rtOpt.timeMode !== 'arr' ? 'on' : ''}" aria-pressed="${S.rtOpt.timeMode !== 'arr'}">${esc(u('dep'))}</button><button data-rttime="arr" class="${S.rtOpt.timeMode === 'arr' ? 'on' : ''}" aria-pressed="${S.rtOpt.timeMode === 'arr'}">${esc(u('arr'))}</button></span><label>${esc(S.rtOpt.timeMode === 'arr' ? u('arrWish') : u('depTime'))} <input type="time" id="rtDep" value="${esc(S.rtOpt.timeMode === 'arr' ? (S.rtOpt.arr || '') : (S.rtDep || ''))}"></label><small>${esc(u('blankNote'))}</small></div><button class="btn tonal rtoptbtn" data-rtopt="1" aria-haspopup="dialog">${esc(u('options'))}: ${esc(u('mode_' + (RT_MODES[S.rtOpt.mode] ? S.rtOpt.mode : 'best')))}${S.rtOpt.via ? ` ・ ${esc(u('viaPrefix'))} ${esc(stName(S.rtOpt.via))}` : ''}</button><button class="btn filled rtgo" data-rgo="1">${esc(u('search'))}</button></div>
    <div id="rtOptSheet"></div>
    <datalist id="stlist">${(S.net?.names || []).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div id="rtOut"></div>
    <p class="rtnote">${esc(u('rtNote'))}</p>`
    : `<div id="myList"></div><div class="groupbox"><div class="gl col"><span>${esc(u('myCreate'))}</span>
    <input id="myName" placeholder="${esc(u('myNamePh'))}" aria-label="${esc(u('name'))}">
    <div class="addlang"><select id="myAdd" aria-label="${esc(u('line'))}">${LINES.map(l => `<option value="${l.id}">${esc(lname(l))}</option>`).join('')}</select><button class="btn tonal" data-myadd="1">${esc(u('addLine'))}</button></div>
    <div id="myDraft"></div><button class="btn" data-mysave="1">${esc(u('save'))}</button></div></div>`;
  return `${topbar(tab === 'search' ? u('route') : u('myroute'))}${body}`;
}
const worst = ids => ids.reduce((w, id) => (SEV[statusOf(id)] < SEV[w] ? statusOf(id) : w), 'unknown');

// 経路オプション(Googleマップ風)。徒歩連絡の時間・距離は Valhalla(OSM) で事前計算した
// walking.json を使う。「徒歩が少ない」は実際の徒歩距離で選び、「車椅子対応」は
// 徒歩速度を落とした計算+乗換え少なめで選ぶ(バリアフリーを保証するものではない)。
const RT_MODES = {
  best: { transfer: 6 },
  transfers: { transfer: 30 },
  walk: { transfer: 30, noteKey: 'note_walk' },
  wheelchair: { subKey: 'sub_wheelchair', transfer: 30, noteKey: 'note_wheelchair' },
  cheap: { transfer: 6 },
  fast: { transfer: 5 / 2.2 },
  // わかりやすい: 乗換え最少を最優先し、次に主要路線(JR・地下鉄・環状線)を通り、途中駅が極端に多くない経路を選ぶ
  simple: { subKey: 'sub_simple', transfer: 30 },
  // ゆっくり乗り換え: 乗換え1回に10分の余裕を見て所要・時刻を計算し、乗換え回数も少なめに
  slow: { subKey: 'sub_slow', transfer: 30, wait: 10, noteKey: 'note_slow' },
};
const rtWait = () => RT_MODES[S.rtOpt.mode]?.wait || 5; // 乗換え待ちの目安(分)
// 会社跨ぎ運賃: 首都圏の連絡運賃は原則「各社運賃の合算」(PASMO公式)。
// 区間を会社ごとにまとめ、JRはjrfare、他社はfares.jsonの駅ペア表で引いて合計する。
// 例外: 東京メトロ⇔都営は全区間70円引きで、実際の乗換駅ではなく両社で最安となる
// 乗換経路で計算されるため、2社だけの経路は共通駅を全て試して最安を取る。
// 接続駅近傍の乗継割引(10〜20円)等は注記で断る。データの無い会社(京成・小田急等)を
// 含む経路は部分合算でごまかさず null(捏造しない)。
const farePair = (co, a, b) => { const m = odptFare?.[co]; if (!m || !a || !b || stNorm(a) === stNorm(b)) return null;
  const v = m.get([a, b].map(stNorm).sort().join('|')); return v ? { ticket: v[0], ic: v[1] ?? null } : null; };
const fareStationsCache = new WeakMap(); // 運賃表Map -> 駅名Set(メトロ⇔都営の共通駅探索用)
function fareStations(co) { const m = odptFare?.[co]; if (!m) return null;
  let set = fareStationsCache.get(m);
  if (!set) { set = new Set(); for (const k of m.keys()) k.split('|').forEach(x => set.add(x)); fareStationsCache.set(m, set); }
  return set; }
function fareInfo(r) { // 計算できる場合だけ {ticket, ic, parts, discount}。できなければ null
  if (!r?.segs?.length) return null;
  // 連続する同会社の区間を1つにまとめる。徒歩連絡境界(蒲田/京急蒲田等)は
  // 前後の区間の発着駅名がそのまま各社の駅になるので自然に切れる。
  // 直通境界(和光市・泉岳寺等)も区間が分かれている前提で切れる。
  const groups = [];
  for (const sg of r.segs) { const co = LINE_BY_ID[sg.line]?.co; if (!co) return null;
    const last = groups.at(-1);
    if (last && last.co === co) { for (const st of sg.stations || []) if (stNorm(last.stations.at(-1) || '') !== stNorm(st)) last.stations.push(st); }
    else groups.push({ co, stations: [...(sg.stations || [])] }); }
  if (groups.some(g => g.stations.length < 2)) return null;
  const multi = groups.length > 1;
  // メトロ⇔都営の2社だけ: 最安の乗換駅で計算して70円引き(公式の計算方法)
  if (groups.length === 2 && groups.every(g => g.co === 'tm' || g.co === 'toei') && groups[0].co !== groups[1].co) {
    const [g1, g2] = groups, from = g1.stations[0], to = g2.stations.at(-1);
    const s1 = fareStations(g1.co), s2 = fareStations(g2.co);
    let best = null;
    if (s1 && s2) for (const s of s1) { if (!s2.has(s)) continue;
      const a = farePair(g1.co, from, s), b = farePair(g2.co, s, to); if (!a || !b) continue;
      const cand = { ticket: a.ticket + b.ticket - 70, ic: a.ic != null && b.ic != null ? a.ic + b.ic - 70 : null,
        parts: [{ co: g1.co, from, to: s, ...a }, { co: g2.co, from: s, to, ...b }], discount: 70 };
      if (!best || (cand.ic ?? cand.ticket) < (best.ic ?? best.ticket)) best = cand; }
    if (best) return best;
    // 共通駅で引けなければ下の境界合算-70円に落とす
  }
  const parts = [];
  for (const g of groups) {
    const from = g.stations[0], to = g.stations.at(-1);
    if (g.co === 'jre') {
      if (!jrFare) return null;
      // 会社跨ぎのときは改札共用駅の他社経由IC最安精算(alt)を使わない。
      // 使うと、合算する他社区間と重なって二重計上になるため(中野・西船橋・北千住・綾瀬が境界の場合)。
      const v = fare(jrFare, g.stations, multi ? null : odptFare);
      if (!v) return null;
      parts.push({ co: g.co, from, to, ticket: v.ticket, ic: v.ic ?? null, special: !!v.special });
    } else {
      const v = farePair(g.co, from, to); if (!v) return null;
      parts.push({ co: g.co, from, to, ...v });
    }
  }
  // メトロと都営が隣り合う場合(3社以上でも)は連絡割引70円を1回引く
  const discount = parts.some((p, i) => i && [parts[i - 1].co, p.co].sort().join() === 'tm,toei') ? 70 : 0;
  return { ticket: parts.reduce((a, p) => a + p.ticket, 0) - discount,
    ic: parts.every(p => p.ic != null) ? parts.reduce((a, p) => a + p.ic, 0) - discount : null,
    special: parts.some(p => p.special), parts, discount };
}
const fareValue = r => { const v = fareInfo(r); return v ? (v.ic ?? v.ticket) : null; };
// 次の電車までの待ちが30分を超える候補があるときは、待ち時間+所要時間=到着時刻の早い順に並べ替える。
// 路線によらず共通の扱い(例: 武蔵野線直通の次が数時間後なら、南船橋/市川塩浜乗換えを上位に)。
// 待ちが全て30分以内なら従来の並び(モード順)のまま。時刻表データが無い候補は
// 待ち30分と仮置きして所要時間順に混ぜる(発時刻自体は捏造しない)。
function rankByWaitTime(list) {
  const now = new Date(), base = now.getHours() * 60 + now.getMinutes();
  const info = list.map((r, i) => {
    const dep = nextTrainList(r, base)?.list[0]?.[0] ?? null;
    return { r, i, wait: dep == null ? null : dep - base,
      arr: (dep ?? base + 30) + estMin(r) + delayMin(r) };
  });
  if (!info.some(x => x.wait > 30)) return list;
  return info.sort((a, b) => a.arr - b.arr || a.i - b.i).map(x => x.r);
}
// 経路候補を複数生成: 選択モードの最適解を先頭に、乗換え重み違い・各路線回避・影響路線回避で代替を作り重複除去。
// rankByWait=false のとき(時刻指定あり・経由2区間目)は待ち時間で並びを変えない。
function routeCandidates(f, t, rankByWait = true) {
  const { r: primary, note } = searchOpt(f, t);
  if (!primary) return { list: [], note };
  const seen = new Map(), seenSt = new Set();
  // 駅の並びが同じ候補(高崎線と宇都宮線で東京→大宮、のような実質同じ経路)は1つだけ残す。
  // 似た候補で上位5件が埋まると、有楽町線・武蔵野線のような別経路が入らなくなる。
  const add = r => { if (!r) return; const k = r.segs.map(x => x.line + ':' + x.from + '>' + x.to).join('/');
    const sk = r.segs.flatMap(x => x.stations).join('>');
    if (!seen.has(k) && !seenSt.has(sk)) { seen.set(k, r); seenSt.add(sk); } };
  add(primary);
  for (const w of [2.3, 6, 15, 30, 60]) add(routeSearch(S.net, f, t, { transfer: w }));
  // 出発・到着駅から隣の駅へ歩く変種(例: 有楽町→東京まで歩いて京葉線)。
  // 電車で1駅乗る方が探索コストは安いため通常の候補生成では掘り出せないが、
  // 京葉線東京駅のようにホームが有楽町寄りにある場合は徒歩の方が自然なことがある。
  const walkVar = (r, w, atStart) => {
    if (!r?.segs.length) return null;
    const segs = r.segs.map(x => ({ ...x, stations: [...x.stations] }));
    const info = { from: atStart ? stNorm(f) : w.to, to: atStart ? w.to : stNorm(t), mins: w.mins, meters: w.meters, wcMins: w.wcMins };
    if (atStart) segs[0].walkBefore = info;
    return { segs, stops: r.stops, transfers: r.transfers, walks: [info, ...(r.walks || [])], walkAfter: atStart ? r.walkAfter : info, walkVariant: true };
  };
  for (const w of S.net.walk?.get(stNorm(f)) || [])
    if ((w.mins ?? 4) <= 15 && stNorm(w.to) !== stNorm(t)) add(walkVar(routeSearch(S.net, w.to, t, { transfer: 6 }), w, true));
  for (const w of S.net.walk?.get(stNorm(t)) || [])
    if ((w.mins ?? 4) <= 15 && stNorm(w.to) !== stNorm(f)) add(walkVar(routeSearch(S.net, f, w.to, { transfer: 6 }), w, false));
  // 最適経路の途中駅で別路線に乗り換える変種(例: 京葉線→南船橋で武蔵野線)。
  // 同じ路線の並びになる変種は、乗換えが一番遅いものだけ残して似た候補で埋まらないようにする。
  const variants = new Map();
  const combine = (a, b) => {
    const segs = [];
    for (const x of [...a, ...b]) {
      const last = segs.at(-1);
      if (last && last.line === x.line) { last.stations = [...last.stations, ...x.stations.slice(1)]; last.to = x.to; last.stops = last.stations.length - 1; }
      else segs.push({ ...x, stations: [...x.stations] });
    }
    const out = segs.filter(x => x.stops > 0);
    return { segs: out, stops: out.reduce((a2, x) => a2 + x.stops, 0), transfers: Math.max(0, out.length - 1) };
  };
  primary.segs.forEach((seg, si) => {
    for (const s of seg.stations.slice(1)) {
      if (stNorm(s) === stNorm(t)) continue;
      // 途中駅が同名別駅(小川町など)でも、最適経路で通る方の駅(同じグループの路線)として扱う
      const occ = S.net.st.get(stNorm(s)) || [], g0 = occ.find(o => o.line === seg.line)?.g;
      const sSpec = `${stNorm(s)}@${[...new Set(occ.filter(o => o.g === g0).map(o => o.line))].join(',')}`;
      const leg1 = routeSearch(S.net, f, sSpec, { avoid: new Set([seg.line]), transfer: 6 });
      if (leg1 && leg1.segs.at(-1).line !== seg.line) {
        const leg2 = routeSearch(S.net, sSpec, t, { transfer: 6 });
        if (leg2) {
          const r = combine(leg1.segs, leg2.segs);
          const sig = r.segs.map(x => x.line).join('/'), cur = variants.get(sig);
          if (!cur || r.segs[0].stops > cur.segs[0].stops) variants.set(sig, r);
        }
      }
      // 最適経路の途中駅まで来て、残りの最適経路の路線を避ける変種。
      // 例: 東京→坂戸で浦和まで高崎線、そこから埼京線を避けると
      // 南浦和→武蔵野線→北朝霞/朝霞台→東上線 が掘り出せる。
      if (new Set(occ.map(o => o.line)).size < 2) continue;
      const prefix = [...primary.segs.slice(0, si),
        { ...seg, stations: seg.stations.slice(0, seg.stations.indexOf(s) + 1), to: s, stops: seg.stations.indexOf(s) }];
      for (const id of new Set(primary.segs.map(x => x.line))) {
        if (id === seg.line) continue;
        const leg2 = routeSearch(S.net, sSpec, t, { avoid: new Set([id]), transfer: 6 });
        if (leg2) add(combine(prefix, leg2.segs));
      }
    }
  });
  for (const r of variants.values()) add(r);
  // 見つかった候補の路線も順に避けて、別パターン(山手線経由など)を掘り出す
  for (let round = 0; round < 2; round++)
    for (const c of [...seen.values()])
      for (const id of [...new Set(c.segs.map(x => x.line))]) add(routeSearch(S.net, f, t, { avoid: new Set([id]), transfer: 6 }));
  const allLines = [...new Set([...seen.values()].flatMap(c => c.segs.map(x => x.line)))].slice(0, 8);
  for (let i = 0; i < allLines.length; i++) for (let j = i + 1; j < allLines.length; j++)
    add(routeSearch(S.net, f, t, { avoid: new Set([allLines[i], allLines[j]]), transfer: 6 }));
  // 見つかった候補の路線に少しずつペナルティを足して繰り返し探すと、避けるだけでは
  // 掘り出せない別経路(東京→坂戸の有楽町線経由など)も候補に入ってくる。
  const penalty = {};
  for (let i = 0; i < 12; i++) {
    const r = routeSearch(S.net, f, t, { transfer: 6, penalty }); if (!r) break; add(r);
    for (const id of new Set(r.segs.map(x => x.line))) penalty[id] = (penalty[id] || 0) + 6;
  }
  const bad = [...new Set(primary.segs.map(x => x.line))].filter(id => ['suspended', 'delay'].includes(statusOf(id)));
  const detour = bad.length ? routeSearch(S.net, f, t, { avoid: new Set(bad), transfer: 6 }) : null;
  if (detour) add(detour);
  // 所要時間が最適の2倍を超える遠回り候補は原則出さない(妥当な候補を押しのけるため)。
  // 例外: 遅延・見合わせ路線を避ける迂回と、最適より安い最安候補(料金比較のため)。
  const primaryFare = fareValue(primary);
  const rest = [...seen.values()].slice(1).filter(r => estMin(r) <= estMin(primary) * 2
    || (detour && r.segs.map(x => x.line + ':' + x.from + '>' + x.to).join('/') === detour.segs.map(x => x.line + ':' + x.from + '>' + x.to).join('/'))
    || (primaryFare != null && fareValue(r) != null && fareValue(r) < primaryFare));
  const mode = S.rtOpt.mode;
  const baseScore = r => mode === 'cheap' ? (fareValue(r) ?? 1e9) + estMin(r) / 1000
    : mode === 'walk' ? walkMetersOf(r) / 10 + r.transfers * 20 + estMin(r) / 10
    : mode === 'wheelchair' ? r.transfers * 40 + walkMinsOf(r) * 2 + estMin(r)
    : mode === 'transfers' || mode === 'slow' ? r.transfers * 40 + estMin(r)
    : estMin(r) + r.transfers * 2;
  rest.sort((a, b) => baseScore(a) - baseScore(b));
  // 上位5件は、既に選んだ候補と路線・駅が重なるものにペナルティを足して選ぶ。
  // 似た経路(大宮経由の微妙な違い等)で埋まらず、有楽町線・武蔵野線のような
  // 別経路も入るようにするため。料金モードでは安さ優先を崩さない。
  let list = [primary]; const pool = [...rest];
  const linesOf = r => new Set(r.segs.map(x => x.line));
  const stationsOf = r => new Set(r.segs.flatMap(x => x.stations.map(stNorm)));
  while (list.length < 5 && pool.length) {
    let bi = 0, bs = Infinity;
    pool.forEach((r, i) => {
      let shared = 0;
      if (mode !== 'cheap') {
        const usedLines = new Set(list.flatMap(p => [...linesOf(p)])), rs = stationsOf(r);
        shared = [...linesOf(r)].filter(x => usedLines.has(x)).length
          + Math.max(...list.map(p => [...rs].filter(x => stationsOf(p).has(x)).length / Math.max(1, rs.size) * 2));
      }
      const s = baseScore(r) + 8 * shared - (r.walkVariant ? 12 : 0); // 徒歩変種は提案として残しやすくする
      if (s < bs) { bs = s; bi = i; }
    });
    list.push(pool.splice(bi, 1)[0]);
  }
  // 料金比較できるよう、最安候補が落ちていたら末尾と入れ替える
  const priced = [primary, ...rest].map(r => [fareValue(r), r]).filter(([v]) => v != null).sort((a, b) => a[0] - b[0]);
  if (priced.length && !list.includes(priced[0][1])) list = [...list.slice(0, 4), priced[0][1]];
  // 探索コスト順ではなく、時刻表ベースの所要時間を含むモード別スコア順に並べる
  // (例: 東京→坂戸で大宮経由より池袋経由が速ければそちらを先頭に)。
  list.sort((a, b) => baseScore(a) - baseScore(b));
  if (rankByWait) list = rankByWaitTime(list);
  return { list, note };
}
// 経路の徒歩連絡合計(区間の walkBefore + 最後の walkAfter)。データが無い徒歩は推定値で数える。
const walksOf = r => [...r.segs.map(x => x.walkBefore).filter(Boolean), ...(r.walkAfter ? [r.walkAfter] : [])];
const walkMetersOf = r => walksOf(r).reduce((a, w) => a + (w.meters ?? 300), 0);
const walkMinsOf = r => walksOf(r).reduce((a, w) => a + (S.rtOpt.mode === 'wheelchair' ? (w.wcMins ?? (w.mins != null ? w.mins * 1.6 : 7)) : (w.mins ?? 4)), 0);
const delayLinesOf = r => [...new Set(r.segs.map(x => x.line))].filter(id => ['delay', 'suspended'].includes(statusOf(id)));
const delayMin = r => r.segs.reduce((a, sg) => a + (statusOf(sg.line) === 'delay' ? (S.data?.lines?.[sg.line]?.mx || 0) : 0), 0);
// 経由ありの料金は区間ごとに買う前提で合計する(通り過ぎて戻る場合も最短運賃にしない)。
// どちらかの区間が計算できなければ合計も出さない(捏造しない)。
function fareInfoTotal(routes) {
  const fis = routes.map(fareInfo);
  if (fis.some(x => !x)) return null;
  return { ticket: fis.reduce((a, x) => a + x.ticket, 0), ic: fis.every(x => x.ic != null) ? fis.reduce((a, x) => a + x.ic, 0) : null };
}
// 青梅特快は中央線区間では中央特快と同じ停車、青梅線区間では各駅停車と同じ停車のため、
// 区間単独では中央特快/各駅停車が選ばれる。立川直通の経路では両区間とも青梅特快と表示する。
const segTypeOf = (r, i) => {
  const sg = r.segs[i], ty = segInfo(sg)?.type;
  const pair = [sg.line, r.segs[i - 1]?.line, r.segs[i + 1]?.line];
  if ((sg.line === 'jr-chuo-rapid' || sg.line === 'jr-ome')
    && pair.includes('jr-chuo-rapid') && pair.includes('jr-ome')
    && (throughAt(r, i) || throughAt(r, i + 1))
    && ['中央特快', '青梅特快', '各駅停車'].includes(ty)) return '青梅特快';
  return ty;
};
const chipsOf = r => r.segs.map((sg, i) => { const l = LINE_BY_ID[sg.line], ty = segTypeOf(r, i);
    return `<span class="rtchip-st">${esc(stName(sg.from))}</span><span class="rtchip-arrow" aria-hidden="true">›</span>${lineChip(l)}${ty ? `<span class="rtchip-type">${esc(ty)}</span>` : ''}`; }).join('<span class="rtchip-arrow" aria-hidden="true">›</span>')
    + `<span class="rtchip-arrow" aria-hidden="true">›</span><span class="rtchip-st">${esc(stName(r.segs.at(-1).to))}</span>`;
const waitText = w => w >= 60 ? uf('waitHM', Math.floor(w / 60), w % 60) : uf('waitM', w);
// 次の電車まで30分超待つ候補は、その旨を明示する(並びも到着時刻順で下がる)
const longWaitHtml = plan => plan?.kind === 'next' && plan.wait > 30
  ? `<span class="rtcand-warn">⚠ ${esc(uf('longWait', hm(plan.t0), waitText(plan.wait)))}</span>` : '';
// viaInfo があるときは「この区間の候補+滞在+もう一方の選択中区間」の全体を表示する。
// 目的地を通り過ぎた先の経由駅に寄って戻る検索でも、全体の所要・発着が一目で分かるようにするため。
function candCard(r, li, i, plan, minFare, sel, viaInfo = null) {
  const m = viaInfo ? viaInfo.totalMins : estMin(r), dm = viaInfo ? viaInfo.dm : delayMin(r);
  const fi = viaInfo ? viaInfo.fare : fareInfo(r), fv = fi ? (fi.ic ?? fi.ticket) : null;
  const fareTxt = fi ? `${fi.ic != null ? uf('icFare', fi.ic) : uf('ticketFare', fi.ticket)}${fi.ic != null && fi.ticket != null ? ` ・ ${uf('ticketFare', fi.ticket)}` : ''}` : u('fareNoData');
  const dep = viaInfo ? viaInfo.dep : plan.t0;
  const transfers = viaInfo ? viaInfo.transfers : effTransfers(r);
  const xferTotal = viaInfo ? viaInfo.routes.reduce((a, x) => a + transferMins(x), 0) : transferMins(r);
  const bad = viaInfo ? viaInfo.bad : delayLinesOf(r);
  const warn = bad.length ? `<span class="rtcand-warn">⚠ ${bad.map(id => statusOf(id) === 'suspended' ? `${esc(lname(LINE_BY_ID[id]))}: ${esc(u('suspended'))}` : esc(uf('delayMaybeLine', lname(LINE_BY_ID[id])))).join(' / ')}</span>` : '';
  const viaHtml = viaInfo ? `<span class="rtcand-via">${esc(uf('viaBreak', viaInfo.legMins[0], stName(viaInfo.via), Math.max(0, viaInfo.stayUsed), viaInfo.legMins[1]))}${viaInfo.legStarts[0] != null ? `<br>${esc(uf('viaLegTimes', hm(viaInfo.legStarts[0]), hm(viaInfo.legStarts[0] + viaInfo.legMins[0]), hm(viaInfo.legStarts[1]), hm(viaInfo.legStarts[1] + viaInfo.legMins[1])))}` : ''}</span>
    <span class="rtcand-chips">${chipsOf(viaInfo.routes[0])}</span>
    <span class="rtcand-staychip"><span aria-hidden="true">🍚</span> ${esc(uf('stayAt', stName(viaInfo.via), Math.max(0, viaInfo.stayUsed)))}</span>
    <span class="rtcand-chips">${chipsOf(viaInfo.routes[1])}</span>` : `<span class="rtcand-chips">${chipsOf(r)}</span>`;
  return `<button class="rtcand${sel ? ' on' : ''}" data-cand="${li}:${i}" aria-pressed="${sel}">
    <span class="rtcand-top"><span class="rtcand-min">${esc(u('about'))}${m}<small>${esc(u('min'))}</small>${viaInfo ? `<small class="rtcand-total-note">${esc(u('viaTotal'))}</small>` : ''}</span>
    <span class="rtcand-fare">${minFare != null && fv === minFare ? `<span class="rtcand-cheap">${esc(u('cheapest'))}</span>` : ''}${esc(fareTxt)}</span></span>
    <span class="rtcand-times">${dep != null ? `${hm(dep)}${esc(u('depSuffix'))} - ${hm(dep + m + dm)}${esc(u('arrSuffix'))}` : esc(u('noDepData'))} ・ ${esc(transfers ? uf('transfersN', transfers) : u('direct'))}${transfers ? ` ・ ${esc(uf('transferTotal', Math.round(xferTotal)))}` : ''}${dm ? ` ・ ${esc(uf('delayIncl', m + dm))}` : ''}</span>
    ${li === 0 ? longWaitHtml(plan) : ''}${!viaInfo && walksOf(r).length ? `<span class="rtcand-walk">${walkIconSvg}<span>${esc(uf('walkInfo', Math.round(walkMinsOf(r)), walkMetersOf(r)))}</span></span>` : ''}${viaHtml}${warn}</button>`;
}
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
  if (S.rtOpt.mode !== 'cheap') return { r: routeSearch(S.net, from, to, { avoid, transfer: mode.transfer }), note: mode.noteKey ? u(mode.noteKey) : '' };
  // 料金が安い: 重み違い・迂回で候補を作り、運賃が計算できるものの中で最安を選ぶ
  const cands = [], seen = new Set();
  const add = r => { if (!r) return; const k = r.segs.map(x => x.line + ':' + x.from + '>' + x.to).join('/'); if (!seen.has(k)) { seen.add(k); cands.push(r); } };
  for (const t of [2.3, 6, 15, 30]) add(routeSearch(S.net, from, to, { avoid, transfer: t }));
  const base = cands[1] || cands[0];
  if (base) for (const id of [...new Set(base.segs.map(x => x.line))]) add(routeSearch(S.net, from, to, { avoid: new Set([...avoid, id]), transfer: 6 }));
  const priced = cands.map(r => [fareValue(r), r]).filter(([v]) => v != null).sort((a, b) => a[0] - b[0] || estMin(a[1]) - estMin(b[1]));
  if (priced.length) return { r: priced[0][1], note: '' };
  return { r: base || null, note: u('cheapNote') };
}
function rtOptSheetHtml() {
  const o = S.rtOpt;
  return `<div class="rtsheet-bg" data-rtoptclose="1"><div class="rtsheet" role="dialog" aria-modal="true" aria-label="${esc(u('rtOptions'))}" data-rtoptpanel="1">
    <div class="rtsheet-head"><h3>${esc(u('rtOptions'))}</h3><button class="ib" data-rtoptclose="1" aria-label="${esc(u('close'))}">✕</button></div>
    ${Object.entries(RT_MODES).map(([k, m]) => `<button class="rtopt-row${o.mode === k ? ' on' : ''}" data-rtmode="${k}" aria-pressed="${o.mode === k}"><span>${esc(u('mode_' + k))}${m.subKey ? `<small>${esc(u(m.subKey))}</small>` : ''}</span><span class="rtopt-check" aria-hidden="true">${o.mode === k ? '✓' : ''}</span></button>`).join('')}
    <div class="rtopt-via">
      <h4>${esc(u('viaTitle'))}</h4>
      <label class="rtvialabel">${esc(u('viaStation'))} <input id="rtVia" data-stinput="1" placeholder="${esc(u('viaPh'))}" value="${esc(o.via || '')}" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list"><span class="stsug" role="listbox" hidden></span></label>
      <label>${esc(u('viaDep'))} <input type="time" id="rtViaDep" value="${esc(o.viaDep || '')}"></label>
      <label>${esc(u('stay'))} <select id="rtStay">${[30, 45, 60, 90, 120].map(n => `<option value="${n}"${+o.stay === n ? ' selected' : ''}>${esc(uf('stayMin', n))}</option>`).join('')}</select></label>
      <small>${esc(u('viaNote'))}</small>
    </div>
  </div></div>`;
}
const saveRtOpt = () => store.set('rtOpt', S.rtOpt);
// オプション変更を即反映して自動検索する(「この条件で検索」ボタンは廃止)。
// シート内の入力値も取り込んでから保存し、シートを閉じて結果を見せる。
// 出発・到着が未入力なら renderRtOut が何も出さない(エラーなし)。
function applyRtOpt() {
  if ($('#rtVia')) S.rtOpt.via = $('#rtVia').value.trim();
  if ($('#rtStay')) S.rtOpt.stay = +$('#rtStay').value || 60;
  if ($('#rtViaDep')) S.rtOpt.viaDep = $('#rtViaDep').value || '';
  if ($('#rtFrom')) S.rt.from = $('#rtFrom').value.trim();
  if ($('#rtTo')) S.rt.to = $('#rtTo').value.trim();
  if ($('#rtDep')) { if (S.rtOpt.timeMode === 'arr') S.rtOpt.arr = $('#rtDep').value || ''; else S.rtDep = $('#rtDep').value || ''; }
  saveRtOpt(); S.rtDetail = null; mount(); renderRtOut();
}

// 徒歩区間: 参考画像風に青い点線+歩く人アイコン(SVG)+「徒歩 / 約○分、○m」
const walkIconSvg = '<svg class="walk-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="13.5" cy="3.2" r="2.1" fill="currentColor"/><path d="M12.8 6.2 10.4 10l2.2 2.4.7 4.2 2.5 4.3M10.4 10l-2.7 2.2M12.6 12.4l-2.9 1.5-1 4.6M12.8 6.2l2.4 2 2.8.7M10.4 10l-1.8-2.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const walkMinsFor = w => Math.round(S.rtOpt.mode === 'wheelchair' ? (w.wcMins ?? (w.mins != null ? w.mins * 1.6 : 7)) : (w.mins ?? 4));
function walkRowHtml(w, mins) {
  const sub = w.meters != null ? uf('walkSub', mins, w.meters) : uf('walkSubEst', mins);
  return `<div class="rtv-row rtv-walkrow"><span class="rtv-walk-ic">${walkIconSvg}</span><span class="rtv-rail walk-rail"></span><span class="rtv-walk-body"><span class="rtv-walk-label">${esc(u('walkLabel'))}</span><span class="rtv-walk-sub">${esc(sub)}</span></span></div>`;
}
// 乗り換え時間の内訳: 徒歩分 + 待ち分(rtWait)。表示の合計はこの2つの和にそろえる。
// 徒歩連絡データが無くても駅名が変わる乗換えは徒歩分を推定で数える(waitAtと同じ前提)。
// 直通運転のある路線境界(会社・路線を跨いでも乗り換えなしで通る)。
// 種別によって直通しないもの(東上線快速急行は池袋止まり等)は deny で除く。
// 一覧に無い境界は通常の乗り換えとして扱う(直通と断定しない)。
const THROUGH = [
  ['tobu-tojo', 'tm-yurakucho', '和光市', /快速急行|Fライナー|川越特急|TJライナー/],
  ['tobu-tojo', 'tm-fukutoshin', '和光市', /準急|川越特急|TJライナー/],
  ['seibu-ikebukuro', 'tm-yurakucho', '小竹向原'], ['seibu-ikebukuro', 'tm-fukutoshin', '小竹向原'],
  ['tokyu-toyoko', 'tm-fukutoshin', '渋谷'], ['tokyu-denentoshi', 'tm-hanzomon', '渋谷'],
  ['tokyu-meguro', 'tm-namboku', '目黒'], ['tokyu-meguro', 'toei-mita', '目黒'],
  ['jr-chuo-sobu', 'tm-tozai', '中野'], ['jr-chuo-sobu', 'tm-tozai', '西船橋'],
  ['keio-main', 'toei-shinjuku', '新宿'], ['keio-new', 'toei-shinjuku', '新宿'],
  ['odakyu-odawara', 'tm-chiyoda', '代々木上原'],
  ['keisei-oshiage', 'toei-asakusa', '押上'], ['tobu-isesaki', 'tm-hanzomon', '押上'],
  ['jr-keihin-tohoku', 'jr-negishi', '横浜'], ['jr-chuo-rapid', 'jr-ome', '立川'],
  ['sotetsu-main', 'jr-saikyo', '羽沢横浜国大'], ['sotetsu-shinyokohama', 'tokyu-shinyokohama', '新横浜'],
  ['toei-asakusa', 'keikyu-main', '泉岳寺'], ['keikyu-main', 'keikyu-airport', '京急蒲田'],
  ['jr-yokosuka', 'jr-sobu-rapid', '東京'], ['jr-joban-rapid', 'jr-ueno-tokyo', '上野'],
];
function throughAt(r, i) {
  if (!i || r.segs[i]?.walkBefore) return false;
  const a = r.segs[i - 1], b = r.segs[i];
  if (stNorm(a.to) !== stNorm(b.from)) return false;
  const hit = THROUGH.find(([x, y, st]) => stNorm(st) === stNorm(b.from)
    && ((x === a.line && y === b.line) || (x === b.line && y === a.line)));
  if (!hit) return false;
  const deny = hit[3], ty = segInfo(a)?.type || segInfo(b)?.type;
  return !(deny && ty && deny.test(ty));
}
const effTransfers = r => Math.max(0, r.transfers - r.segs.filter((_, i) => throughAt(r, i)).length);
function transferInfo(r, i) {
  if (throughAt(r, i)) return { walk: 0, wait: 0, total: 0, through: true };
  const wb = r.segs[i]?.walkBefore;
  const walk = wb ? walkMinsFor(wb)
    : (i && stNorm(r.segs[i - 1].to) !== stNorm(r.segs[i].from) ? (S.rtOpt.mode === 'wheelchair' ? 7 : 4) : 0);
  const wait = i ? rtWait() : 0;
  return { walk, wait, total: walk + wait };
}
const transferLabel = info => info.through ? u('throughTrain') : info.walk
  ? uf('transferBreak', info.total, info.walk, info.wait)
  : uf('transferMins', info.total);
// 経路表示: ジョルダン風・縦1本ライン。途中駅は折りたたみ、乗換駅は大きくグレー表示。
function verticalHtml(r, t0, dm = 0) {
  let cum = 0;
  const time = m => t0 != null ? `<span class="rtv-time">${hm(t0 + m)}</span>` : '<span class="rtv-time"></span>';
  // 徒歩だけの経路(幕張本郷->京成幕張本郷など): 出発駅・徒歩・到着駅だけを表示する
  if (!r.segs.length && r.walkAfter) {
    const w = r.walkAfter, wm = walkMinsFor(w);
    return `<ol class="rtvert"><li class="rtv-seg"><div class="rtv-row rtv-head">${time(0)}<span class="rtv-rail walk-rail"><i class="rtv-node start"></i></span><span class="rtv-st big">${esc(stName(w.from))}</span><span class="rtv-tag">${esc(u('departure'))}</span></div>${walkRowHtml(w, wm)}<div class="rtv-row rtv-head">${time(wm + dm)}<span class="rtv-rail walk-rail"><i class="rtv-node goal"></i></span><span class="rtv-st big">${esc(stName(w.to))}</span><span class="rtv-tag goal-tag">${esc(u('arrival'))}</span></div></li></ol>`;
  }
  // 区間ごとの丸めで合計がサマリーの所要時間(estMin)とずれないよう、差分を最長区間で調整する
  const segMins = r.segs.map(sg => Math.max(1, Math.round(segMinutes(sg))));
  // estMin には乗換え・最初/最後の徒歩も含まれるので、乗車分の差だけを区間で調整する
  // (徒歩分まで最長区間に寄せると到着時刻が二重計上になる)。
  const edgeWalk = (r.segs[0].walkBefore ? walkMinsFor(r.segs[0].walkBefore) : 0)
    + (r.walkAfter ? walkMinsFor(r.walkAfter) : 0);
  const rideDiff = (estMin(r) - transferMins(r) - edgeWalk) - segMins.reduce((a, b) => a + b, 0);
  // 遅れは到着行にまとめて足さず、遅れている区間の後に時刻へ反映する
  // (最後の区間が約9分なのに到着だけ大きく跳ぶ表示を防ぐ)。
  const segDelay = sg => statusOf(sg.line) === 'delay' ? (S.data?.lines?.[sg.line]?.mx || 0) : 0;
  if (segMins.length) { const k = segMins.indexOf(Math.max(...segMins)); segMins[k] = Math.max(1, segMins[k] + rideDiff); }
  const rows = r.segs.map((sg, i) => {
    const l = LINE_BY_ID[sg.line], st = statusOf(sg.line), last = i === r.segs.length - 1;
    const pc = i ? LINE_BY_ID[r.segs[i - 1].line].color : l.color;
    const segMin = segMins[i];
    const wb = sg.walkBefore;
    const wbMins = wb ? walkMinsFor(wb) : 0;
    const head = i === 0
      ? `<div class="rtv-row rtv-head">${time(cum)}<span class="rtv-rail${wb ? ' walk-rail' : ''}"><i class="rtv-node start"></i></span><span class="rtv-st big">${esc(stName(sg.walkBefore?.from || sg.from))}</span><span class="rtv-tag">${esc(u('departure'))}</span></div>${wb ? `${walkRowHtml(wb, wbMins)}<div class="rtv-row rtv-head">${time(cum + wbMins)}<span class="rtv-rail"><i class="rtv-node xfer"></i></span><span class="rtv-st big xfer-name">${esc(stName(sg.from))}</span></div>` : ''}`
      : (() => { const ti = transferInfo(r, i);
          // 到着駅の行に乗り換え合計(徒歩+待ち)を出し、徒歩連絡があれば徒歩行→乗車駅の行とつなぐ。
          // 到着時刻 + 乗り換え合計 = 次の路線の発時刻(下の路線行)になる。
          return wb
            ? `<div class="rtv-row rtv-head">${time(cum)}<span class="rtv-rail xfer-rail"><i class="rtv-node xfer"></i></span><span class="rtv-st big xfer-name">${esc(stName(wb.from))}</span><span class="rtxfer">${esc(u('transfer'))}</span><span class="rtv-wait">${esc(transferLabel(ti))}</span></div>${walkRowHtml(wb, wbMins)}<div class="rtv-row rtv-head">${time(cum + wbMins)}<span class="rtv-rail"><i class="rtv-node xfer"></i></span><span class="rtv-st big xfer-name">${esc(stName(sg.from))}</span></div>`
            : `<div class="rtv-row rtv-head">${time(cum)}<span class="rtv-rail xfer-rail"><i class="rtv-node xfer"></i></span><span class="rtv-st big xfer-name">${esc(stName(sg.from))}</span><span class="rtxfer">${esc(ti.through ? u('throughTrain') : u('transfer'))}</span>${ti.through ? '' : `<span class="rtv-wait">${esc(transferLabel(ti))}</span>`}</div>`;
        })();
    cum += i ? waitAt(r, i) : wbMins;
    const info = segInfo(sg);
    const stopNames = info?.stops?.length > 1 ? info.stops : sg.stations;
    const typeLabel = segTypeOf(r, i) || (info?.skipped > 0 ? u('expressStops') : '');
    const line = `<div class="rtv-row rtv-line">${time(cum)}<span class="rtv-rail"></span>${lineChip(l, 'lg')}${typeLabel ? `<span class="rtchip-type">${esc(typeLabel)}</span>` : ''}<span class="rtstops">${esc(uf('stopsMin', stopNames.length - 1, segMin))}</span>${pill(st)}</div>`;
    const midNames = stopNames.slice(1, -1);
    const midRows = midNames.map((n, j) =>
      `<div class="rtv-row rtv-mid">${time(cum + Math.round(segMin * (j + 1) / Math.max(1, stopNames.length - 1)))}<span class="rtv-rail"><i class="rtv-node mid"></i></span><span class="rtv-st">${esc(stName(n))}</span></div>`).join('');
    const mids = midNames.length
      ? `<details class="rtv-mids"><summary class="rtv-row rtv-fold" aria-label="${esc(uf('midAria', midNames.length))}"><span class="rtv-time"></span><span class="rtv-rail"><i class="rtv-node fold"></i></span><span class="rtv-fold-label"><span class="rtv-fold-show">${esc(uf('showMid', midNames.length))}</span><span class="rtv-fold-hide">${esc(u('hideMid'))}</span><small>${esc(stName(midNames[0]))}${midNames.length > 1 ? `〜${esc(stName(midNames.at(-1)))}` : ''}</small></span><span class="rtv-chev" aria-hidden="true"></span></summary>${midRows}</details>`
      : '';
    cum += segMin + segDelay(sg);
    const wa = last ? r.walkAfter : null;
    const waMins = wa ? walkMinsFor(wa) : 0;
    const goal = last ? `${wa ? walkRowHtml(wa, waMins) : ''}<div class="rtv-row rtv-head">${time(cum + waMins)}<span class="rtv-rail${wa ? ' walk-rail' : ''}"><i class="rtv-node goal"></i></span><span class="rtv-st big">${esc(stName(wa?.to || sg.to))}</span><span class="rtv-tag goal-tag">${esc(u('arrival'))}</span></div>` : '';
    return `<li class="rtv-seg" style="--c:${l.color};--pc:${pc}">${head}${line}${mids}${goal}</li>`;
  }).join('');
  return `<ol class="rtvert">${rows}</ol>`;
}
const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
// 所要時間: 時刻表の実測時間(segment-times.json / 駅時刻表マッチング)を優先し、
// 無い区間は駅間距離、最後に駅数×路線種別の目安で推定する(js/duration.js)。
// データが揃うまでは従来の駅数推定で表示し、読み込み後に再描画される。
let durModel = null, segTimesData = null, jrKmData = null;
function refreshDuration() {
  durModel = createDuration({ net: S.net, tt, segTimes: segTimesData, jrKm: jrKmData });
}
const segInfo = sg => durModel ? durModel.segMinutes(sg) : null;
const segMinutes = sg => durModel ? durModel.segMinutes(sg).mins : sg.stops * minPerStop(sg.line);
// 乗換え待ち。徒歩連絡(北朝霞⇔朝霞台など駅名が変わる乗換え)は歩行分を上乗せする。
// 表示する乗り換え合計(transferInfo)と時刻計算を一致させるため、徒歩分は丸めて数える。
const waitAt = (r, i) => transferInfo(r, i).total;
const transferMins = r => r.segs.reduce((a, sg, i) => a + (i ? waitAt(r, i) : 0), 0);
const estMin = r => durModel ? durModel.routeMinutes(r, (rr, i) => throughAt(rr, i) ? 0 : rtWait(), { wheelchair: S.rtOpt.mode === 'wheelchair' }).mins
  : Math.round(r.segs.reduce((a, sg) => a + sg.stops * minPerStop(sg.line), 0) + transferMins(r));
function delayNote(r) {
  const ds = r.segs.map(s => ({ id: s.line, st: statusOf(s.line), d: S.data?.lines?.[s.line] })).filter(x => x.st === 'delay' || x.st === 'suspended');
  if (!ds.length) return '';
  return `<p class="rtwarn s-${ds.some(x => x.st === 'suspended') ? 'suspended' : 'delay'}"><span class="rtwarn-ic" aria-hidden="true">!</span><span>${ds.map(x => `${esc(lname(LINE_BY_ID[x.id]))}: ${x.st === 'suspended' ? u('suspended') : x.d?.u ? u('delayMaybe') : (x.d?.mx ? uf('delayMax', x.d.mx) : u('delayUnknown'))}`).join('<br>')}</span></p>`;
}
// 候補ごとの発時刻プラン。kind: spec=指定/逆算した時刻, next=時刻表の次の電車,
// est=滞在後の目安(時刻表データなし), none=発時刻データなし(捏造しない)
function depPlan(r, t0, label = '', baseIfNone = undefined) {
  if (t0 != null) return { t0, kind: 'spec', label: label || u('specDep') };
  const base = baseIfNone !== undefined ? baseIfNone : (() => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); })();
  const nx = nextTrainList(r, base);
  if (nx?.list.length) return { t0: nx.list[0][0], kind: 'next', label: u('nextTrain'), wait: nx.list[0][0] - base };
  if (baseIfNone !== undefined) return { t0: base, kind: 'est', label: u('stayEst') };
  return { t0: null, kind: 'none', label: u('noDepData') };
}
const rtSummary = (r, m, dm, plan) => `
    <div class="rtsum">
      <div class="rtbig"><small>${esc(u('duration'))}</small>${esc(u('about'))}${m}<small>${esc(u('min'))}</small></div>
      <div class="rtsum-sub">
        ${plan.t0 != null ? `<div class="rttimes"><b>${hm(plan.t0)}</b>${esc(u('depSuffix'))}<span class="rtarrow" aria-hidden="true">→</span><b>${hm(plan.t0 + m + dm)}</b>${esc(u('arrSuffix'))}<small>(${esc(uf('arrEst', plan.label))})</small></div>`
          : `<div class="rttimes rttimes-none">${esc(u('noDepText'))}<small>${esc(u('durationOnly'))}</small></div>`}
        ${longWaitHtml(plan)}
        <div class="rtmeta">${esc(uf('stopsTransfers', r.stops, effTransfers(r)))}${dm ? ` ・ <span class="rtdelay">${esc(uf('delayIncl', m + dm))}</span>` : ''}</div>
        ${fareHtml(r)}${nextTrains(r, plan.t0)}
      </div>
    </div>`;
const gmapsBtn = r => {
  const st = n => encodeURIComponent(/駅$/.test(n) ? n : n + '駅');
  const url = `https://www.google.com/maps/dir/?api=1&origin=${st(r.segs[0].from)}&destination=${st(r.segs.at(-1).to)}&travelmode=transit`;
  return `<div class="rtgbar"><a class="btn tonal rtgmaps" href="${url}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-10.4A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.6C18.5 15.4 12 21 12 21Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10.6" r="2.3" fill="currentColor"/></svg>${esc(u('gmaps'))}</a></div>`;
};
const routeCard = (r, title, cls = '', planIn = undefined) => {
  const m = estMin(r), dm = r.segs.reduce((a, s) => a + (statusOf(s.line) === 'delay' ? (S.data?.lines?.[s.line]?.mx || 0) : 0), 0);
  const plan = planIn && typeof planIn === 'object' ? planIn
    : depPlan(r, planIn !== undefined ? planIn : (S.rtOpt.timeMode !== 'arr' && S.rtDep ? +S.rtDep.slice(0, 2) * 60 + +S.rtDep.slice(3, 5) : null));
  const badge = plan.t0 != null
    ? `<span class="rtdep-badge">${esc(plan.kind === 'next' ? uf('badgeNext', hm(plan.t0)) : uf('badgeDep', hm(plan.t0)))}</span>`
    : `<span class="rtdep-badge none">${esc(u('noDepData'))}</span>`;
  const note = plan.kind === 'none' ? u('noteNone') : u('notePlan');
  return `<div class="rcard ${cls}"><div class="rthead"><h3>${esc(title)}</h3>${badge}</div>${rtSummary(r, m, dm, plan)}${delayNote(r)}${verticalHtml(r, plan.t0, dm)}<p class="rtsmall">${note}</p>${gmapsBtn(r)}</div>`;
};
function renderRtOut() {
  const el = $('#rtOut'); if (!el) return;
  const { from, to } = S.rt; if (!from || !to) { el.innerHTML = ''; return; }
  if (!S.net) { el.innerHTML = ''; return; }
  const via = (S.rtOpt.via || '').trim(), stay = +S.rtOpt.stay || 60;
  const legs = via && resolveStation(via) !== resolveStation(from) && resolveStation(via) !== resolveStation(to) ? [[from, via], [via, to]] : [[from, to]];
  // 時刻指定の有無を先に判定する。指定があるときは待ち時間で候補の並びを変えない。
  const toMin0 = v => v ? +v.slice(0, 2) * 60 + +v.slice(3, 5) : null;
  const timeSpecified = (S.rtOpt.timeMode === 'arr' ? toMin0(S.rtOpt.arr) : toMin0(S.rtDep)) != null
    || (legs.length > 1 && toMin0(S.rtOpt.viaDep) != null);
  const results = [];
  for (const [li, [f, t]] of legs.entries()) {
    // 経由2区間目は出発が滞在後になるので、今からの待ち時間では並べ替えない。
    // 同名別駅のラベルは路線付き指定に変えて検索する(表示はラベルのまま)。
    const { list, note } = routeCandidates(resolveStation(f), resolveStation(t), li === 0 && !timeSpecified);
    if (!list.length) { el.innerHTML = `<p class="rtnote">${esc(uf('notFound', [f, t].filter(n => !S.net.st.has(stNorm(n))).map(n => `「${n}」`).join('')))}</p>`; return; }
    results.push({ f, t, list, r: list[0], note, mins: estMin(list[0]) });
  }
  const selKey = legs.map(([f, t]) => f + '>' + t).join('|') + '|' + S.rtOpt.mode;
  if (S.rtSel?.key !== selKey) S.rtSel = { key: selKey, idx: [0, 0] };
  const selIdx = () => results.map((res, li) => Math.min(S.rtSel.idx[li] || 0, res.list.length - 1));
  const selRoutes = () => selIdx().map((i, li) => results[li].list[i]);
  const selMins = () => selRoutes().map(estMin);
  // 時刻指定: 出発指定 / 到着希望から逆算 / 経由駅出発時刻の固定。いずれも所要時間の目安計算。
  // 経由ありは選択中の両区間+滞在で逆算する(目的地を通り過ぎて戻る場合も同じ)。
  const toMin = v => v ? +v.slice(0, 2) * 60 + +v.slice(3, 5) : null;
  const arrT = S.rtOpt.timeMode === 'arr' ? toMin(S.rtOpt.arr) : null;
  const depT = S.rtOpt.timeMode !== 'arr' ? toMin(S.rtDep) : null;
  const viaDepT = legs.length > 1 ? toMin(S.rtOpt.viaDep) : null;
  const starts = [null, null]; let stayActual = stay, timeNote = '';
  if (legs.length === 1) {
    starts[0] = depT != null ? depT : (arrT != null ? arrT - selMins()[0] : null);
    if (arrT != null) timeNote = uf('timeNoteArr', hm(arrT));
  } else if (viaDepT != null) {
    starts[1] = viaDepT;
    starts[0] = depT != null ? depT : viaDepT - stay - selMins()[0];
    stayActual = viaDepT - (starts[0] + selMins()[0]);
    if (stayActual < 0) timeNote = u('viaDepEarly');
    else if (arrT != null && viaDepT + selMins()[1] > arrT) timeNote = uf('viaDepLate', hm(viaDepT), hm(viaDepT + selMins()[1]));
  } else {
    const totalMins = selMins()[0] + stay + selMins()[1];
    starts[0] = depT != null ? depT : (arrT != null ? arrT - totalMins : null);
    if (starts[0] != null) starts[1] = starts[0] + selMins()[0] + stay;
    if (arrT != null) timeNote = uf('timeNoteArrStay', hm(arrT), stay);
  }
  // 候補ごとの発時刻: 時刻指定があればその時刻、無ければ時刻表の「次の電車」。
  // 経由ありで時刻未指定の2区間目は、1区間目の到着目安+滞在以降の次の電車を探す。
  const legLabel = li => li === 0
    ? (depT != null ? u('specDep') : arrT != null ? u('arrCalc') : viaDepT != null ? u('viaDepCalc') : '')
    : (viaDepT != null ? u('viaDepSpec') : u('stayEst'));
  const candPlans = results.map((res, li) => res.list.map(r => depPlan(r, starts[li], legLabel(li))));
  const plans = [candPlans[0][selIdx()[0]]];
  if (legs.length > 1) {
    if (starts[1] != null) plans[1] = candPlans[1][selIdx()[1]];
    else if (plans[0].t0 != null) {
      const base = plans[0].t0 + selMins()[0] + stay;
      candPlans[1] = results[1].list.map(r => depPlan(r, null, '', base));
      plans[1] = candPlans[1][selIdx()[1]];
      stayActual = plans[1].t0 - (plans[0].t0 + selMins()[0]);
    } else { candPlans[1] = results[1].list.map(() => ({ t0: null, kind: 'none', label: u('noDepData') })); plans[1] = candPlans[1][0]; }
  }
  // 経由あり候補の全体像: この区間の候補+滞在+もう一方の選択中区間。
  // 到着希望の逆算は候補ごとの全体所要で計算するので、候補を変えても到着希望に合う。
  const overallFor = (li, cand, candIdx) => {
    if (legs.length < 2) return null;
    const routes = li === 0 ? [cand, selRoutes()[1]] : [selRoutes()[0], cand];
    const legMins = routes.map(estMin);
    let stayUsed = stay, dep = null, legStarts = [null, null];
    if (viaDepT != null) {
      stayUsed = depT != null ? viaDepT - (depT + legMins[0]) : stay;
      legStarts = [depT != null ? depT : viaDepT - stay - legMins[0], viaDepT];
      dep = legStarts[0];
    } else if (arrT != null) {
      dep = arrT - (legMins[0] + stay + legMins[1]);
      legStarts = [dep, dep + legMins[0] + stay];
    } else if (depT != null) {
      dep = depT;
      legStarts = [dep, dep + legMins[0] + stay];
    } else {
      dep = li === 0 ? candPlans[0][candIdx]?.t0 : plans[0].t0;
      if (dep != null) {
        // 選択中の組み合わせでは2区間目の「次の電車」に合わせ、滞在が伸びた分も全体に含める
        const leg2Start = (li === 1 ? candPlans[1][candIdx]?.t0 : (candIdx === selIdx()[0] ? plans[1]?.t0 : null));
        if (leg2Start != null) { legStarts = [dep, leg2Start]; stayUsed = leg2Start - (dep + legMins[0]); }
        else legStarts = [dep, dep + legMins[0] + stay];
      }
    }
    return { via, routes, legMins, stayUsed, dep, legStarts,
      totalMins: legMins[0] + stayUsed + legMins[1],
      dm: routes.reduce((a, r) => a + delayMin(r), 0),
      transfers: routes.reduce((a, r) => a + effTransfers(r), 0),
      fare: fareInfoTotal(routes),
      bad: [...new Set(routes.flatMap(delayLinesOf))] };
  };
  const overallHtml = o => !o ? '' : `<p class="rtnote rtvia-total">${esc(o.dep != null
    ? uf('viaOverall', hm(o.dep), hm(o.dep + o.totalMins + o.dm), o.totalMins, o.legMins[0], Math.max(0, o.stayUsed), o.legMins[1])
    : uf('viaOverallNoTime', o.totalMins, o.legMins[0], Math.max(0, o.stayUsed), o.legMins[1]))}</p>`;
  const syncPlansToOverall = () => {
    if (legs.length < 2) return null;
    const o = overallFor(0, selRoutes()[0], selIdx()[0]);
    if (o.dep != null) { plans[0] = { ...plans[0], t0: o.legStarts[0] }; plans[1] = { ...plans[1], t0: o.legStarts[1] }; }
    stayActual = o.stayUsed;
    return o;
  };
  let overallSel = syncPlansToOverall();
  // 候補タップ時は一覧の下ではなく詳細画面に切り替える(戻ると検索条件・スクロール位置を保持)
  if (S.rtDetail && (!S.rtDetail.key || S.rtDetail.key === selKey)) {
    S.rtDetail.key = selKey;
    const li = Math.min(S.rtDetail.li || 0, results.length - 1), res = results[li];
    const sel = Math.min(S.rtDetail.i || 0, res.list.length - 1), r = res.list[sel];
    S.rtSel.idx[li] = sel;
    overallSel = syncPlansToOverall();
    const bad = delayLinesOf(r);
    const title = legs.length > 1 ? uf('legTitle', li + 1, stName(res.f), stName(res.t)) : u('mode_' + (RT_MODES[S.rtOpt.mode] ? S.rtOpt.mode : 'best'));
    el.innerHTML = `<div class="rtdetail"><div class="rtdetail-head"><button class="btn tonal rtback" data-rtback="1"><span aria-hidden="true">‹</span>${esc(u('backList'))}</button><span class="rtdetail-route">${esc(stName(from))} → ${esc(stName(to))}</span></div>`
      + overallHtml(overallSel)
      + (timeNote ? `<p class="rtnote rtoptnote">${esc(timeNote)}</p>` : '') + (res.note ? `<p class="rtnote rtoptnote">${esc(res.note)}</p>` : '')
      + routeCard(r, bad.length ? `${title}(${u('affected')})` : title, '', plans[li])
      + (legs.length > 1 ? `<p class="rtstay"><span aria-hidden="true">🍚</span> ${esc(uf('stayAt', stName(via), Math.max(0, stayActual)))}${plans[0].t0 != null && plans[1].t0 != null ? esc(uf('stayTimes', hm(plans[0].t0 + selMins()[0]), hm(plans[1].t0))) : ''}</p>` : '')
      + `<div class="rtsavebar"><button class="btn tonal rtsave" data-rsave="1"><span aria-hidden="true">★</span>${esc(u('saveMy'))}</button></div></div>`;
    return;
  }
  if (S.rtDetail) S.rtDetail = null;
  let html = overallHtml(overallSel) + (timeNote ? `<p class="rtnote rtoptnote">${esc(timeNote)}</p>` : '');
  results.forEach(({ f, t, list, note }, li) => {
    const sel = selIdx()[li];
    if (note) html += `<p class="rtnote rtoptnote">${esc(note)}</p>`;
    const overalls = legs.length > 1 ? list.map((c, i) => overallFor(li, c, i)) : null;
    const fares = (overalls ? overalls.map(o => o.fare ? (o.fare.ic ?? o.fare.ticket) : null) : list.map(fareValue)).filter(v => v != null);
    const minFare = fares.length > 1 ? Math.min(...fares) : null;
    const head = legs.length > 1 ? `${uf('legTitle', li + 1, stName(f), stName(t))} ・ ${uf('candTitle', list.length)}` : uf('candTitle', list.length);
    html += `<h3 class="rtcand-head">${esc(head)}<small>${esc(u('candTap'))}</small></h3><div class="rtcands">${list.map((c, i) => candCard(c, li, i, candPlans[li][i], minFare, i === sel, overalls?.[i] || null)).join('')}</div>`;
    const primaryBad = delayLinesOf(list[0]);
    if (primaryBad.length && !list.some(c => !delayLinesOf(c).length)) html += `<p class="rtnote">${esc(u('altNone'))}</p>`;
    if (li + 1 < legs.length) html += `<p class="rtstay"><span aria-hidden="true">🍚</span> ${esc(uf('stayAt', stName(via), Math.max(0, stayActual)))}${plans[0].t0 != null && plans[1].t0 != null ? esc(uf('stayTimes', hm(plans[0].t0 + selMins()[0]), hm(plans[1].t0))) : ''}</p>`;
  });
  html += `<div class="rtsavebar"><button class="btn tonal rtsave" data-rsave="1"><span aria-hidden="true">★</span>${esc(u('saveMy'))}</button></div>`;
  el.innerHTML = html;
}
const DATA_BASE = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/';
let odptFare = null, tt = null, extraTried = false;
async function loadExtra() {
  if (extraTried) return; extraTried = true;
  try {
    const [f, t, sg] = await Promise.all([fetch(DATA_BASE + 'fares.json').then(r => r.ok ? r.json() : null).catch(() => null), fetch(DATA_BASE + 'timetable.json').then(r => r.ok ? r.json() : null).catch(() => null), fetch(DATA_BASE + 'segment-times.json').then(r => r.ok ? r.json() : null).catch(() => null)]);
    if (f) { odptFare = {}; for (const [co, m] of Object.entries(f.fares)) { odptFare[co] = new Map(Object.entries(m).map(([k, v]) => [k.split('|').map(stNorm).sort().join('|'), v])); } }
    // ヶ/ケ表記ゆれ(霞ヶ関など)でキーが割れないよう正規化キーでマージする
    if (t) { tt = new Map(); for (const [k, v] of Object.entries(t.tt)) { const [co, n] = k.split('|'); const key = `${co}|${stNorm(n)}`; tt.set(key, [...(tt.get(key) || []), ...v]); } }
    if (sg) segTimesData = sg;
    refreshDuration();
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
  // 行き先がこの路線の駅順に無い直通列車(例: 東京発府中本町行は京葉線支線経由)も拾う。
  // 海浜幕張発東京行は本線経由なので武蔵野線区間の次の電車には出さない。
  const throughOk = dn => {
    // 京葉線支線(東京〜西船橋)⇔武蔵野線(西船橋〜府中本町)の直通だけ明示的に許可する。
    // 海浜幕張発東京行は本線経由で武蔵野線区間には入らないので、武蔵野線側は西船橋より西から来る区間だけ。
    if (!S.net || !dn) return false;
    const idx = (line, n) => (S.net.lines[line] || []).map(stNorm).indexOf(stNorm(n));
    if (sg.line === 'jr-keiyo-nishifuna' && j > i) { const k = idx('jr-musashino', dn); return k >= 0 && k < idx('jr-musashino', '西船橋'); }
    if (sg.line === 'jr-musashino' && j > i && idx('jr-musashino', sg.stations.at(-1)) <= idx('jr-musashino', '西船橋')) { const k = idx('jr-keiyo-nishifuna', dn); return k >= 0 && k < idx('jr-keiyo-nishifuna', '西船橋'); }
    return false;
  };
  const pats = segTimesData?.pat?.[sg.line]?.[cal];
  for (const [dn, c, enc, ty0, paid] of rows) {
    if (c !== cal || paid) continue; // 有料ライナー・特急は通常候補の次の電車に入れない
    if (sg.line === 'jr-keiyo' && ty0 === '通勤快速') continue; // 2024-03-16廃止。古いデータに残っても出さない
    const ty = ty0 === '通勤特快' ? '通勤特別快速' : ty0; // JR公式の種別名
    const k = order.indexOf(stNorm(dn));
    if (!loop && !((k >= 0 && i >= 0 && j >= 0 && (j > i) === (k > i)) || throughOk(dn))) continue;
    // 種別の停車パターンが分かっていて、この区間の両端に停まらない種別は除く
    // (例: 土休日の中央線快速は高円寺を通過するので高円寺発の候補に出さない)
    if (ty && pats?.some(p => p.t === ty)
      && !pats.some(p => p.t === ty && p.stops.map(stNorm).includes(stNorm(sg.from)) && p.stops.map(stNorm).includes(stNorm(sg.to)))) continue;
    let m = 0; for (const d of enc.split(',').map(Number)) { m += d; if (m >= base) out.push([m, dn, ty || '']); }
  }
  out.sort((a, b) => a[0] - b[0]);
  return out.length ? { list: out.slice(0, 3), cal, station: sg.stations[0] } : null;
}
function nextTrains(r, baseIn = null) {
  const now = new Date();
  const base = baseIn != null ? baseIn : now.getHours() * 60 + now.getMinutes();
  const nx = nextTrainList(r, base); if (!nx) return '';
  return `<p class="rtinfo rtnext"><span class="rtinfo-label">${esc(u('nextTrain'))}</span><span class="rtnext-list">${nx.list.map(([m, d, ty]) => `<span class="rtnext-chip"><b>${hm(m)}</b> ${ty ? `${esc(ty)} ` : ''}${esc(uf('boundFor', stName(d)))}</span>`).join('')}</span><small>${esc(uf('depFrom', stName(nx.station)))}・${esc(uf('diaNote', nx.cal === 'w' ? u('weekday') : u('holiday')))}</small></p>`;
}
let jrFare = null;
async function loadFare() {
  if (jrFare || !FARE_URL) return;
  try { jrKmData = await (await fetch(FARE_URL)).json(); jrFare = indexFare(jrKmData); refreshDuration(); if (S.view === 'route') renderRtOut(); }
  catch (e) { jrFare = null; console.warn('fare load failed', e); }
}
function fareHtml(r) {
  const v = fareInfo(r);
  if (!v) {
    if (r.segs.some(z => LINE_BY_ID[z.line]?.co === 'jre') && !jrFare) return `<p class="rtinfo rtmuted">${esc(u('fareNoJr'))}</p>`;
    if (!odptFare) return `<p class="rtinfo rtmuted">${esc(u('fareLoading'))}</p>`;
    return `<p class="rtinfo rtmuted">${esc(u('fareNASection'))}</p>`;
  }
  const total = v.parts.length === 1 && v.parts[0].co === 'jre'
    ? `${esc(uf('fareJr', v.ticket))}${v.ic != null ? esc(uf('fareIc', v.ic)) : ''}${v.special ? esc(u('fareSpecial')) : ''}`
    : v.ic != null ? esc(uf('fareAdult', v.ticket, v.ic)) : esc(uf('fareTicketOnly', v.ticket));
  // 会社跨ぎは内訳(会社ごとの区間運賃)と連絡割引・注記を出す
  const breakHtml = v.parts.length > 1
    ? `<small class="rtfare-break">${v.parts.map(pt => `${esc(coName({ co: pt.co }))} ${esc(stName(pt.from))}→${esc(stName(pt.to))} ${esc(uf('ticketFare', pt.ticket))}${pt.ic != null ? ` / ${esc(uf('icFare', pt.ic))}` : ''}`).join('<br>')}${v.discount ? `<br>${esc(uf('fareDiscount', v.discount))}` : ''}<br>${esc(u('fareNote'))}</small>` : '';
  return `<p class="rtinfo rtfare"><span class="rtinfo-label">${esc(u('fare'))}</span>${total}${breakHtml}</p>`;
}
function renderMy() {
  const el = $('#myList'); if (el) {
    el.innerHTML = S.myroutes.length ? S.myroutes.map((m, i) => { const w = worst(m.lines);
      return `<div class="rcard"><h3>${esc(m.name)} ${pill(w)}</h3>${m.from ? `<p class="rts">${esc(stName(m.from))} → ${esc(stName(m.to))}</p>` : ''}<ul class="rtchips">${m.lines.map(id => `<li>${lineChip(LINE_BY_ID[id] || { id, ja: id, en: id, color: '#888' })} ${pill(statusOf(id))}</li>`).join('')}</ul>
      <div class="rtact">${m.from ? `<button class="btn tonal" data-rload="${i}">${esc(u('searchThis'))}</button>` : ''}<button class="ib" data-rdel="${i}" aria-label="${esc(u('del'))}">✕</button></div></div>`; }).join('')
      : `<p class="rtnote">${esc(u('myEmpty'))}</p>`;
  }
  const d = $('#myDraft'); if (d) d.innerHTML = S.draft.length ? `<ul class="rtchips">${S.draft.map((id, i) => `<li>${lineChip(LINE_BY_ID[id])} <button class="ib" data-mydel="${i}" aria-label="${esc(u('remove'))}">✕</button></li>`).join('')}</ul>` : '';
}
const saveMy = () => { store.set('myroutes', S.myroutes); if (S.user) savePrefs(); };

const THEME = () => { try { return localStorage.getItem('theme') || 'auto'; } catch { return 'auto'; } };
const FSMODE = () => { try { return localStorage.getItem('fsmode') === 'ios' ? 'ios' : 'normal'; } catch { return 'normal'; } }; // 全画面: normal=実Fullscreenのみ(既定) / ios=疑似全画面フォールバック付き
const setFSMODE = v => { try { localStorage.setItem('fsmode', v === 'ios' ? 'ios' : 'normal'); } catch {} if (v !== 'ios') S.pseudoFs = false; };
const applyTheme = v => { const r = document.documentElement; v === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', v); try { localStorage.setItem('theme', v); } catch {} };
applyTheme(THEME());
function pushBox() {
  const p = PUSH.loadPrefs(), on = p.on;
  const sw = (k, n) => `<button class="fchip${p[k] ? ' on' : ''}" data-pushopt="${k}">${esc(n)}: ${esc(p[k] ? u('on') : u('off'))}</button>`;
  return `<div class="groupbox"><div class="gl col"><span>${esc(u('pushTitle'))}</span>
    <small>${esc(u('pushNote'))}</small>
    <div class="chips"><button class="btn ${on ? 'tonal' : 'filled'}" data-push="${on ? 'off' : 'on'}">${esc(on ? u('pushOff') : u('pushOn'))}</button></div>
    ${on ? `<div class="chips">${sw('quake', u('pushQuake'))}${sw('warn', u('pushWarn'))}${sw('delay', u('pushDelay'))}</div>
    <small>${esc(u('pushLines'))}</small>
    <div class="chips">${p.lines.map(id => `<button class="chip" data-pushdel="${esc(id)}">${LINE_BY_ID[id] ? lineChip(LINE_BY_ID[id]) : esc(id)} ✕</button>`).join('') || `<small>${esc(u('pushNone'))}</small>`}</div>
    <div class="addlang"><select id="pushSel" aria-label="${esc(u('line'))}">${LINES.map(l => `<option value="${l.id}">${esc(coName(l) + ' ' + lname(l))}</option>`).join('')}</select><button class="btn tonal" data-push="add">${esc(u('pushAddLine'))}</button></div>
    <div class="chips"><button class="btn tonal" data-push="tl">${esc(u('pushTestLocal'))}</button><button class="btn tonal" data-push="ts">${esc(u('pushTestServer'))}</button></div>
    <small>${esc(u('pushServerNote'))}</small>` : ''}
    <small class="err" id="pushMsg">${esc(S.pushMsg || '')}</small></div></div>`;
}
function helpView() {
  const sec = (h, b) => `<div class="groupbox"><div class="gl col"><span>${esc(u(h))}</span><small>${esc(u(b))}</small></div></div>`;
  return `${topbar(u('help'))}<div class="groupbox"><div class="gl"><span>${esc(u('tutReopen'))}</span><button class="btn tonal" data-tutorial="1">${esc(u('open'))}</button></div></div>${sec('helpHow', 'helpHowBody')}${sec('helpCand', 'helpCandBody')}${sec('helpLang', 'helpLangBody')}${sec('helpDelay', 'helpDelayBody')}${sec('helpEst', 'helpEstBody')}${sec('helpSrc', 'helpSrcBody')}`;
}
function settingsView() {
  return `${topbar(t('settings'))}<div class="groupbox"><div class="gl"><span>${esc(u('theme'))}</span><div class="seg" role="group" aria-label="${esc(u('theme'))}">${[['auto', u('themeAuto')], ['light', u('themeLight')], ['dark', u('themeDark')]].map(([k, n]) => `<button data-themeset="${k}" class="${THEME() === k ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div></div><div class="groupbox"><div class="gl"><span>${esc(u('fsMode'))}<br><small>${esc(u('fsModeNote'))}</small></span><div class="seg" role="group" aria-label="${esc(u('fsMode'))}">${[['normal', u('fsNormal')], ['ios', u('fsIos')]].map(([k, n]) => `<button data-fsset="${k}" class="${FSMODE() === k ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div></div><div class="groupbox"><div class="gl"><span>${esc(t('lang'))}</span>${langSeg()}</div></div><div class="groupbox"><div class="gl"><span>${esc(u('help'))}</span><button class="btn tonal" data-view="help">${esc(u('open'))}</button></div><div class="gl"><span>${esc(u('tutReopen'))}</span><button class="btn tonal" data-tutorial="1">${esc(u('open'))}</button></div><div class="gl"><span>路線図</span><a class="btn tonal" href="map/">${esc(u('open'))}</a></div></div><div id="setLogin" class="groupbox"></div>${pushBox()}
  <div class="groupbox"><div class="gl col"><small>${esc(t('updated'))}</small><span id="setUpd"></span></div></div>
  <div class="groupbox"><div class="gl col"><span>${esc(u('demoMode'))}</span><div class="chips">${[['off', u('demoReal')], ['delay', u('demoDelay')], ['suspend', u('demoSuspend')], ['normal', u('demoNormal')], ['quake', u('demoQuake')]].map(([k, n]) => `<button class="fchip${S.demo === k ? ' on' : ''}" data-demo="${k}">${esc(n)}</button>`).join('')}</div></div>
  <div class="gl"><span>${esc(u('quakeAuto'))}</span><button class="fchip${S.quakeOn ? ' on' : ''}" data-quake="1">${esc(S.quakeOn ? u('on') : u('off'))}</button></div></div>
  <div class="groupbox"><div class="gl"><span>${esc(u('unannShow'))}<br><small>${esc(u('unannShowNote'))}</small></span><button class="switch${S.showUnann ? ' on' : ''}" role="switch" aria-checked="${S.showUnann}" data-unann="1"><i></i></button></div></div>
  <div class="groupbox"><div class="gl col"><span>${esc(u('boardLangs'))}</span><small>${esc(u('boardLangsNote'))}</small></div>${langRows()}</div>
  ${AI.aiAvailable ? `<div class="groupbox"><div class="gl"><span>${esc(u('aiCause'))}<br><small>${esc(u('aiCauseNote'))}</small></span><button class="switch${S.aiText ? ' on' : ''}" role="switch" aria-checked="${S.aiText}" data-aitext="1"><i></i></button></div>
  <div class="gl col"><span>${esc(u('aiAddLang'))}</span><div class="addlang"><input id="aiLangName" placeholder="例: Español / Français / हिन्दी / Tagalog" aria-label="${esc(u('langName'))}"><button class="btn tonal" data-addlang="1">${esc(u('add'))}</button></div><small>${esc(S.aiMsg || u('aiAddNote'))}</small></div></div>` : `<div class="groupbox"><div class="gl col"><span>${esc(u('aiOffTitle'))}</span><small>${esc(u('aiOffNote'))}</small></div></div>`}
  <div class="groupbox"><div class="gl"><span>${esc(u('vadsSet'))}<br><small>${esc(u('vadsSetNote'))}</small></span><button class="btn tonal" data-b="vads">${esc(u('open'))}</button></div></div>
  <div class="groupbox"><div class="gl"><span>${esc(u('soundSet'))}<br><small>${esc(u('soundSetNote'))}</small></span><span class="setbtns"><button class="btn tonal" data-b="sound">${esc(u('soundOnOff'))}</button><button class="btn tonal" data-soundtest="1">${esc(u('soundTest'))}</button></span></div></div>
  <div class="groupbox"><div class="gl"><span>${esc(u('remoteSet'))}<br><small>${esc(u('remoteSetNote'))}</small></span><button class="btn tonal" data-b="remote">${esc(u('open'))}</button></div></div>
  <p class="credit">${esc(u('credit'))}<a href="https://kippu-navi.com/" target="_blank" rel="noopener">${esc(u('creditLink'))}</a>${esc(u('creditTail'))}</p>`;
}
function langRows() {
  return `<ul class="langlist">${S.blangs.map((x, i) => `<li><span class="ln">${esc(LANG_LABEL[x.id] || x.id)}${(x.id in EXTRA && EXTRA[x.id].mt !== false) || ['ko', 'mn', 'az'].includes(x.id) || x.id.startsWith('ai:') ? `<small>${esc(u('mt'))}</small>` : ''}</span>
    <button class="ib" data-lmove="${i}:-1" aria-label="${esc(u('moveUp'))}"${i === 0 ? ' disabled' : ''}>▲</button><button class="ib" data-lmove="${i}:1" aria-label="${esc(u('moveDown'))}"${i === S.blangs.length - 1 ? ' disabled' : ''}>▼</button>
    ${x.id.startsWith('ai:') ? `<button class="ib" data-ldel="${esc(x.id)}" aria-label="${esc(u('del'))}">✕</button>` : ''}<button class="switch${x.on ? ' on' : ''}" role="switch" aria-checked="${x.on}" aria-label=""${esc(LANG_LABEL[x.id] || x.id)}" data-ltoggle="${i}"><i></i></button></li>`).join('')}</ul>`;
}
function savePrefs() {
  store.set('blangs', S.blangs); store.set('showUnann', S.showUnann);
  if (S.user) FB.savePrefs(S.user.uid, { blangs: S.blangs, showUnann: S.showUnann, myroutes: S.myroutes }).catch(e => console.warn(e));
}

// ---------- チュートリアル(初回起動・初期設定) ----------
let tut = null; // { step, from, to, msg, myKey }
function openTutorial() {
  loadNet();
  tut = { step: 0, from: '', to: '', msg: '', myKey: '' };
  renderTutorial();
}
function closeTutorial() {
  store.set('tutorialDone', true);
  tut = null; $('#tutorial')?.remove();
}
function tutorialBody() {
  if (tut.step === 0) return `<h3>${esc(u('tutLang'))}</h3><p>${esc(u('tutLangBody'))}</p>
    <div class="tut-choices">${['ja', 'en', 'zh', 'ko'].map(l => `<button class="tut-choice${S.lang === l ? ' on' : ''}" data-tutlang="${l}" aria-pressed="${S.lang === l}">${LANG_LABEL[l]}</button>`).join('')}</div>`;
  if (tut.step === 1) return `<h3>${esc(u('tutTheme'))}</h3><p>${esc(u('tutThemeBody'))}</p>
    <div class="tut-choices">${[['auto', u('themeAuto')], ['light', u('themeLight')], ['dark', u('themeDark')]].map(([k, n]) => `<button class="tut-choice${THEME() === k ? ' on' : ''}" data-tuttheme="${k}" aria-pressed="${THEME() === k}">${esc(n)}</button>`).join('')}</div>`;
  if (tut.step === 2) return `<h3>${esc(u('tutMy'))}</h3><p>${esc(u('tutMyBody'))}</p>
    <label class="tut-field"><span>${esc(u('fromPh'))}</span><input id="tutFrom" data-stinput="1" placeholder="${esc(u('fromPh'))}" value="${esc(tut.from)}" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list"><span class="stsug" role="listbox" hidden></span></label>
    <label class="tut-field"><span>${esc(u('toPh'))}</span><input id="tutTo" data-stinput="1" placeholder="${esc(u('toPh'))}" value="${esc(tut.to)}" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list"><span class="stsug" role="listbox" hidden></span></label>`;
  if (tut.step === 3) { const on = PUSH.loadPrefs().on; return `<h3>${esc(u('tutNotify'))}</h3><p>${esc(u('tutNotifyBody'))}</p>
    <div class="tut-choices two"><button class="tut-choice${on ? ' on' : ''}" data-tutnotify="on" aria-pressed="${on}">${esc(u('on'))}</button><button class="tut-choice${on ? '' : ' on'}" data-tutnotify="off" aria-pressed="${!on}">${esc(u('off'))}</button></div>
    <p class="tut-note">${esc(u('tutNotifyNote'))}</p>`; }
  return `<h3>${esc(u('tutHow'))}</h3><p>${esc(u('tutHowBody'))}</p>`;
}
function renderTutorial() {
  if (!tut) return;
  let d = $('#tutorial');
  if (!d) { d = document.createElement('div'); d.id = 'tutorial'; d.className = 'tut-bg'; document.body.appendChild(d); }
  d.innerHTML = `<div class="tut-card" role="dialog" aria-modal="true" aria-label="${esc(u('tutTitle'))}">
    <div class="tut-head"><b>${esc(u('tutTitle'))}</b><span>${esc(uf('tutStep', tut.step + 1, 5))}</span></div>
    <div class="tut-dots" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i class="${i === tut.step ? 'on' : ''}"></i>`).join('')}</div>
    <div class="tut-body">${tutorialBody()}${tut.msg ? `<p class="tut-msg" role="alert">${esc(tut.msg)}</p>` : ''}</div>
    <div class="tut-actions"><button class="btn tut-skip" data-tutskip="1">${esc(u('tutSkip'))}</button><span class="tut-spacer"></span>
    ${tut.step > 0 ? `<button class="btn tonal" data-tutback="1">${esc(u('tutBack'))}</button>` : ''}
    <button class="btn filled" data-tutnext="1">${esc(tut.step === 4 ? u('tutDone') : u('tutNext'))}</button></div></div>`;
}
function tutSaveMyRoute() {
  tut.from = $('#tutFrom')?.value.trim() || ''; tut.to = $('#tutTo')?.value.trim() || '';
  if (!tut.from && !tut.to) return true; // スキップ
  const key = tut.from + '>' + tut.to;
  if (tut.myKey === key) return true;
  if (!tut.from || !tut.to || !S.net?.st.has(stNorm(tut.from)) || !S.net?.st.has(stNorm(tut.to))) { tut.msg = u('tutMyInvalid'); return false; }
  const r = routeSearch(S.net, tut.from, tut.to);
  if (!S.myroutes.some(m => m.from === tut.from && m.to === tut.to))
    S.myroutes.push({ name: `${tut.from}→${tut.to}`, from: tut.from, to: tut.to, lines: r ? [...new Set(r.segs.map(z => z.line))] : [] });
  tut.myKey = key; saveMy();
  return true;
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
document.addEventListener('change', e => {
  if (e.target.id === 'trSel') { S.pLine = e.target.value; paintTrains(); }
  // 経路オプション(経由駅・滞在時間・経由駅出発)と時刻指定は変更したら即検索
  if (['rtVia', 'rtStay', 'rtViaDep', 'rtDep'].includes(e.target.id)) applyRtOpt();
});
document.addEventListener('click', async e => {
  const g = sel => e.target.closest(sel);
  let x;
  if ((x = g('[data-fav]'))) { e.stopPropagation(); return toggleFav(x.dataset.fav); }
  if ((x = g('[data-tutorial]'))) { return openTutorial(); }
  if ((x = g('[data-tutskip]'))) { return closeTutorial(); }
  if ((x = g('[data-tutback]'))) { if (tut) { if (tut.step === 2) { tut.from = $('#tutFrom')?.value.trim() || ''; tut.to = $('#tutTo')?.value.trim() || ''; } tut.step = Math.max(0, tut.step - 1); tut.msg = ''; renderTutorial(); } return; }
  if ((x = g('[data-tutnext]'))) { if (!tut) return; if (tut.step === 2 && !tutSaveMyRoute()) return renderTutorial(); tut.msg = ''; if (tut.step >= 4) return closeTutorial(); tut.step++; return renderTutorial(); }
  if ((x = g('[data-tutlang]'))) { S.lang = x.dataset.tutlang; store.set('lang', S.lang); mount(); return renderTutorial(); }
  if ((x = g('[data-tuttheme]'))) { applyTheme(x.dataset.tuttheme); mount(); return renderTutorial(); }
  if ((x = g('[data-tutnotify]'))) { (async () => { try { x.dataset.tutnotify === 'on' ? await PUSH.enable() : await PUSH.disable(); if (tut) tut.msg = ''; } catch (err) { if (tut) tut.msg = err.message || String(err); } renderTutorial(); })(); return; }
  if ((x = g('[data-view]'))) { S.view = x.dataset.view; S.rtDetail = null; return mount(); }
  if ((x = g('[data-push]'))) {
    const a = x.dataset.push, say = m => { S.pushMsg = m; const e = $('#pushMsg'); if (e) e.textContent = m; };
    (async () => {
      try {
        if (a === 'on') { await PUSH.enable(); say(''); mount(); }
        else if (a === 'off') { await PUSH.disable(); say(''); mount(); }
        else if (a === 'add') { const p = PUSH.loadPrefs(), id = $('#pushSel').value; if (!p.lines.includes(id)) p.lines.push(id); await PUSH.sync(p); mount(); }
        else if (a === 'tl') { await PUSH.testLocal(); say(u('pushShown')); }
        else if (a === 'ts') { await PUSH.testServer(); say(u('pushSent')); }
      } catch (err) { say(err.message || String(err)); }
    })();
    return;
  }
  if ((x = g('[data-pushopt]'))) { const p = PUSH.loadPrefs(); p[x.dataset.pushopt] = !p[x.dataset.pushopt]; PUSH.sync(p).catch(() => {}); return mount(); }
  if ((x = g('[data-pushdel]'))) { const p = PUSH.loadPrefs(); p.lines = p.lines.filter(i => i !== x.dataset.pushdel); PUSH.sync(p).catch(() => {}); return mount(); }
  if ((x = g('[data-torient]'))) { store.set('torient', x.dataset.torient); return paintTrains(); }
  if ((x = g('[data-wxcity]'))) { S.wxCity = x.dataset.wxcity; store.set('wxCity', S.wxCity); S.rain = null; refreshRain(); return mount(); }
  if ((x = g('[data-themeset]'))) { applyTheme(x.dataset.themeset); return mount(); }
  if ((x = g('[data-fsset]'))) { setFSMODE(x.dataset.fsset); return mount(); }
  if ((x = g('[data-lang]'))) { S.lang = x.dataset.lang; store.set('lang', S.lang); return mount(); }
  if ((x = g('[data-group]'))) { S.group = x.dataset.group; store.set('group', S.group); S.sel = null; return mount(); }
  if ((x = g('[data-demo]'))) { S.demo = x.dataset.demo; store.set('demo', S.demo); await loadData(); if (S.demo === 'quake') showQuake(demoQuake()); return mount(); }
  if ((x = g('[data-aitext]'))) { S.aiText = !S.aiText; store.set('aiText', S.aiText); return mount(); }
  if ((x = g('[data-addlang]'))) { return addAiLang($('#aiLangName')?.value || ''); }
  if ((x = g('[data-ldel]'))) { return delAiLang(x.dataset.ldel); }
  if ((x = g('[data-rtab]'))) { S.rtab = x.dataset.rtab; return mount(); }
  if ((x = g('[data-rttime]'))) { const v = $('#rtDep')?.value || ''; if (S.rtOpt.timeMode === 'arr') S.rtOpt.arr = v; else S.rtDep = v; S.rtOpt.timeMode = x.dataset.rttime; saveRtOpt(); S.rt = { from: $('#rtFrom').value, to: $('#rtTo').value }; mount(); return renderRtOut(); }
  if ((x = g('[data-rtopt]'))) { const sh = $('#rtOptSheet'); if (sh) sh.innerHTML = rtOptSheetHtml(); return; }
  if ((x = g('[data-rtmode]'))) { S.rtOpt.mode = x.dataset.rtmode; return applyRtOpt(); }
  if ((x = g('[data-rtoptclose]')) && (x.tagName === 'BUTTON' || !e.target.closest('[data-rtoptpanel]'))) { const sh = $('#rtOptSheet'); if (sh) sh.innerHTML = ''; return; }
  if ((x = g('[data-rswap]'))) { S.rtDetail = null; const a = $('#rtFrom').value; $('#rtFrom').value = $('#rtTo').value; $('#rtTo').value = a; S.rt = { from: $('#rtFrom').value, to: $('#rtTo').value }; return renderRtOut(); }
  if ((x = g('[data-soundtest]'))) { SND.unlock(); if (!SND.isOn()) alert(u('soundOffAlert')); else if (!SND.play('advisory')) alert(u('soundFailAlert')); return; }
  if ((x = g('[data-cand]'))) { const [li, i] = x.dataset.cand.split(':').map(Number); if (S.rtSel) S.rtSel.idx[li] = i;
    S.rtDetail = { li, i, key: S.rtSel?.key || null, y: window.scrollY, my: $('.main')?.scrollTop || 0 };
    mount(); window.scrollTo(0, 0); const mn = $('.main'); if (mn) mn.scrollTop = 0; return; }
  if ((x = g('[data-rtback]'))) { const d = S.rtDetail; S.rtDetail = null; mount();
    requestAnimationFrame(() => { window.scrollTo(0, d?.y || 0); const mn = $('.main'); if (mn) mn.scrollTop = d?.my || 0; }); return; }
  if ((x = g('[data-rgo]'))) { S.rtDetail = null; S.rt = { from: $('#rtFrom').value.trim(), to: $('#rtTo').value.trim() }; if (S.rtOpt.timeMode === 'arr') { S.rtOpt.arr = $('#rtDep')?.value || ''; saveRtOpt(); } else S.rtDep = $('#rtDep')?.value || ''; return renderRtOut(); }
  if ((x = g('[data-rsave]'))) { const r = routeSearch(S.net, resolveStation(S.rt.from), resolveStation(S.rt.to)); if (r) { S.myroutes.push({ name: `${S.rt.from}→${S.rt.to}`, from: S.rt.from, to: S.rt.to, lines: [...new Set(r.segs.map(z => z.line))] }); saveMy(); S.rtDetail = null; S.view = 'myroute'; mount(); } return; }
  if ((x = g('[data-rload]'))) { const m = S.myroutes[+x.dataset.rload]; S.rt = { from: m.from, to: m.to }; S.rtDetail = null; S.view = 'route'; return mount(); }
  if ((x = g('[data-rdel]'))) { S.myroutes.splice(+x.dataset.rdel, 1); saveMy(); return renderMy(); }
  if ((x = g('[data-myadd]'))) { const id = $('#myAdd').value; if (id && !S.draft.includes(id)) S.draft.push(id); return renderMy(); }
  if ((x = g('[data-mydel]'))) { S.draft.splice(+x.dataset.mydel, 1); return renderMy(); }
  if ((x = g('[data-mysave]'))) { if (!S.draft.length) return; S.myroutes.push({ name: $('#myName').value.trim() || u('myDefault'), lines: [...S.draft] }); S.draft = []; saveMy(); return mount(); }
  if ((x = g('[data-xembed]'))) { S.xopen = !S.xopen; const dt = $('#detail'); if (dt) dt.dataset.sig = ''; return paintStatus(); }
  if ((x = g('[data-unann]'))) { S.showUnann = !S.showUnann; savePrefs(); return mount(); }
  if ((x = g('[data-ltoggle]'))) { const i = +x.dataset.ltoggle; if (S.blangs[i].on && plow().length <= 1) return; S.blangs[i].on = !S.blangs[i].on; S.boardLang = 0; savePrefs(); return mount(); }
  if ((x = g('[data-lmove]'))) { const [i, d] = x.dataset.lmove.split(':').map(Number), j = i + d; if (j < 0 || j >= S.blangs.length) return; [S.blangs[i], S.blangs[j]] = [S.blangs[j], S.blangs[i]]; savePrefs(); return mount(); }
  if ((x = g('[data-quake]'))) { S.quakeOn = !S.quakeOn; store.set('quakeOn', S.quakeOn); return mount(); }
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
    else if (b === 'sound') { SND.setOn(!SND.isOn()); SND.unlock(); if (x.classList.contains('icon')) x.innerHTML = icon(SND.isOn() ? 'bell' : 'bellx'); if (SND.isOn()) { if (!SND.play('advisory')) alert(u('soundFailAlert')); } }
    else if (b === 'vads') openVideoAds();
    else if (b === 'fullclose') { const el = $('#board'); if (S.pseudoFs) { S.pseudoFs = false; el?.classList.remove('fs', 'pseudo'); } else if (document.fullscreenElement) document.exitFullscreen(); }
    else if (b === 'full') { const el = $('#board'); const pseudoOk = FSMODE() === 'ios' && (matchMedia('(display-mode: standalone)').matches || navigator.standalone || !el?.requestFullscreen); if (document.fullscreenElement) document.exitFullscreen(); else if (pseudoOk) { S.pseudoFs = !S.pseudoFs; el?.classList.toggle('fs', S.pseudoFs); el?.classList.toggle('pseudo', S.pseudoFs); } else el?.requestFullscreen?.(); }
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
if (!store.get('tutorialDone', false)) openTutorial();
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
  d.innerHTML = `<div class="qk-box">${quakeHtml(e, S.lang)}<button class="qk-x" data-qclose="1">${esc(u('close'))}</button></div>`;
  placeQuake(d);
  quakeTimer = setTimeout(() => d.remove(), 15 * 60_000);
}
startQuake(showQuake);
window.__demoQuake = () => showQuake(demoQuake());   // 確認用: コンソールから呼べる
window.__S = S;   // 確認用
const refreshRain = () => { const c = wxCityObj(); loadRain(c).then(list => { if (list) { S.rain = { city: c.n, list }; if (S.view === 'weather') mount(); } }).catch(() => {}); };
const refreshWeather = () => {
  loadCities().then(c => { S.cities = c; if (S.view === 'board') paintBoard(); else if (S.view === 'weather') mount(); }).catch(() => {});
  loadHourly().then(h => { S.hourly = h; if (S.view === 'weather') mount(); }).catch(() => {});   // 失敗時は既存表示のまま
  refreshRain();
};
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

document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (tut) return closeTutorial(); if (S.view === 'route' && S.rtDetail) return document.querySelector('[data-rtback]')?.click(); });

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
  if (e.key === 'Enter' && e.target.id === 'rtVia') applyRtOpt();
  else if (e.key === 'Enter' && (e.target.id === 'rtFrom' || e.target.id === 'rtTo')) document.querySelector('[data-rgo]')?.click();
});
