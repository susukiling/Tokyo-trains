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
import { indexNet, search as routeSearch, norm as stNorm, minPerStop, routeContinuity, trainOcc, specMin } from './route.js';
import { createDuration } from './duration.js';
import { registerLang } from './i18n.js';
import { FARE_URL } from './config.js';
import { officialUrl } from './officialurls.js';
import * as RM from './remote.js';
import { indexFare, fare } from './jrfare.js';
import { smallFare, smallFareStations, hokusoAirportFare } from './smallfares.js';
import { registerCauses, CAUSES, sentence } from './causes.js';
import { zhConv, lineName, companyLabel } from './names.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IO[n] || ''}"/></svg>`;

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
  ja: { homeTitle:'どこへ行く？', homeSub:'首都圏の遅れも、行き方も、運賃も。', homeSearchPh:'駅名・ランドマークを入力', landmark:'ランドマーク', nearestWalk:'最寄り {0}駅・徒歩約{1}分（概算）', lmAlt:'ほかの最寄り: {0}', stInfo:'駅情報', stLines:'乗り入れ路線', goHere:'ここへ行く', goFromHere:'ここから行く', stNoDep:'発車時刻データなし', stClose:'閉じる', route:'ルート検索', myroute:'マイルート', weather:'天気', loadingStations:'駅のデータを読み込み中…', noStationData:'駅のデータがまだありません(取得後に使えます)。',
    fromPh:'出発駅・ランドマーク', toPh:'到着駅・ランドマーク', swap:'入れ替え', timeSpec:'時刻指定', dep:'出発', arr:'到着', arrWish:'到着希望', depTime:'出発時刻', blankNote:'空欄なら所要時間のみ',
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
    suspended:'運転見合わせ', partialSusp:'一部運転見合わせ', delayMax:'最大約{0}分の遅れ', delayUnknown:'遅れあり(遅れ時間は未公表)', delayWord:'遅れ',
    specDep:'出発指定', nextTrain:'次の電車', stayEst:'滞在後の目安', noDepData:'発時刻データなし', arrCalc:'到着希望から逆算', viaDepCalc:'経由駅出発から逆算', viaDepSpec:'経由駅出発指定',
    duration:'所要', about:'約', min:'分', depSuffix:'発', arrSuffix:'着', arrEst:'{0}・到着は目安', noDepText:'発時刻は時刻表データ未対応', durationOnly:'所要時間のみ表示しています',
    stopsTransfers:'{0}駅 ・ 乗換え{1}回', delayIncl:'遅れ込み 約{0}分', gmaps:'Googleマップでも検索', badgeNext:'次の電車 {0}発', badgeDep:'{0}発',
    noteNone:'この出発駅・路線は時刻表データ未対応のため、発時刻は表示していません。所要時間は時刻表・駅間距離からの目安です。', notePlan:'発時刻は、指定時刻以降の列車・到着希望に間に合う列車・次の電車のいずれか時刻表に基づきます。時刻表データが無い場合は発時刻を表示しません。所要時間は時刻表の実測時間を優先し、無い区間は駅間距離から推定しています。',
    notFound:'経路が見つかりませんでした。駅名を候補から選んでください({0}はデータにありません)。', legTitle:'{0}区間目 {1} → {2}', affected:'影響あり', altRoute:'迂回ルート(影響のある路線を避ける)',
    altNone:'影響のある路線を避けた迂回ルートは見つかりませんでした。', stayAt:'{0}で約{1}分滞在', stayTimes:'({0}着 → {1}発の目安)', total:'合計 約{0}分(滞在約{1}分込み・目安)',
    timeNoteArr:'{0}着の希望から逆算した出発目安です(所要時間は時刻表・駅間距離からの目安です)。', timeNoteArrStay:'{0}着の希望から、滞在約{1}分込みで逆算した出発目安です(所要時間は時刻表・駅間距離からの目安です)。',
    viaDepEarly:'経由駅の出発時刻が、到着目安より前になっています。時刻を見直してください。', viaDepLate:'経由駅を{0}に出発すると、到着は約{1}で希望時刻を過ぎる目安です。',
    boundFor:'{0}行', depFrom:'{0}発', weekday:'平日', holiday:'土休日', diaNote:'{0}ダイヤ（祝日・年末年始判定済み）',
    fare:'運賃', fareLoading:'運賃: 取得中、または未対応です。', fareNASection:'運賃: この区間は未対応です。', fareAdult:'大人 きっぷ {0}円 / IC {1}円', fareCross:'運賃: 運賃データのない会社を含むため未対応です。', fareNote:'各社運賃の合算です。連絡割引等により実際と異なる場合があります。', fareDiscount:'東京メトロ⇔都営 連絡割引 −{0}円', fareTicketOnly:'大人 きっぷ {0}円',
    fareNoJr:'運賃: JRの運賃データが未設定です。', fareNA:'運賃: この区間は未対応です(101km以上など)。', fareJr:'JR東日本・大人・2026/3改定後 きっぷ {0}円', fareIc:' / IC {0}円', fareSpecial:'(特定運賃)',
    warnings:'気象警報・注意報', todayTomorrow:'今日と明日', weekly:'週間天気', wxLoading:'天気を読み込み中です…', wxSource:'出典: 気象庁。今日の気温は、夕方以降は発表されません。',
    kantoWx:'関東の天気', kantoTT:'関東の天気 ・ 今日と明日', kantoWeekly:'関東の週間天気(上: 最高気温 / 下: 最低気温 ℃)', today:'今日', tomorrow:'明日', pop:'降水確率', minMax:'最低/最高', sourceJma:'出典: 気象庁',
    tokyoHigh:'最高{0}℃' },
  en: { homeTitle:'Where to?', homeSub:'Delays, routes and fares across greater Tokyo.', homeSearchPh:'Station or landmark', landmark:'Landmarks', nearestWalk:'Nearest: {0} Sta. · ~{1} min walk (approx.)', lmAlt:'Also near: {0}', stInfo:'Station info', stLines:'Lines serving this station', goHere:'Go here', goFromHere:'Start here', stNoDep:'No departure data', stClose:'Close', route:'Route search', myroute:'My routes', weather:'Weather', loadingStations:'Loading station data…', noStationData:'Station data is not available yet.',
    fromPh:'From (station / landmark)', toPh:'To (station / landmark)', swap:'Swap', timeSpec:'Time', dep:'Depart', arr:'Arrive', arrWish:'Arrive by', depTime:'Departure time', blankNote:'Leave blank for duration only',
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
    suspended:'Suspended', partialSusp:'Partially suspended', delayMax:'Delays up to ~{0} min', delayUnknown:'Delayed (delay time not announced)', delayWord:'Delayed',
    specDep:'Specified departure', nextTrain:'Next train', stayEst:'Estimate after stay', noDepData:'No departure data', arrCalc:'Back-calculated from arrival', viaDepCalc:'Back-calculated from via departure', viaDepSpec:'Specified via departure',
    duration:'Duration', about:'~', min:'min', depSuffix:' dep', arrSuffix:' arr', arrEst:'{0} · arrival is an estimate', noDepText:'No timetable data for departure time', durationOnly:'Showing duration only',
    stopsTransfers:'{0} stops · {1} transfers', delayIncl:'~{0} min incl. delay', gmaps:'Search in Google Maps too', badgeNext:'Next train {0}', badgeDep:'Dep {0}',
    noteNone:'No timetable data for this station/line, so no departure time is shown. Duration is estimated from timetables and station distances.', notePlan:'Departure is based on the timetable: the first train at/after the specified time, a train that meets your arrival time, or the next train. No departure time is shown without timetable data. Duration uses timetable running times where available, otherwise station-distance estimates.',
    notFound:'No route found. Please choose station names from the suggestions ({0} not in the data).', legTitle:'Leg {0}: {1} → {2}', affected:'affected', altRoute:'Detour (avoiding affected lines)',
    altNone:'No detour avoiding the affected lines was found.', stayAt:'Stay about {1} min at {0}', stayTimes:'(arr {0} → dep {1}, estimate)', total:'Total ~{0} min (incl. ~{1} min stay, estimate)',
    timeNoteArr:'Departure estimate back-calculated from your {0} arrival (duration from timetables / station distances).', timeNoteArrStay:'Departure estimate back-calculated from your {0} arrival including a ~{1} min stay (duration from timetables / station distances).',
    viaDepEarly:'The via-station departure is before the estimated arrival. Please check the times.', viaDepLate:'Leaving the via station at {0} gives an estimated arrival of {1}, past your desired time.',
    boundFor:'for {0}', depFrom:'from {0}', weekday:'Weekday', holiday:'Weekend/holiday', diaNote:'{0} timetable (holidays & New Year period judged)',
    fare:'Fare', fareLoading:'Fare: loading or not supported.', fareNASection:'Fare: not supported for this section.', fareAdult:'Adult: ticket ¥{0} / IC ¥{1}', fareCross:'Fare: not supported (includes an operator without fare data).', fareNote:'Sum of each operator\u2019s fare. May differ from the actual fare due to transfer discounts, etc.', fareDiscount:'Tokyo Metro \u21d4 Toei transfer discount \u2212¥{0}', fareTicketOnly:'Adult: ticket ¥{0}',
    fareNoJr:'Fare: JR fare data is not set.', fareNA:'Fare: not supported for this section (e.g. over 101 km).', fareJr:'JR East, adult, after Mar 2026 revision: ticket ¥{0}', fareIc:' / IC ¥{0}', fareSpecial:' (special fare)',
    warnings:'Weather warnings / advisories', todayTomorrow:'Today & tomorrow', weekly:'Weekly forecast', wxLoading:'Loading weather…', wxSource:'Source: Japan Meteorological Agency. Today\u2019s temperatures are not announced after the evening.',
    kantoWx:'Kanto weather', kantoTT:'Kanto weather · Today & tomorrow', kantoWeekly:'Kanto weekly forecast (top: high / bottom: low °C)', today:'Today', tomorrow:'Tomorrow', pop:'Rain %', minMax:'Low/High', sourceJma:'Source: JMA',
    tokyoHigh:'High {0}°C' },
  zh: { homeTitle:'去哪里？', homeSub:'首都圈的延误、路线与票价。', homeSearchPh:'输入车站名或地标', landmark:'地标', nearestWalk:'最近：{0}站・步行约{1}分钟（估算）', lmAlt:'其他最近车站：{0}', stInfo:'车站信息', stLines:'停靠线路', goHere:'去这里', goFromHere:'从这里出发', stNoDep:'暂无发车时刻数据', stClose:'关闭', route:'路线搜索', myroute:'我的路线', weather:'天气', loadingStations:'正在加载车站数据…', noStationData:'车站数据尚未就绪。',
    fromPh:'出发站・地标', toPh:'到达站・地标', swap:'交换', timeSpec:'时间指定', dep:'出发', arr:'到达', arrWish:'希望到达', depTime:'出发时间', blankNote:'留空则只显示所需时间',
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
    suspended:'暂停运行', partialSusp:'部分暂停运行', delayMax:'最长约延误{0}分钟', delayUnknown:'有延误（延误时间未公布）', delayWord:'延误',
    specDep:'指定出发', nextTrain:'下一班车', stayEst:'停留后估算', noDepData:'无出发时刻数据', arrCalc:'按希望到达倒推', viaDepCalc:'按经由站出发倒推', viaDepSpec:'指定经由站出发',
    duration:'所需时间', about:'约', min:'分钟', depSuffix:'出发', arrSuffix:'到达', arrEst:'{0}・到达为估算', noDepText:'无时刻表数据，无法显示出发时刻', durationOnly:'仅显示所需时间',
    stopsTransfers:'{0}站 ・ 换乘{1}次', delayIncl:'含延误约{0}分钟', gmaps:'也在 Google 地图中搜索', badgeNext:'下一班 {0}出发', badgeDep:'{0}出发',
    noteNone:'该出发站・线路暂无时刻表数据，不显示出发时刻。所需时间根据时刻表和站间距离估算。', notePlan:'出发时刻基于时刻表：指定时间之后的第一班车、能赶上希望到达的列车，或下一班车。无时刻表数据时不显示出发时刻。所需时间优先使用时刻表实际运行时间，无数据区间按站间距离估算。',
    notFound:'未找到路线。请从候选里选择站名（{0}不在数据中）。', legTitle:'第{0}段 {1} → {2}', affected:'受影响', altRoute:'绕行路线（避开受影响线路）',
    altNone:'未找到避开受影响线路的绕行路线。', stayAt:'在{0}停留约{1}分钟', stayTimes:'（{0}到达 → {1}出发，估算）', total:'合计约{0}分钟（含停留约{1}分钟，估算）',
    timeNoteArr:'按{0}到达的希望倒推的出发估算（所需时间根据时刻表・站间距离估算）。', timeNoteArrStay:'按{0}到达的希望、含约{1}分钟停留倒推的出发估算（所需时间根据时刻表・站间距离估算）。',
    viaDepEarly:'经由站出发时刻早于到达估算，请检查时间。', viaDepLate:'若{0}从经由站出发，预计约{1}到达，超过希望时刻。',
    boundFor:'开往{0}', depFrom:'{0}出发', weekday:'平日', holiday:'周末/节假日', diaNote:'{0}时刻表（已判定节假日・年末年初）',
    fare:'票价', fareLoading:'票价：加载中或暂不支持。', fareNASection:'票价：此区间暂不支持。', fareAdult:'成人 车票 {0}日元 / IC {1}日元', fareCross:'票价：包含无票价数据的公司，暂不支持。', fareNote:'为各公司票价的合计。因联程优惠等，可能与实际票价不同。', fareDiscount:'东京地铁⇔都营 联程优惠 −{0}日元', fareTicketOnly:'成人 车票 {0}日元',
    fareNoJr:'票价：JR票价数据未设置。', fareNA:'票价：此区间暂不支持（101km以上等）。', fareJr:'JR东日本・成人・2026年3月修订后 车票 {0}日元', fareIc:' / IC {0}日元', fareSpecial:'（特定票价）',
    warnings:'气象警报・注意报', todayTomorrow:'今天和明天', weekly:'一周天气', wxLoading:'正在加载天气…', wxSource:'来源：日本气象厅。今天的气温在傍晚以后不再发布。',
    kantoWx:'关东天气', kantoTT:'关东天气 ・ 今天和明天', kantoWeekly:'关东一周天气（上：最高气温 / 下：最低气温 ℃）', today:'今天', tomorrow:'明天', pop:'降水概率', minMax:'最低/最高', sourceJma:'来源：日本气象厅',
    tokyoHigh:'最高{0}℃' },
  ko: { homeTitle:'어디로 갈까요?', homeSub:'수도권의 지연도, 가는 길도, 요금도.', homeSearchPh:'역 이름・랜드마크 입력', landmark:'랜드마크', nearestWalk:'가장 가까운 {0}역・도보 약 {1}분(추정)', lmAlt:'다른 가까운 역: {0}', stInfo:'역 정보', stLines:'정차 노선', goHere:'여기로 가기', goFromHere:'여기서 출발', stNoDep:'출발 시각 데이터 없음', stClose:'닫기', route:'경로 검색', myroute:'내 경로', weather:'날씨', loadingStations:'역 데이터를 불러오는 중…', noStationData:'역 데이터가 아직 없습니다.',
    fromPh:'출발역・랜드마크', toPh:'도착역・랜드마크', swap:'바꾸기', timeSpec:'시간 지정', dep:'출발', arr:'도착', arrWish:'도착 희망', depTime:'출발 시간', blankNote:'비우면 소요 시간만 표시',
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
    suspended:'운행 중단', partialSusp:'일부 운행 중단', delayMax:'최대 약 {0}분 지연', delayUnknown:'지연 있음(지연 시간 미발표)', delayWord:'지연',
    specDep:'출발 지정', nextTrain:'다음 열차', stayEst:'체류 후 추정', noDepData:'출발 시각 데이터 없음', arrCalc:'도착 희망에서 역산', viaDepCalc:'경유역 출발에서 역산', viaDepSpec:'경유역 출발 지정',
    duration:'소요', about:'약 ', min:'분', depSuffix:' 출발', arrSuffix:' 도착', arrEst:'{0}・도착은 추정', noDepText:'시간표 데이터가 없어 출발 시각을 표시할 수 없음', durationOnly:'소요 시간만 표시 중',
    stopsTransfers:'{0}역 ・ 환승 {1}회', delayIncl:'지연 포함 약 {0}분', gmaps:'Google 지도에서도 검색', badgeNext:'다음 열차 {0} 출발', badgeDep:'{0} 출발',
    noteNone:'이 출발역·노선은 시간표 데이터가 없어 출발 시각을 표시하지 않습니다. 소요 시간은 시간표·역간 거리 기준 추정입니다.', notePlan:'출발 시각은 시간표 기준입니다: 지정 시간 이후의 첫 열차, 도착 희망에 맞는 열차, 또는 다음 열차. 시간표 데이터가 없으면 출발 시각을 표시하지 않습니다. 소요 시간은 시간표 실측을 우선하고, 없는 구간은 역간 거리로 추정합니다.',
    notFound:'경로를 찾지 못했습니다. 역명을 후보에서 선택해 주세요({0}은(는) 데이터에 없습니다).', legTitle:'{0}구간 {1} → {2}', affected:'영향 있음', altRoute:'우회 경로(영향 있는 노선 회피)',
    altNone:'영향 있는 노선을 피한 우회 경로를 찾지 못했습니다.', stayAt:'{0}에서 약 {1}분 체류', stayTimes:'({0} 도착 → {1} 출발 추정)', total:'합계 약 {0}분(체류 약 {1}분 포함・추정)',
    timeNoteArr:'{0} 도착 희망에서 역산한 출발 추정입니다(소요 시간은 시간표·역간 거리 기준 추정).', timeNoteArrStay:'{0} 도착 희망에서 체류 약 {1}분을 포함해 역산한 출발 추정입니다(소요 시간은 시간표·역간 거리 기준 추정).',
    viaDepEarly:'경유역 출발 시간이 도착 추정보다 빠릅니다. 시간을 확인해 주세요.', viaDepLate:'경유역을 {0}에 출발하면 도착은 약 {1}로 희망 시간을 넘을 추정입니다.',
    boundFor:'{0}행', depFrom:'{0} 출발', weekday:'평일', holiday:'토·휴일', diaNote:'{0} 시간표(공휴일・연말연시 판정 완료)',
    fare:'요금', fareLoading:'요금: 불러오는 중이거나 미지원입니다.', fareNASection:'요금: 이 구간은 미지원입니다.', fareAdult:'성인 승차권 {0}엔 / IC {1}엔', fareCross:'요금: 요금 데이터가 없는 회사를 포함해 미지원입니다.', fareNote:'각 회사 요금의 합계입니다. 연락 할인 등으로 실제와 다를 수 있습니다.', fareDiscount:'도쿄 메트로⇔도에이 연락 할인 −{0}엔', fareTicketOnly:'성인 승차권 {0}엔',
    fareNoJr:'요금: JR 요금 데이터가 설정되지 않았습니다.', fareNA:'요금: 이 구간은 미지원입니다(101km 이상 등).', fareJr:'JR 동일본・성인・2026년 3월 개정 후 승차권 {0}엔', fareIc:' / IC {0}엔', fareSpecial:'(특정 요금)',
    warnings:'기상 경보・주의보', todayTomorrow:'오늘과 내일', weekly:'주간 날씨', wxLoading:'날씨를 불러오는 중…', wxSource:'출처: 일본 기상청. 오늘 기온은 저녁 이후에는 발표되지 않습니다.',
    kantoWx:'간토 날씨', kantoTT:'간토 날씨 ・ 오늘과 내일', kantoWeekly:'간토 주간 날씨(위: 최고 기온 / 아래: 최저 기온 ℃)', today:'오늘', tomorrow:'내일', pop:'강수 확률', minMax:'최저/최고', sourceJma:'출처: 일본 기상청',
    tokyoHigh:'최고 {0}℃' },
};
// 全画面共通の追加辞書(ホーム・運行情報・駅表示・設定・モーダル・通知)
const U2 = {
  ja: { officialInfo:'公式の運行情報', officialNoData:'この路線は、このアプリでは情報を取得できていません。公式でご確認ください。',
    officialJrLine:'この路線の公式運行情報(JR東日本)', officialJrList:'JR東日本 運行情報一覧', keiseiInfo:'京成電鉄の運行情報',
    keiseiNote:'京成電鉄は、ODPTに運行情報データがありません。公式Xの投稿を表示します(X公式の埋め込み。表示するとXのスクリプトを読み込みます)。',
    xShow:'公式Xの投稿を表示', xHide:'投稿を閉じる', xOpen:'Xで開く', keiseiOfficial:'京成電鉄 公式の運行情報', officialOf:'{0} 公式の運行情報',
    unannNote:'原因:公式未発表(列車の位置情報から遅れを判定しています)', furiTitle:'振替輸送のお知らせ', furiSrc:'出典: 各社の運行情報', furiSrcStaff:'、駅係員の設定',
    newsTitle:'お知らせ ・ 運転見合わせと気象情報', aiSummary:'AI要約', aiNote:'AI要約(誤りを含む場合があります)。出典: ', gsearch:'Google検索', srcJmaG:'出典: 気象庁、Google検索',
    wxInfoTag:'気象情報 {0}', issuedAt:'({0}日{1}発表)', furiDoing:'{0}では、振替輸送を実施しています。詳しくは各社の案内をご確認ください。', suspDoing:'{0}は運転を見合わせています。', suspDoingPartial:'{0}は一部区間で運転を見合わせています。',
    bPrev:'前へ', bPlay:'再生/一時停止', bNext:'次へ', bFull:'全画面', bSound:'通知音', bSoundTitle:'通知音のオン・オフ', bVads:'動画広告', bVadsTitle:'動画広告(この端末のみ)',
    bPip:'ピクチャーインピクチャー', bPipTitle:'小窓で表示', bRemote:'リモコン', bRemoteTitle:'リモコン・広告', linesCount:'{0}路線',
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
  en: { officialInfo:'Official service information', officialNoData:'This app cannot obtain information for this line. Please check the official source.',
    officialJrLine:'Official information for this line (JR East)', officialJrList:'JR East service information list', keiseiInfo:'Keisei Electric Railway information',
    keiseiNote:'Keisei does not provide service data via ODPT. Showing posts from its official X account (official X embed; loading it loads X scripts).',
    xShow:'Show official X posts', xHide:'Hide posts', xOpen:'Open in X', keiseiOfficial:'Keisei official service information', officialOf:'{0} official service information',
    unannNote:'Cause: not officially announced yet (delay estimated from train positions)', furiTitle:'Transfer transport notice', furiSrc:'Source: operator service information', furiSrcStaff:', station staff settings',
    newsTitle:'Notices · Suspensions and weather', aiSummary:'AI summary', aiNote:'AI summary (may contain errors). Source: ', gsearch:'Google Search', srcJmaG:'Source: JMA, Google Search',
    wxInfoTag:'Weather {0}', issuedAt:'(issued {1} on day {0})', furiDoing:'Transfer transport is in effect on the {0}. Please check operator announcements for details.', suspDoing:'Services on the {0} are suspended.', suspDoingPartial:'Services on part of the {0} are suspended.',
    bPrev:'Previous', bPlay:'Play / pause', bNext:'Next', bFull:'Fullscreen', bSound:'Notification sound', bSoundTitle:'Toggle notification sound', bVads:'Video ads', bVadsTitle:'Video ads (this device only)',
    bPip:'Picture in picture', bPipTitle:'Show in a small window', bRemote:'Remote', bRemoteTitle:'Remote and ads', linesCount:'{0} lines',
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
  zh: { officialInfo:'官方运行信息', officialNoData:'本应用无法获取此线路的信息，请查看官方信息。',
    officialJrLine:'此线路的官方运行信息（JR东日本）', officialJrList:'JR东日本 运行信息一览', keiseiInfo:'京成电铁运行信息',
    keiseiNote:'京成电铁在ODPT上没有运行信息数据。显示其官方X的帖子（X官方嵌入，显示时会加载X的脚本）。',
    xShow:'显示官方X帖子', xHide:'关闭帖子', xOpen:'在X中打开', keiseiOfficial:'京成电铁 官方运行信息', officialOf:'{0} 官方运行信息',
    unannNote:'原因：官方尚未发布（根据列车位置判定延误）', furiTitle:'换乘运输通知', furiSrc:'来源：各公司运行信息', furiSrcStaff:'、车站工作人员设置',
    newsTitle:'通知 ・ 暂停运行与气象信息', aiSummary:'AI摘要', aiNote:'AI摘要（可能有误）。来源：', gsearch:'Google搜索', srcJmaG:'来源：日本气象厅、Google搜索',
    wxInfoTag:'气象信息 {0}', issuedAt:'（{0}日{1}发布）', furiDoing:'{0}正在实施换乘运输，详情请查看各公司公告。', suspDoing:'{0}暂停运行。', suspDoingPartial:'{0}部分区间暂停运行。',
    bPrev:'上一页', bPlay:'播放/暂停', bNext:'下一页', bFull:'全屏', bSound:'通知音', bSoundTitle:'通知音开关', bVads:'视频广告', bVadsTitle:'视频广告（仅此设备）',
    bPip:'画中画', bPipTitle:'小窗显示', bRemote:'遥控器', bRemoteTitle:'遥控器・广告', linesCount:'{0}条线路',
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
  ko: { officialInfo:'공식 운행 정보', officialNoData:'이 앱에서는 이 노선 정보를 가져올 수 없습니다. 공식 정보를 확인해 주세요.',
    officialJrLine:'이 노선의 공식 운행 정보(JR 동일본)', officialJrList:'JR 동일본 운행 정보 목록', keiseiInfo:'게이세이 전철 운행 정보',
    keiseiNote:'게이세이 전철은 ODPT에 운행 정보 데이터가 없습니다. 공식 X 게시물을 표시합니다(X 공식 임베드. 표시하면 X 스크립트를 불러옵니다).',
    xShow:'공식 X 게시물 표시', xHide:'게시물 닫기', xOpen:'X에서 열기', keiseiOfficial:'게이세이 전철 공식 운행 정보', officialOf:'{0} 공식 운행 정보',
    unannNote:'원인: 공식 미발표(열차 위치 정보로 지연 판정)', furiTitle:'대체 수송 안내', furiSrc:'출처: 각 회사 운행 정보', furiSrcStaff:', 역무원 설정',
    newsTitle:'안내 ・ 운행 중단과 기상 정보', aiSummary:'AI 요약', aiNote:'AI 요약(오류가 있을 수 있습니다). 출처: ', gsearch:'Google 검색', srcJmaG:'출처: 일본 기상청, Google 검색',
    wxInfoTag:'기상 정보 {0}', issuedAt:'({0}일 {1} 발표)', furiDoing:'{0}에서는 대체 수송을 실시하고 있습니다. 자세한 내용은 각 회사 안내를 확인해 주세요.', suspDoing:'{0} 운행을 중단하고 있습니다.', suspDoingPartial:'{0} 일부 구간 운행을 중단하고 있습니다.',
    bPrev:'이전', bPlay:'재생/일시정지', bNext:'다음', bFull:'전체 화면', bSound:'알림음', bSoundTitle:'알림음 켜기/끄기', bVads:'동영상 광고', bVadsTitle:'동영상 광고(이 기기만)',
    bPip:'화면 속 화면', bPipTitle:'작은 창으로 표시', bRemote:'리모컨', bRemoteTitle:'리모컨・광고', linesCount:'{0}개 노선',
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
    helpCand:'候補の見方', helpCandBody:'各候補には所要時間・発着時刻の目安・料金・使う路線・乗換回数が出ます。料金が計算できる候補の中でいちばん安いものに「最安」が付きます。料金データがない候補はその旨を表示し、その場合はバッジも「最安（料金が分かる中で）」と表示します。候補をタップすると、途中駅や乗換えの詳しい表示が出ます。',
    helpLang:'言語とテーマ', helpLangBody:'言語は設定から日本語・English・中文・한국어に切り替えられます。画面の明るさ（自動／ライト／ダーク）も設定で変えられます。',
    helpSrc:'データ出典', helpSrcBody:'運行情報・駅・路線などのデータは公共交通オープンデータセンター（ODPT）等を利用しています。天気は気象庁、運賃の計算にはきっぷナビのデータを利用しています。',
    helpEst:'料金・時刻は目安です', helpEstBody:'所要時間と到着時刻は時刻表の停車パターン（快速・急行・直通を含む）からの目安で、列車によって停車駅が違う場合があります。有料ライナー・特急は通常候補に入れていません。料金も計算できる範囲の目安です。実際の運行・料金は各社の案内でご確認ください。',
    helpDelay:'遅延表示の意味', helpDelayBody:'「遅延の可能性あり」は、リアルタイムの列車位置などと静的なデータ（時刻表・通常の運行）の差から遅れが見込まれる場合の表示です。鉄道会社が発表していない遅延も含むため、断定ではなく可能性として表示しています。' },
  en: { candTitle:'Route options ({0})', candTap:'Tap for details', cheapest:'Cheapest', fareNoData:'No fare data', icFare:'IC ¥{0}', ticketFare:'Ticket ¥{0}',
    delayMaybe:'Possible delay', delayMaybeLine:'Possible delay on {0}', transfersN:'{0} transfers', direct:'No transfers', help:'Help',
    helpHow:'How to use', helpHowBody:'Enter departure and arrival stations in Route search to see a list of route options. Options let you prefer fewer transfers or cheaper fares, and set a via station or time.',
    helpCand:'Reading the options', helpCandBody:'Each option shows duration, estimated departure/arrival, fare, lines used and transfers. The cheapest among options with fare data is marked. Options without fare data say so, and then the badge reads “Cheapest (of known fares)”. Tap an option for intermediate stops and transfer details.',
    helpLang:'Language & theme', helpLangBody:'Switch language (Japanese / English / Chinese / Korean) in Settings. Screen brightness (Auto / Light / Dark) is also in Settings.',
    helpSrc:'Data sources', helpSrcBody:'Service, station and line data use the Public Transportation Open Data Center (ODPT) and others. Weather is from the Japan Meteorological Agency; fare calculation uses Kippu Navi data.',
    helpEst:'Fares & times are estimates', helpEstBody:'Duration and arrival are estimated from timetable stopping patterns (including express and through services); stops may differ by train. Paid liners and limited expresses are not included in normal options. Fares are estimates where calculable. Please check operator information for actual services and fares.',
    helpDelay:'About delay notices', helpDelayBody:'"Possible delay" means a delay is expected from differences between real-time train positions and static data (timetables / normal operation). It includes delays not announced by operators, so it is shown as a possibility, not a certainty.' },
  zh: { candTitle:'路线候选（{0}条）', candTap:'点击查看详情', cheapest:'最便宜', fareNoData:'无票价数据', icFare:'IC {0}日元', ticketFare:'车票 {0}日元',
    delayMaybe:'可能延误', delayMaybeLine:'{0}可能延误', transfersN:'换乘{0}次', direct:'无需换乘', help:'帮助',
    helpHow:'使用方法', helpHowBody:'在「路线搜索」输入出发站和到达站即可看到候选路线列表。选项中可选择换乘较少、票价便宜等条件，也可设置经由站和时间。',
    helpCand:'候选的看法', helpCandBody:'每条候选显示所需时间、出发/到达估算、票价、使用线路和换乘次数。有票价数据的候选中最便宜的会标为「最便宜」，无票价数据的会注明，此时标记为「最便宜（已知票价中）」。点击候选可看中间站和换乘详情。',
    helpLang:'语言与主题', helpLangBody:'可在设置中切换日语・English・中文・한국어。画面明暗（自动／浅色／深色）也在设置中更改。',
    helpSrc:'数据来源', helpSrcBody:'运行信息・车站・线路等数据使用公共交通开放数据中心（ODPT）等。天气来自日本气象厅，票价计算使用きっぷナビ的数据。',
    helpEst:'票价・时间为估算', helpEstBody:'所需时间和到达时刻根据时刻表停靠模式（含快车与直通列车）估算，不同列车停靠站可能不同。收费列车与特急不纳入普通候选。票价也是可计算范围内的估算。实际运行和票价请以各公司公告为准。',
    helpDelay:'延误显示的含义', helpDelayBody:'「可能延误」表示根据实时列车位置等与静态数据（时刻表・通常运行）的差异预计会有延误。包含铁路公司未发布的延误，因此只显示为可能性而非确定。' },
  ko: { candTitle:'경로 후보({0}건)', candTap:'탭하면 상세 표시', cheapest:'최저가', fareNoData:'요금 데이터 없음', icFare:'IC {0}엔', ticketFare:'승차권 {0}엔',
    delayMaybe:'지연 가능성 있음', delayMaybeLine:'{0}은(는) 지연 가능성 있음', transfersN:'환승 {0}회', direct:'환승 없음', help:'도움말',
    helpHow:'사용 방법', helpHowBody:'「경로 검색」에서 출발역과 도착역을 입력하면 경로 후보 목록이 나옵니다. 옵션에서 환승 적게, 요금 저렴하게 등의 조건과 경유역·시간 지정도 가능합니다.',
    helpCand:'후보 보는 법', helpCandBody:'각 후보에는 소요 시간, 출발/도착 추정, 요금, 이용 노선, 환승 횟수가 표시됩니다. 요금 데이터가 있는 후보 중 가장 저렴한 것에 「최저가」가 붙고, 데이터가 없는 후보는 그 사실을 표시하고, 그 경우 배지도 「최저가(요금을 아는 것 중)」로 표시합니다. 후보를 탭하면 중간역과 환승 상세가 나옵니다.',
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

// Gemini改善: 発時刻なし経路の明示・欠損会社の代替導線・年末年始バナー
const U8 = {
  ja: { estLabel:'目安', estBadge:'時刻表未対応・標準時間計算', nyMore:'詳細', nyLess:'閉じる',
    gapNote:'{0}は時刻表・運賃データが一部未対応のため、標準所要時間＋推定運賃で計算しています。', gapLink:'公式時刻表はこちら', rowMore:'詳細' },
  en: { estLabel:'estimate', estBadge:'No timetable data · standard-time estimate', nyMore:'Details', nyLess:'Close',
    gapNote:'{0} timetable/fare data is partly unavailable, so standard running time and estimated fares are used.', gapLink:'Official timetable', rowMore:'Details' },
  zh: { estLabel:'估算', estBadge:'无时刻表数据・按标准时间估算', nyMore:'查看详情', nyLess:'关闭',
    gapNote:'{0}的时刻表・票价数据部分未涵盖，按标准所需时间＋估算票价计算。', gapLink:'官方时刻表', rowMore:'详情' },
  ko: { estLabel:'추정', estBadge:'시간표 데이터 없음・표준 시간으로 계산', nyMore:'자세히 보기', nyLess:'닫기',
    gapNote:'{0}은(는) 시간표・요금 데이터가 일부 없어 표준 소요 시간＋추정 요금으로 계산합니다.', gapLink:'공식 시간표', rowMore:'자세히' },
};
for (const k of Object.keys(U8)) Object.assign(U[k], U8[k]);

// ClaudeレビューP4-P8: 時刻指定の実列車寄せ・終夜運転注意・最安限定・同駅文言・部分運賃
const U9 = {
  ja: { sameStation:'出発駅と到着駅が同じです。別の駅を選んでください。同名の別駅同士は、候補から路線名付きの駅を選ぶと検索できます。',
    noRoute:'経路が見つかりませんでした。駅名を候補から選び直してください。',
    ended:'本日の運行は終了した可能性があります',
    endedNote:'この時刻以降の列車が時刻表で見つかりませんでした。本日の運行は終了した可能性があります。公式で確認してください。',
    arrNoTrain:'希望到着までに着く列車が時刻表で見つかりませんでした（終電後・始発前の可能性があります）。公式で確認してください。',
    specNext:'指定時刻以降の列車', arrTrain:'到着希望に間に合う列車',
    allNight:'⚠ 終夜運転・臨時列車は時刻表に未反映です。大晦日深夜〜元日早朝は、終夜運転や臨時列車がある一方で終電が繰り上がる路線もあります。公式で確認してください。',
    cheapestKnown:'最安（料金が分かる中で）', arrEstShort:'到着は目安',
    nextDay:'翌', prevDay:'前日', infoUnknownLines:'運行情報なし: {0}',
    dataFail:'運行情報を取得できていません。運休・遅延が反映されていない可能性があります。',
    dataStale:'運行情報が{0}分前のものです。最新の運行状況と異なる可能性があります。',
    farePartial:'運賃（部分）', farePartialNote:'計算できる区間だけ表示しています。合計運賃は出せません。',
    fareUnknownPart:'{0} {1}→{2}：運賃データ未対応' },
  en: { sameStation:'Departure and arrival stations are the same. Please choose different stations. For two different stations with the same name, pick the station with its line name from the suggestions.',
    noRoute:'No route found. Please choose station names from the suggestions again.',
    ended:'Service may have ended for today',
    endedNote:'No train at or after this time was found in the timetable. Service may have ended for today. Please check the operator.',
    arrNoTrain:'No train arriving by your desired time was found in the timetable (it may be after the last train or before the first). Please check the operator.',
    specNext:'First train at/after specified time', arrTrain:'Train meeting your arrival time',
    allNight:'⚠ All-night and extra New Year trains are not reflected in the timetable. On New Year’s Eve night some lines run all night or add trains, while others end earlier. Please check the operator.',
    cheapestKnown:'Cheapest (of known fares)', arrEstShort:'arrival est.',
    nextDay:'next day ', prevDay:'prev. day ', infoUnknownLines:'No service info: {0}',
    dataFail:'Service information could not be loaded. Suspensions and delays may not be reflected.',
    dataStale:'Service information is {0} min old and may differ from the current situation.',
    farePartial:'Fare (partial)', farePartialNote:'Only sections that can be calculated are shown. No total fare can be given.',
    fareUnknownPart:'{0} {1} → {2}: no fare data' },
  zh: { sameStation:'出发站和到达站相同，请选择不同的车站。同名的不同车站之间，请从候选中选择带线路名的车站。',
    noRoute:'未找到路线。请重新从候选里选择站名。',
    ended:'今日运行可能已结束',
    endedNote:'时刻表中未找到该时间之后的列车，今日运行可能已结束。请以官方信息为准。',
    arrNoTrain:'时刻表中未找到能在希望到达时间前到达的列车（可能已过末班车或尚未到首班车）。请以官方信息为准。',
    specNext:'指定时间之后的第一班车', arrTrain:'能赶上希望到达的列车',
    allNight:'⚠ 通宵运行・临时列车未反映在时刻表中。除夕深夜至元旦清晨，有些线路通宵运行或加开列车，也有些线路末班车提前。请以官方信息为准。',
    cheapestKnown:'最便宜（已知票价中）', arrEstShort:'到达为估算',
    nextDay:'次日', prevDay:'前日', infoUnknownLines:'无运行信息：{0}',
    dataFail:'未能获取运行信息，暂停运行・延误可能未反映。',
    dataStale:'运行信息为{0}分钟前的数据，可能与最新运行情况不同。',
    farePartial:'票价（部分）', farePartialNote:'仅显示可计算的区间，无法给出总票价。',
    fareUnknownPart:'{0} {1}→{2}：无票价数据' },
  ko: { sameStation:'출발역과 도착역이 같습니다. 다른 역을 선택해 주세요. 같은 이름의 다른 역끼리는 후보에서 노선명이 붙은 역을 고르면 검색할 수 있습니다.',
    noRoute:'경로를 찾지 못했습니다. 역명을 후보에서 다시 선택해 주세요.',
    ended:'오늘 운행이 종료되었을 수 있습니다',
    endedNote:'이 시간 이후의 열차를 시간표에서 찾지 못했습니다. 오늘 운행이 종료되었을 수 있습니다. 공식을 확인해 주세요.',
    arrNoTrain:'희망 도착 시간까지 도착하는 열차를 시간표에서 찾지 못했습니다(막차 후・첫차 전일 수 있습니다). 공식을 확인해 주세요.',
    specNext:'지정 시간 이후의 첫 열차', arrTrain:'도착 희망에 맞는 열차',
    allNight:'⚠ 심야 운행・임시 열차는 시간표에 반영되지 않았습니다. 섣달그믐 심야~새해 이른 아침에는 심야 운행이나 임시 열차가 있는 한편 막차가 앞당겨지는 노선도 있습니다. 공식을 확인해 주세요.',
    cheapestKnown:'최저가(요금을 아는 것 중)', arrEstShort:'도착은 추정',
    nextDay:'다음 날 ', prevDay:'전날 ', infoUnknownLines:'운행 정보 없음: {0}',
    dataFail:'운행 정보를 불러오지 못했습니다. 운행 중단・지연이 반영되지 않았을 수 있습니다.',
    dataStale:'운행 정보가 {0}분 전 데이터라 최신 상황과 다를 수 있습니다.',
    farePartial:'요금(부분)', farePartialNote:'계산할 수 있는 구간만 표시합니다. 합계 요금은 낼 수 없습니다.',
    fareUnknownPart:'{0} {1}→{2}: 요금 데이터 없음' },
};
for (const k of Object.keys(U9)) Object.assign(U[k], U9[k]);

// ChatGPT全体レビュー: 乗換接続の実列車確認・到着超過・翌日解釈の明示
const U10 = {
  ja: { connNone:'{0}で接続する列車が時刻表で見つかりません（終電後の可能性があります）',
    connEst:'乗換接続の一部は時刻表が無く推定です',
    arrLate:'希望到着時刻を過ぎる見込みです（到着は推定）',
    specNextDay:'指定時刻は翌日として検索しています' },
  en: { connNone:'No connecting train found in the timetable at {0} (may be after the last train)',
    connEst:'Some connections are estimated (no timetable data)',
    arrLate:'Expected to arrive after your desired time (arrival is an estimate)',
    specNextDay:'The specified time is treated as tomorrow' },
  zh: { connNone:'时刻表中未找到在{0}换乘的列车（可能已过末班车）',
    connEst:'部分换乘连接因无时刻表数据为估算',
    arrLate:'预计将晚于希望到达时间（到达为估算）',
    specNextDay:'指定时间按次日搜索' },
  ko: { connNone:'{0}에서 연결되는 열차를 시간표에서 찾지 못했습니다(막차 후일 수 있습니다)',
    connEst:'일부 환승 연결은 시간표가 없어 추정입니다',
    arrLate:'희망 도착 시간을 넘길 것으로 보입니다(도착은 추정)',
    specNextDay:'지정 시간을 다음 날로 검색합니다' },
};
for (const k of Object.keys(U10)) Object.assign(U[k], U10[k]);

const u = k => (U[S.lang] || U.ja)[k] ?? U.ja[k] ?? k;
const uf = (k, ...a) => a.reduce((s, v, i) => s.split(`{${i}}`).join(v), u(k));
// ---------- ダイヤ区分(平日 w / 土休日 h)判定 ----------
// 土日・国民の祝日・年末年始(12/30〜1/3)は土休日ダイヤで引く。
// 2026-27年末年始は主要各社が12/30〜1/3土休日ダイヤと公式発表
// (東武・小田急は12/30〜1/1と発表、1/2・3は土日)。都電荒川線・ゆりかもめは12/29から。
// 祝日は祝日法の規則(固定日・ハッピーマンデー・春分/秋分近似式・振替・国民の休日)で算出。
const jstParts = (date = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date).map(x => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), hh: +p.hour % 24, mm: +p.minute };
};
const jpHolidaySet = y => {
  const set = new Set(), add = (m, d) => set.add(`${m}-${d}`);
  for (const [m, d] of [[1, 1], [2, 11], [2, 23], [4, 29], [5, 3], [5, 4], [5, 5], [8, 11], [11, 3], [11, 23]]) add(m, d);
  const nthMon = (m, n) => { const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); return 1 + ((8 - first) % 7) + (n - 1) * 7; };
  add(1, nthMon(1, 2)); add(7, nthMon(7, 3)); add(9, nthMon(9, 3)); add(10, nthMon(10, 2));
  add(3, Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)));
  add(9, Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)));
  const key = dt => `${dt.getUTCMonth() + 1}-${dt.getUTCDate()}`;
  // 国民の休日(祝日に挟まれた平日)
  for (let t = Date.UTC(y, 0, 2); t < Date.UTC(y, 11, 31); t += 864e5) {
    const dt = new Date(t), dow = dt.getUTCDay();
    if (dow >= 1 && dow <= 5 && !set.has(key(dt)) && set.has(key(new Date(t - 864e5))) && set.has(key(new Date(t + 864e5)))) set.add(key(dt));
  }
  // 振替休日(祝日が日曜なら、その後の最も近い祝日でない日)
  for (const k of [...set]) {
    const [m, d] = k.split('-').map(Number), t = Date.UTC(y, m - 1, d);
    if (new Date(t).getUTCDay() !== 0) continue;
    let n = t + 864e5; while (set.has(key(new Date(n)))) n += 864e5;
    if (new Date(n).getUTCFullYear() === y) set.add(key(new Date(n)));
  }
  return set;
};
// 運行日(3時区切り)。例: 土曜0:20は金曜の運行日なので、終電(0時台)は金曜ダイヤで引く。
// 暦日(jstParts)と分けて扱うことで、深夜のダイヤ区分と日付表示を混同しない。
const getServiceDate = (date = new Date()) => {
  const { y, m, d, dow, hh } = jstParts(date);
  if (hh >= 3) return { y, m, d, dow };
  const prev = new Date(Date.UTC(y, m - 1, d) - 864e5);
  return { y: prev.getUTCFullYear(), m: prev.getUTCMonth() + 1, d: prev.getUTCDate(), dow: prev.getUTCDay() };
};
// ダイヤ区分は暦日ではなく運行日で判定する。
const diaCal = (date = new Date(), lineId = null) => {
  const { y, m, d, dow } = getServiceDate(date);
  const md = m * 100 + d;
  if ((lineId === 'toei-arakawa' || lineId === 'yurikamome') && (md >= 1229 || md <= 103)) return 'h';
  if (md >= 1230 || md <= 103) return 'h'; // 年末年始
  if (dow === 0 || dow === 6) return 'h';
  return jpHolidaySet(y).has(`${m}-${d}`) ? 'h' : 'w';
};
// 現在時刻(JST・分)。時刻表の base 分と暦をそろえるため端末のタイムゾーンに依存しない。
const nowMinJst = () => { const p = jstParts(); return p.hh * 60 + p.mm; };
// base分(今日0:00 JSTからの分。1440超・負も可)に対応する日時。diaCalの判定に使う。
const dateAtBase = base => { const { y, m, d } = jstParts(); return new Date(Date.UTC(y, m - 1, d) - 9 * 3600e3 + base * 60000); };
// trainOcc は route.js から import(深夜の発生分換算。回帰テスト可能な純関数として分離)
// 年末年始案内(2026-12-29〜2027-01-03のみ表示。内容は各社公式発表、出典は下のリンク)
const NY_TXT = {
  ja: { banner: '年末年始ダイヤ運行中（12/30〜1/3）', t: '年末年始ダイヤ（12/30〜1/3は土休日ダイヤ）', b0: '⚠ 年末年始は各社でダイヤ変更・臨時列車・終電の繰上げ／繰下げなどがあります。このアプリで対応していない変更があるかもしれないので、出かける前に必ず各鉄道会社の公式サイトで確認してください。', b1: 'このアプリの時刻表も土休日ダイヤで表示しています。', b2: '大晦日深夜：JR東日本6路線で臨時列車（山手線・京浜東北・根岸線・中央総武各停・中央線快速・横須賀線・総武本線／成田線）、京王線 新宿〜高尾山口と京成線 京成上野〜京成成田／押上〜京成金町、多摩モノレールは終夜運転。東急は渋谷1:15発の臨時列車（東横線・田園都市線各1本）、京急は終電繰下げ、りんかい線・ゆりかもめは深夜増発。東京メトロ・都営・東武・西武・小田急・相鉄は終夜運転なし。', b3: '初詣増発：京成金町線・東武大師線（1/1〜3）、京急大師線（1/1〜5・9〜11）。臨時列車の時刻は時刻表データに含まれない場合があるため、公式でご確認ください。' },
  en: { banner: 'New Year timetable in effect (Dec 30–Jan 3)', t: 'New Year timetable (Sat/holiday schedule Dec 30–Jan 3)', b0: '⚠ Operators change timetables over the New Year period (extra trains, earlier/later last trains). Some changes may not be reflected in this app, so please check each railway company’s official website before you travel.', b1: 'Timetables in this app also use the Sat/holiday schedule.', b2: 'New Year’s Eve night: JR East runs extra trains on 6 lines; Keio (Shinjuku–Takaosanguchi), Keisei (Keisei-Ueno–Keisei-Narita / Oshiage–Keisei-Kanamachi) and Tama Monorail run all night. Tokyu has one extra train each on the Toyoko and Den-en-toshi lines (Shibuya 1:15), Keikyu extends its last trains, and Rinkai/Yurikamome add late trains. Tokyo Metro, Toei, Tobu, Seibu, Odakyu and Sotetsu have no all-night service.', b3: 'Extra New Year shrine trains: Keisei Kanamachi and Tobu Daishi lines (Jan 1–3), Keikyu Daishi line (Jan 1–5, 9–11). Extra trains may not be in the timetable data; please check the operator.' },
  zh: { banner: '年末年初时刻表运行中（12/30〜1/3）', t: '年末年初时刻表（12/30〜1/3为周末/节假日时刻表）', b0: '⚠ 年末年初各公司会有时刻表变更、临时列车、末班车提前/延后等。本应用可能未涵盖部分变更，出行前请务必查看各铁路公司的官方网站。', b1: '本应用的时刻表也按周末/节假日时刻表显示。', b2: '除夕深夜：JR东日本6条线路加开临时列车；京王线新宿〜高尾山口、京成线京成上野〜京成成田／押上〜京成金町、多摩单轨通宵运行。东急有涩谷1:15出发的临时列车（东横线・田园都市线各1班），京急延后末班车，临海线・百合鸥深夜增发。东京地铁・都营・东武・西武・小田急・相铁无通宵运行。', b3: '初詣增发：京成金町线・东武大師线（1/1〜3）、京急大師线（1/1〜5・9〜11）。临时列车时刻可能不在时刻表数据中，请以官方为准。' },
  ko: { banner: '연말연시 시간표 운행 중(12/30~1/3)', t: '연말연시 시간표(12/30~1/3 토·휴일 시간표)', b0: '⚠ 연말연시에는 각 회사마다 시간표 변경·임시 열차·막차 조정 등이 있습니다. 이 앱에 반영되지 않은 변경이 있을 수 있으니, 출발 전에 반드시 각 철도회사의 공식 사이트를 확인해 주세요.', b1: '이 앱의 시간표도 토·휴일 시간표로 표시합니다.', b2: '섣달그믐 심야: JR 동일본 6개 노선 임시 열차, 게이오선 신주쿠~다카오산구치·게이세이선 게이세이우에노~게이세이나리타/오시아게~게이세이가나마치·다마 모노레일은 심야 운행. 도큐는 시부야 1:15 임시 열차(도요코선·덴엔토시선 각 1편), 게이큐는 막차 연장, 린카이선·유리카모메는 심야 증편. 도쿄 메트로·도에이·도부·세이부·오다큐·소테쓰는 심야 운행 없음.', b3: '새해 참배 증편: 게이세이 가나마치선·도부 다이시선(1/1~3), 게이큐 다이시선(1/1~5·9~11). 임시 열차 시각은 시간표 데이터에 없을 수 있으니 공식을 확인해 주세요.' },
};
function newYearHtml() {
  const { y, m, d } = jstParts(), ymd = y * 10000 + m * 100 + d;
  if (ymd < 20261229 || ymd > 20270103) return '';
  const x = NY_TXT[S.lang] || NY_TXT.ja;
  const links = [['JR東日本','https://www.jreast.co.jp/press/2026/winterextratrain/index.html'],['東京メトロ','https://www.tokyometro.jp/info/225701.html'],['都営地下鉄','https://www.kotsu.metro.tokyo.jp/pickup_information/news/subway/2026/sub_i_2026113012915_h.html'],['東急','https://www.tokyu.co.jp/company/information/detail/62766.html'],['京王','https://www.keio.co.jp/news/update/news_release/news_release2026/pdf/nr20261210_syuuyaunntenn.pdf'],['京成','https://www.keisei.co.jp/news/detail.php?CN=8211'],['東武','https://www.tobu.co.jp/page.jsp?id=130481'],['西武','https://www.seiburailway.jp/file.jsp?id=29017'],['小田急','https://www.odakyu.jp/support/sqhj7l0000000ag9-att/daiya261130.pdf'],['京急','https://www.keikyu.co.jp/assets/pdf/20261130HP_26122RK.pdf'],['相鉄','https://www.sotetsu.co.jp/news/train/info-train-2026-12-07/'],['多摩モノレール','https://www.tama-monorail.co.jp/assets/img/uploads/2026/12/261202_pressrelease.pdf']];
  // ホームを文字の壁にしない: 1行バナー+タップで詳細展開(注意書き・公式リンクは詳細側)
  return `<details class="glass card nycard"><summary class="nybanner"><span class="nybanner-t">⚠ ${esc(x.banner || x.t)}</span><span class="nybanner-more"><span class="ny-show">${esc(u('nyMore'))}</span><span class="ny-hide">${esc(u('nyLess'))}</span><span class="ny-chev" aria-hidden="true"></span></span></summary>
    <div class="nybody"><h2>${esc(x.t)}</h2><p class="nywarn">${esc(x.b0)}</p><p>${esc(x.b1)}</p><p>${esc(x.b2)}</p><p>${esc(x.b3)}</p>
    <p class="nylinks">${links.map(([n,href]) => `<a href="${href}" target="_blank" rel="noopener">${esc(n)}</a>`).join('')}</p></div></details>`;
}
// 大晦日23時〜元日5時(現在時刻または指定時刻がその範囲)では、終夜運転・臨時列車が
// 時刻表に未反映である旨を経路結果に出す(NY_TXTの年末年始期間内の深夜帯)。
const allNightNoteHtml = (specMins = []) => {
  const p = jstParts();
  const nowIn = (p.m === 12 && p.d === 31 && p.hh >= 23) || (p.m === 1 && p.d === 1 && p.hh < 5);
  const specIn = specMins.some(s => s != null
    && ((p.m === 12 && p.d === 31 && (s >= 1380 || s < 300)) || (p.m === 1 && p.d === 1 && s < 300)));
  return nowIn || specIn ? `<p class="rtwarn s-delay rtallnight">${esc(u('allNight'))}</p>` : '';
};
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
// severity: 見合わせ > 一部見合わせ > 遅延 > 直通運転中止 > 再開 > お知らせ > 平常
// 直通中止は自路線が走っているため遅延より下。遅延と併記なら取得側で delay になる。
const SEV = { suspended: 0, partial: 1, delay: 2, through: 3, resumed: 4, other: 5, normal: 6, unknown: 7 };
// 直通運転中止(through)のラベル。i18n.js の STATUS に無いためここで補う。
const THROUGH_LABEL = { ja: '直通運転中止', en: 'Through service suspended', zh: '直通运行中止', ko: '직통 운행 중단' };
const stNameLabel = (lang, s) => s === 'through' ? (THROUGH_LABEL[lang] || THROUGH_LABEL.en) : statusLabel(lang, s);

function statusOf(id) {
  id = { 'jr-keiyo-nishifuna': 'jr-keiyo', 'tm-marunouchi-branch': 'tm-marunouchi', 'tobu-isesaki-oshiage': 'tobu-isesaki', 'toei-oedo-branch': 'toei-oedo' }[id] || id;   // 支線の遅延は本線の情報で見る
  const l = LINE_BY_ID[id], d = S.data?.lines?.[id];
  if (d) return (d.u && !S.showUnann && d.s === 'delay') ? 'normal' : d.s;
  // データに項目が無い路線は「情報なし」。(項目なし=平常とみなすのは、有志の遅延JSONが生きているときだけ)
  if (!S.data?.ok || !l?.cov || !S.data.sources?.includes('rti-giken')) return 'unknown';
  return 'normal';
}
// 情報の出所: official=公式発表 / estimated=列車位置からの独自判定 / volunteer=有志情報 / through=直通先情報 / none=情報なし
const SRC_LABEL = {
  ja: { official: '公式発表', estimated: '独自判定', volunteer: '有志情報', through: '直通先情報', none: '情報なし' },
  en: { official: 'Official', estimated: 'Estimated', volunteer: 'Unofficial', through: 'Via through operator', none: 'No info' },
  zh: { official: '官方发布', estimated: '自行判定', volunteer: '非官方信息', through: '直通方信息', none: '暂无信息' },
  ko: { official: '공식 발표', estimated: '자체 판정', volunteer: '비공식 정보', through: '직통사 정보', none: '정보 없음' },
};
const sourceOf = id => { const d = S.data?.lines?.[id]; if (!d) return 'none'; return d.src || (d.u ? 'estimated' : /有志情報/.test(d.t || '') ? 'volunteer' : /直通先情報/.test(d.t || '') ? 'through' : 'official'); };
const srcBadge = id => { const k = sourceOf(id); return `<span class="srcbadge src-${k}">${esc((SRC_LABEL[S.lang] || SRC_LABEL.ja)[k])}</span>`; };
// データの鮮度(分)。1分更新が前提なので5分超で警告、15分超で強い警告
const dataAgeMin = () => S.data?.updatedAt ? Math.max(0, Math.floor((Date.now() - Date.parse(S.data.updatedAt)) / 60000)) : null;
const ageLabel = () => { const m = dataAgeMin(); if (m == null || Number.isNaN(m)) return ''; const f = { ja: `${m}分前の情報`, en: `${m} min old`, zh: `${m}分钟前的信息`, ko: `${m}분 전 정보` }; return (f[S.lang] || f.ja); };
const noteOf = (id, lang) => { const d = S.data?.lines?.[id]; if (!d) return ''; if (lang === 'en') return d.te || causeText(d.t, 'en') || d.t || ''; if (lang === 'zh' || lang === 'ko') { const st = statusOf(id); return st === 'normal' ? tr(lang, 'allNormal') : st === 'through' ? `${lineName(LINE_BY_ID[id], lang)}: ${THROUGH_LABEL[lang]}` : sentence(lang, st, lineName(LINE_BY_ID[id], lang), causeText(d.t, lang)); } return d.t || ''; };
// 区間: ODPTの範囲があればそれ、なければ文中の「○○〜△△間」。無ければ全線。
// ただし範囲が「全線」でも本文に具体区間がある場合は本文を優先する。
// 一部列車の遅れ・運休では範囲が全線で来ることがあり(例: 中央総武線
// 新検見川〜稲毛の支障で一部運休、範囲=全線)、そのまま使うと無関係な
// 区間(西船橋〜本八幡)まで影響ありとして経路順位を大きく下げてしまう。
const sectionOf = id => {
  const d = S.data?.lines?.[id]; if (!d) return '';
  if (d.r && d.r !== '全線') return d.r;
  const m = /([^\s、。「」()（）]{2,12})[〜～~ー－-]([^\s、。「」()（）]{2,12}?)駅?間/.exec(d.t || '');
  if (!m) return d.r || '全線';
  // 他社・他路線の区間(例「ＪＲ山手線:新宿〜渋谷」)は、この路線の区間ではないので使わない
  const own = (LINE_BY_ID[id]?.ja || '').replace(/線$/, '');
  const other = /[ＪJ][ＲR]|線[:：]?/.test(m[1]) && !(own && m[1].includes(own));
  return other ? (d.r || '全線') : `${m[1]}〜${m[2]}`;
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
const pill = (s, lang = S.lang) => `<span class="pill s-${s}"><i>${STATUS_ICON[s] || '△'}</i>${esc(stNameLabel(lang, s))}</span>`;
const heart = id => `<button class="heart${S.favs.has(id) ? ' on' : ''}" data-fav="${id}" aria-label="${esc(S.favs.has(id) ? t('favDel') : t('favAdd'))}" aria-pressed="${S.favs.has(id)}">${icon('heart')}</button>`;

// ---------- データ ----------
async function loadData(force = false) {
  if (S.demo !== 'off') { S.data = demoData(S.demo); S.fetchedOk = true; paint(); return true; }
  try {
    // 本番: dataブランチ(Actionsが1分ごとに更新)から取得。自動更新は失敗したら同梱のデモデータ。
    // 手動更新(force)は分単位キャッシュを避けて取り直し、失敗はそのまま返す(古い表示を残す)。
    let r = await fetch(`${DATA_URL}?t=${force ? Date.now() : Math.floor(Date.now() / 60000)}`, { cache: 'no-store' }).catch(() => null);
    if ((!r || !r.ok) && !force) r = await fetch('data/delay.json', { cache: 'no-store' });
    if (!r || !r.ok) throw new Error(r?.status || 'network');
    S.data = await r.json(); S.fetchedOk = true;
  } catch (e) { console.warn('delay.json load failed', e); S.fetchedOk = false; }
  if (S.fetchedOk) soundSuspend();
  paint();
  return S.fetchedOk;
}
// 更新ボタン(手動再取得)。自動更新(1分ごと)は従来どおり併存する。
const refreshBtn = () => `<button class="ib" data-refresh="1" aria-label="${esc(t('refresh'))}" title="${esc(t('refresh'))}">${icon('refresh')}</button><span class="upd" data-refresh-msg role="status" aria-live="polite"></span>`;
async function manualRefresh(btn) {
  if (btn.disabled) return;
  const msg = btn.parentElement?.querySelector('[data-refresh-msg]');
  btn.disabled = true; btn.setAttribute('aria-busy', 'true');
  if (msg) msg.textContent = t('refreshing');
  const spin = btn.querySelector('svg')?.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 800, iterations: Infinity });
  const ok = await loadData(true).catch(() => false);
  spin?.cancel(); btn.disabled = false; btn.removeAttribute('aria-busy');
  if (msg) { const txt = ok ? '' : t('refreshFail'); msg.textContent = txt; if (!ok) setTimeout(() => { if (msg.isConnected && msg.textContent === txt) msg.textContent = ''; }, 5000); }
}
const delayedIds = () => sorted(LINES.map(l => l.id).filter(id => ['delay', 'partial', 'suspended', 'through', 'resumed', 'other'].includes(statusOf(id))));

// ---------- お気に入り ----------
async function toggleFav(id) {
  S.favs.has(id) ? S.favs.delete(id) : S.favs.add(id);
  store.set('favs', [...S.favs]);
  if (S.user) FB.saveFavs(S.user.uid, [...S.favs]).catch(e => console.warn(e));
  paint();
}
// ---------- 画面骨格 ----------
// 天気タブは2027-01-02に削除(ユーザ指示)。天気データ自体は全画面ボード表示で使うため残す。
const NAV = () => [['home', 'home', t('home')], ['status', 'train', t('status')], ['route', 'route', u('route')], ['myroute', 'star', u('myroute')], ...(S.desktop ? [['board', 'board', t('board')]] : []), ['settings', 'settings', t('settings')]];
function navHtml() {
  return `<nav class="nav ${S.desktop ? 'rail' : 'bar glass'}" aria-label="main">${NAV().map(([v, ic, lb]) =>
    `<button class="navitem${S.view === v ? ' on' : ''}" data-view="${v}"${S.view === v ? ' aria-current="page"' : ''}><span class="pillind">${icon(ic)}</span><span class="lb">${esc(lb)}</span></button>`).join('')}</nav>`;
}
function langSeg() {
  return `<div class="seg" role="group" aria-label="${esc(t('lang'))}">${['ja', 'en', 'zh', 'ko'].map(l => `<button data-lang="${l}" class="${S.lang === l ? 'on' : ''}">${LANG_LABEL[l]}</button>`).join('')}</div>`;
}
function topbar(title) {
  return `<header class="top"><h1>${esc(title)}</h1><div class="topr"><span class="upd" id="upd"></span>${refreshBtn()}${S.desktop ? langSeg() : ''}</div></header>`;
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
  const v = { home: homeView, status: statusView, route: () => routeView('search'), myroute: () => routeView('my'), weather: weatherView, board: boardView, settings: settingsView, help: helpView }[S.view] || homeView;
  $('#app').innerHTML = `<div class="shell ${S.desktop ? 'is-desktop' : 'is-mobile'}">${bgHtml()}${navHtml()}<main class="main v-${S.view}">${v()}</main></div>`;
  afterMount();
  paint();
  if (sv) restoreScroll(sv); else window.scrollTo(0, 0);
}

// 全ページ共通の背景: 深い紺のグラデーション+駅の点(.aurora)と、画面下の路線カラーの曲線(.hero-lines)
function bgHtml() {
  return `<div class="aurora" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <svg class="hero-lines" viewBox="0 0 1200 180" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120 C300 95 700 130 1200 55" fill="none" stroke="#f68b1e" stroke-width="7"/><path d="M0 150 C320 120 720 155 1200 90" fill="none" stroke="#80c241" stroke-width="7"/><path d="M0 175 C340 150 760 175 1200 125" fill="none" stroke="#00a7db" stroke-width="7"/><circle cx="430" cy="152" r="10" fill="#fff"/><circle cx="610" cy="140" r="10" fill="#fff"/><circle cx="760" cy="148" r="10" fill="#fff"/><circle cx="920" cy="118" r="10" fill="#fff"/></svg>`;
}

// ---------- ホーム ----------
function homeView() {
  return `<section class="home">
    <header class="hero">
      <div class="hero-top"><p class="eyebrow">${esc(new Date().toLocaleDateString({ en:'en-US', zh:'zh-CN', ko:'ko-KR' }[S.lang] || 'ja-JP', { timeZone: 'Asia/Tokyo', month: 'long', day: 'numeric', weekday: 'long' }))}</p><span class="topr">${refreshBtn()}${S.desktop ? langSeg() : ''}</span></div>
      <h1 class="hero-title">${esc(u('homeTitle'))}</h1>
      <p class="hero-sub">${esc(u('homeSub'))}</p>
      <label class="hero-search">${icon('search')}<input id="homeQ" data-stinput="1" type="search" placeholder="${esc(u('homeSearchPh'))}" aria-label="${esc(u('homeSearchPh'))}" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list"><span class="stsug" role="listbox" hidden></span></label>
    </header>
    ${newYearHtml()}
    <div id="homeStation"></div>
    <div id="homeSummary" class="glass card summary"></div>
    <h2 class="sec">${esc(t('favorites'))}</h2>
    <div id="homeFav" class="favgrid"></div>
    <div id="homeLogin"></div>
    <h2 class="sec">${esc(t('delayLines'))}</h2>
    <div id="homeDelay" class="chips"></div>
  </section>`;
}
// 駅情報: 乗り入れ路線・運行状況・次の発車(時刻表データがある範囲のみ。無ければ捏造しない)
function stationNextDeps(lineId, station) {
  const co = LINE_BY_ID[lineId]?.co; if (!tt || !co) return [];
  const rows = tt.get(`${co}|${stNorm(station)}`); if (!rows) return [];
  const order = (S.net?.lines?.[lineId] || []).map(stNorm), i = order.indexOf(stNorm(station));
  const now = new Date(), base = nowMinJst(), cal = diaCal(now, lineId), calNext = diaCal(dateAtBase(base + 1440), lineId);
  const byDir = new Map();
  for (const [dn, c, enc, ty0, paid, lid, dirId] of rows) {
    if ((c !== cal && c !== calNext) || paid) continue;
    if (lineId === 'jr-keiyo' && ty0 === '通勤快速') continue;
    // 他路線の列車の混入を除く(路線IDが無い旧データでは従来どおり)
    if (typeof ttHasLineId !== 'undefined' && ttHasLineId && !ttLineMatches(lineId, lid, { stations: [station] })) continue;
    const k = order.indexOf(stNorm(dn));
    // 行先が駅順に無い直通列車は方向IDの向きで振り分ける
    const dir = k >= 0 && k !== i ? (k > i ? 1 : -1)
      : (lid && dirId ? ttDirSigns.get(`${lid}|${dirId}`) : null);
    if (!dir || i < 0) continue;
    const ty = ty0 === '通勤特快' ? '通勤特別快速' : ty0;
    let m = 0; for (const d of enc.split(',').map(Number)) { m += d; const mm = trainOcc(m, base, c, cal, calNext); if (mm != null) { if (!byDir.has(dir)) byDir.set(dir, []); byDir.get(dir).push([mm, dn, ty || '']); } }
  }
  return [...byDir.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v.sort((a, b) => a[0] - b[0]).slice(0, 3));
}
function stationInfoHtml(name) {
  const lm = typeof findLandmark === 'function' ? findLandmark(name) : null;
  const raw = lm ? lm.st[0][0] : String(name || '').replace(/（.*）$/, '').trim(); if (!raw) return '';
  const occ = S.net?.st?.get(stNorm(raw)) || [];
  const lineIds = [...new Set(occ.map(o => o.line))].filter(id => LINE_BY_ID[id]);
  const rows = lineIds.map(id => {
    const l = LINE_BY_ID[id], st = statusOf(id), deps = stationNextDeps(id, raw);
    return `<article class="stline" style="--c:${l.color}"><div class="stline-head"><span class="dot"></span><div><small>${esc(coName(l))}</small><strong>${esc(lname(l))}</strong></div>${pill(st)} ${srcBadge(id)}</div>
    ${noteOf(id, S.lang) && st !== 'normal' ? `<p class="stnote">${esc(noteOf(id, S.lang))}</p>` : ''}
    ${deps.length ? deps.map(v => `<p class="rtinfo rtnext"><span class="rtnext-list">${v.map(([m, d, ty]) => `<span class="rtnext-chip"><b>${hm(m)}</b> ${ty ? `${esc(ty)} ` : ''}${esc(uf('boundFor', stName(d)))}</span>`).join('')}</span></p>`).join('') : `<p class="stnote">${esc(u('stNoDep'))}</p>`}</article>`;
  }).join('');
  return `<section class="glass card stcard"><div class="stcard-head"><div><small>${esc(lm ? u('landmark') : u('stInfo'))}</small><h2>${esc(lm ? lmName(lm) : stName(raw))}</h2>${lm ? `<p class="stnote">${esc(uf('nearestWalk', stName(raw), lm.st[0][1]))}${lm.st.length > 1 ? ` ／ ${esc(uf('lmAlt', lm.st.slice(1).map(([n, w]) => `${stName(n)} ${w}${u('min')}`).join('・')))}` : ''}</p>` : ''}</div>
    <div class="stcard-act"><button class="btn tonal" data-stgo="${esc(name)}" data-dir="from">${esc(u('goFromHere'))}</button><button class="btn filled" data-stgo="${esc(name)}" data-dir="to">${esc(u('goHere'))}</button><button class="ib" data-stclose="1" aria-label="${esc(u('stClose'))}">✕</button></div></div>
    <h3 class="sec">${esc(u('stLines'))}</h3>${rows || `<p class="stnote">${esc(u('noStationData'))}</p>`}</section>`;
}
function paintHome() {
  const hs = $('#homeStation'); if (hs) hs.innerHTML = S.homeStation ? stationInfoHtml(S.homeStation) : '';
  const ids = delayedIds().filter(id => statusOf(id) !== 'resumed' && statusOf(id) !== 'other');
  $('#homeSummary').innerHTML = `<div class="big"><b>${ids.length}</b><span>${esc(t('delayLines'))}</span></div><div class="meta">${statusBanner()}</div>`;
  const favs = [...S.favs].filter(id => LINE_BY_ID[id]);
  $('#homeFav').innerHTML = favs.length ? sorted(favs).map(id => {
    const l = LINE_BY_ID[id], s = statusOf(id);
    return `<article class="glass card fav s-${s}" data-open="${id}" style="--c:${l.color}"><div class="favhead"><span class="dot"></span><div><small>${esc(coName(l))}</small><strong>${esc(lname(l))}</strong></div>${heart(id)}</div>${pill(s)} ${srcBadge(id)}<p>${esc(noteOf(id, S.lang) || (s === 'normal' ? t('allNormal') : ''))}</p></article>`;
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
  if (S.data?.updatedAt) { const m = dataAgeMin(); bits.push(`${esc(t('updated'))} ${fmtTime(S.data.updatedAt)}`); if (m != null && m >= 2) bits.push(`<span class="${m > 15 ? 'warn strong' : m > 5 ? 'warn' : ''}">${esc(ageLabel())}</span>`); }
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
    if (S.only && !['delay', 'partial', 'suspended', 'through', 'resumed', 'other'].includes(statusOf(id))) return false;
    if (q && !(`${l.ja} ${l.en} ${COMPANIES[l.co].ja} ${COMPANIES[l.co].en}`.toLowerCase().includes(q))) return false;
    return true;
  });
}
function rowHtml(id) {
  const l = LINE_BY_ID[id], s = statusOf(id), n = noteOf(id, S.lang), open = S.sel === id;
  // アコーディオン: タップでその場に全文を展開(もう一度タップで閉じる)。開閉はシェブロンで示す
  const ou = officialUrl(l);
  const detail = open ? `<div class="row-detail"><p class="row-full">${esc(n || t('noReason'))}</p>${unann(id) ? `<p class="note">${esc(u('unannNote'))}</p>` : ''}<span class="row-links">${ou ? `<a class="btn tonal row-official" href="${ou}" target="_blank" rel="noopener noreferrer">${esc(uf('officialOf', coName(l)))}</a>` : ''}${l.co === 'keisei' ? `<a class="btn row-official" href="https://x.com/keiseirailway" target="_blank" rel="noopener noreferrer">${esc(u('xOpen'))}</a>` : ''}</span></div>` : '';
  return `<li class="row s-${s}${open ? ' sel open' : ''}" data-pick="${id}" role="button" tabindex="0" aria-expanded="${open}" aria-label="${esc(lname(l))} ${esc(u('rowMore'))}" style="--c:${l.color}"><span class="bar"></span><div class="rb"><div class="rt"><small>${esc(coName(l))}</small><strong>${esc(lname(l))}</strong></div>${n && !open ? `<p>${esc(n)}</p>` : ''}</div>${srcBadge(id)}${pill(s)}${heart(id)}<span class="row-chev" aria-hidden="true"></span>${detail}</li>`;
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
  return `<div class="dh" style="--c:${l.color}"><span class="bar"></span><div><small>${esc(coName(l))}</small><h3>${esc(lname(l))}</h3></div>${heart(id)}</div>${pill(s)} ${srcBadge(id)}<h4>${esc(t('reason'))}</h4><p>${esc(n || t('noReason'))}</p>${unann(id) ? `<p class="note">${esc(u('unannNote'))}</p>` : ''}${officialHtml(id)}`;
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
  for (const l of LINES) { const st = statusOf(l.id); if ((st === 'suspended' || st === 'partial') && (S.boardGroup === 'all' || l.grp === S.boardGroup)) out.push({ tag: u(st === 'partial' ? 'partialSusp' : 'suspended'), text: uf(st === 'partial' ? 'suspDoingPartial' : 'suspDoing', lname(l)), cls: st === 'partial' ? 'warn' : 'bad' }); }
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
const adStrip = () => { const a = adNow(); return a ? `<div class="adstrip"><img src="${esc(a.d)}" alt=""></div>` : ''; };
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
const stLabel = (lang, st, id) => (st === 'delay' && id && unann(id) && PARTIAL[lang]) || stNameLabel(lang, st);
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
  if (s === 'partial') { const sec = sectionOf(id); return `${tag('一部運転見合わせ', 'tk-warn')}${esc(l.ja)}は、${c ? esc(c) + 'の影響で、' : ''}${sec && sec !== '全線' ? esc(sec) + '間で' : '一部区間で'}運転を見合わせています。`; }
  if (s === 'through') return `${tag('直通運転中止', 'tk-warn')}${esc(l.ja)}は、${c ? esc(c) + 'の影響で、' : ''}直通運転を中止しています。`;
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
const PIC = { // Material Icons: warning / cancel / check_circle / radio_button_unchecked
  delay: '<svg viewBox="0 0 24 24"><path d="M1 21h22L12 2zm12-3h-2v-2h2zm0-4h-2v-4h2z" fill="#ff7a00"/></svg>',
  suspended: '<svg viewBox="0 0 24 24"><path d="M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2m0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8m3.59-13L12 10.59 8.41 7 7 8.41 10.59 12 7 15.59 8.41 17 12 13.41 15.59 17 17 15.59 13.41 12 17 8.41z" fill="#e60012"/></svg>',
  normal: '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8m4.59-12.42L10 14.17l-2.59-2.58L6 13l4 4 8-8z" fill="#2e9e5b"/></svg>'
};
PIC.resumed = PIC.delay; PIC.other = PIC.delay; PIC.partial = PIC.delay; PIC.through = PIC.delay; PIC.unknown = '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" fill="#999"/></svg>';
// 平常運転の路線を会社ごとに(路線記号+会社名)並べる。区分で絞り込み
const WX_ICON = { // Material Icons: wb_sunny / wb_cloudy / umbrella / ac_unit (色は従来どおり)
  1: '<path d="M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.79 1.8 1.41-1.41-1.79-1.79-1.41 1.4z" fill="#ff9f1a"/>',
  2: '<path d="M19.36 10.04C18.67 6.59 15.64 4 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5c0-2.64-2.05-4.78-4.64-4.96z" fill="#9aa7b4"/>',
  3: '<path d="M12 2a9 9 0 0 1 9 9h-8v8a3 3 0 0 1-3 3a3 3 0 0 1-3-3v-1h2v1a1 1 0 0 0 1 1a1 1 0 0 0 1-1v-8H3a9 9 0 0 1 9-9" fill="#2b7fff"/>',
  4: '<path d="M22 11h-4.17l3.24-3.24-1.41-1.42L15 11h-2V9l4.66-4.66-1.42-1.41L13 6.17V2h-2v4.17L7.76 2.93 6.34 4.34 11 9v2H9L4.34 6.34 2.93 7.76 6.17 11H2v2h4.17l-3.24 3.24 1.41 1.42L9 13h2v2l-4.66 4.66 1.42 1.41L11 17.83V22h2v-4.17l3.24 3.24 1.42-1.41L13 15v-2h2l4.66 4.66 1.41-1.42L17.83 13H22z" fill="#5ab0ff"/>',
};
// 関東の簡略図 + 主要都市の天気(ニュースの天気図のイメージ)
function weatherMap(big) {
  const cs = S.cities; if (!cs || !cs.some(c => c.code)) return '';
  return `<ul class="wlist${big ? ' big' : ''}">${cs.map(c => `<li><svg viewBox="0 0 24 24" class="wi">${WX_ICON[String(c.code)[0]] || WX_ICON[2]}</svg><b>${esc(cityName(c.n))}</b><span class="wt">${c.max ? esc(c.max) + '℃' : '–'}</span></li>`).join('')}</ul>`;
}
const tokyoText = () => { const c = S.cities?.find(x => x.n === '東京'); return c?.text ? `${cityName('東京')} ${wxText(c.text)}${c.max ? `　${uf('tokyoHigh', c.max)}` : ''}` : ''; };
const md = d => { const x = new Date(d + 'T00:00:00+09:00'); return `${x.getMonth() + 1}/${x.getDate()}(${(WD4[S.lang] || WD4.ja)[x.getDay()]})`; };
const wxIc = code => `<svg viewBox="0 0 24 24" class="wi">${WX_ICON[String(code)[0]] || WX_ICON[2]}</svg>`;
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
  el.className = 'board panels' + ((fsElement() || (FSMODE() === 'ios' && S.pseudoFs)) ? ' fs' : '') + (FSMODE() === 'ios' && S.pseudoFs ? ' pseudo' : '');
  const PL = plow(), lang = PL[S.boardLang % PL.length]; el.dataset.lang = lang;
  const $l = $('#bleft'), $r = $('#bright'); $l.innerHTML = ''; $r.innerHTML = '';
  const per = 4, pages = boardPages(), pg = S.boardIdx % pages.length, P = pages[pg], cur = P.ids || [];
  S.pageInfo = `${pg + 1}/${pages.length}`;
  S.vadHold = false;
  const tickAll = () => setFoot(foot, footText(items));
  if (P.k === 'vad') { vadPage(P.v); tickAll(); return; }
  if (P.k === 'ad') { $('#bleft').outerHTML = `<div id="bleft" class="pgrid adpage"><img class="adimg" src="${esc(P.d)}" alt=""></div>`; tickAll(); return; }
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
  const g = $('#bleft'); g.outerHTML = `<div id="bleft" class="pgrid">${cards}${cur.length < per && S.kinds.weather ? weatherPanel() : ''}${cur.length + (S.kinds.weather && cur.length < per ? 1 : 0) < per && adNow() ? `<div class="pnl adp"><img src="${esc(adNow().d)}" alt=""></div>` : ''}</div>`;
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
  const COL = { suspended: '#e60012', partial: '#e65c00', through: '#2f7fa8', resumed: '#ff7a00', other: '#ff7a00' };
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
const bcode = () => { let c = ''; try { c = RM.normalizeCode(localStorage.getItem('bcode') || ''); } catch {}
  if (!RM.validCode(c)) {   // 旧6けたコードは新しい12文字コードへ切り替え、広告の移行を予約する
    if (RM.legacyCode(c)) { try { localStorage.setItem('bcodeOld', JSON.stringify({ c, at: Date.now() })); } catch {} }
    c = RM.newCode(); try { localStorage.setItem('bcode', c); } catch {} }
  return c; };
async function migrateOldAds() {
  let old = null; try { old = JSON.parse(localStorage.getItem('bcodeOld') || 'null'); } catch {}
  if (!old?.c) return;
  if (Date.now() - (old.at || 0) > 30 * 864e5) { try { localStorage.removeItem('bcodeOld'); } catch {} return; }
  try { await RM.migrateLegacy(old.c, hostCode); try { localStorage.removeItem('bcodeOld'); } catch {} }
  catch { /* 移行用ルール未反映など。次回起動時に再試行する */ }
}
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
    hostPush(); migrateOldAds(); clearInterval(hostT); hostT = setInterval(hostPush, 30000);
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
    <div class="rcode">${RM.formatCode(code)}</div><div class="rqr"></div><p><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a></p>
    <button class="btn tonal" data-rnew>${esc(u('remoteNewCode'))}</button>
    <h3>${esc(u('adsTitle'))}</h3><p class="note">${esc(u('adsNote'))}</p>
    <div class="radlist"></div><input type="file" accept="image/*" multiple hidden class="rfile"><button class="btn tonal" data-radd>${esc(u('adsAdd'))}</button><p class="err rerr"></p></div>`;
  document.body.appendChild(m);
  RM.qrSvg(url).then(v => { m.querySelector('.rqr').innerHTML = v; }).catch(() => { m.querySelector('.rqr').textContent = u('qrFail'); });
  const paintAds = () => { m.querySelector('.radlist').innerHTML = S.ads.map(a => `<span class="rad"><img src="${esc(a.d)}" alt=""><button data-rdel="${esc(a.id)}">${esc(u('del'))}</button></span>`).join('') || `<small>${esc(u('vadsNone'))}</small>`; };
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
  if (S.net || S.netLoading) return; S.netLoading = true; S.netTried = true; // 失敗しても次回検索で再試行できるよう netTried では止めない
  try {
    let r = await fetch(`${NET_URL}?t=${Math.floor(Date.now() / 3600000)}`).catch(() => null);
    if (!r || !r.ok) r = await fetch('data/network.json').catch(() => null);
    // 徒歩連絡データ(Valhalla/OSM事前計算)。無ければ既存3組の推定で動く
    const wk = await fetch(`${DATA_BASE}walking.json?t=${Math.floor(Date.now() / 3600000)}`).then(x => x.ok ? x.json() : null).catch(() => null);
    if (r && r.ok) { S.net = indexNet(await r.json(), wk); buildTtDirSigns(); refreshDuration(); }
  } catch (e) { console.warn('network.json load failed', e); }
  S.netLoading = false; if (S.view === 'route') { mount(); renderRtOut(); }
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

// 主要ランドマーク→最寄り駅(自前データ)。st: [駅名, 徒歩分数(概算)]、先頭が代表駅。
// 駅名は network.json に存在するものだけを使う(候補表示時に実データで確認する)。
const LANDMARKS = [
  { ja:'東京スカイツリー', en:'Tokyo Skytree', kana:'とうきょうすかいつりー', alias:['スカイツリー','skytree'], st:[['押上',1],['とうきょうスカイツリー',1]] },
  { ja:'東京タワー', en:'Tokyo Tower', kana:'とうきょうたわー', alias:['tokyotower'], st:[['赤羽橋',5],['神谷町',7],['大門',10]] },
  { ja:'東京ディズニーランド', en:'Tokyo Disneyland', kana:'とうきょうでぃずにーらんど', alias:['ディズニーランド','ディズニー','disneyland','tdl'], st:[['舞浜',5]] },
  { ja:'東京ディズニーシー', en:'Tokyo DisneySea', kana:'とうきょうでぃずにーしー', alias:['ディズニーシー','disneysea','tds'], st:[['舞浜',15]] },
  { ja:'羽田空港', en:'Haneda Airport', kana:'はねだくうこう', alias:['haneda','hnd'], st:[['羽田空港第１・第２ターミナル',1],['羽田空港第３ターミナル',1]] },
  { ja:'成田空港', en:'Narita Airport', kana:'なりたくうこう', alias:['narita','nrt'], st:[['成田空港',1],['空港第２ビル',1]] },
  { ja:'浅草寺', en:'Senso-ji Temple', kana:'せんそうじ', alias:['浅草','sensoji','asakusa'], st:[['浅草',5]] },
  { ja:'東京ドーム', en:'Tokyo Dome', kana:'とうきょうどーむ', alias:['tokyodome'], st:[['水道橋',2],['後楽園',2],['春日',3]] },
  { ja:'国立競技場', en:'Japan National Stadium', kana:'こくりつきょうぎじょう', alias:['nationalstadium'], st:[['国立競技場',1],['千駄ケ谷',5],['信濃町',8]] },
  { ja:'横浜みなとみらい', en:'Minato Mirai, Yokohama', kana:'よこはまみなとみらい', alias:['みなとみらい','minatomirai'], st:[['みなとみらい',3],['桜木町',5]] },
  { ja:'幕張メッセ', en:'Makuhari Messe', kana:'まくはりめっせ', alias:['makuharimesse'], st:[['海浜幕張',5]] },
  { ja:'さいたまスーパーアリーナ', en:'Saitama Super Arena', kana:'さいたますーぱーありーな', alias:['スーパーアリーナ','saitamasuperarena'], st:[['さいたま新都心',3],['北与野',7]] },
  { ja:'明治神宮野球場（神宮球場）', en:'Meiji Jingu Stadium', kana:'めいじじんぐうやきゅうじょう', alias:['神宮球場','じんぐうきゅうじょう','jingustadium'], st:[['外苑前',5],['信濃町',12]] },
  { ja:'味の素スタジアム', en:'Ajinomoto Stadium', kana:'あじのもとすたじあむ', alias:['ajinomotostadium'], st:[['飛田給',5]] },
  { ja:'明治神宮', en:'Meiji Jingu Shrine', kana:'めいじじんぐう', alias:['meijijingu'], st:[['原宿',3]] },
  { ja:'皇居', en:'Imperial Palace', kana:'こうきょ', alias:['imperialpalace'], st:[['大手町',8],['桜田門',8],['東京',10]] },
  { ja:'上野公園・上野動物園', en:'Ueno Park / Ueno Zoo', kana:'うえのこうえん', alias:['上野動物園','うえのどうぶつえん','uenopark','uenozoo'], st:[['上野',3]] },
  { ja:'渋谷スクランブル交差点', en:'Shibuya Crossing', kana:'しぶやすくらんぶるこうさてん', alias:['スクランブル交差点','shibuyacrossing'], st:[['渋谷',1]] },
  { ja:'秋葉原電気街', en:'Akihabara Electric Town', kana:'あきはばらでんきがい', alias:['電気街','akihabara'], st:[['秋葉原',2]] },
  { ja:'銀座', en:'Ginza', kana:'ぎんざ', alias:['ginza'], st:[['銀座',2],['有楽町',5]] },
  { ja:'六本木ヒルズ', en:'Roppongi Hills', kana:'ろっぽんぎひるず', alias:['roppongihills'], st:[['六本木',3]] },
  { ja:'お台場', en:'Odaiba', kana:'おだいば', alias:['台場','odaiba'], st:[['お台場海浜公園',3],['台場',3],['東京テレポート',5]] },
  { ja:'豊洲市場', en:'Toyosu Market', kana:'とよすしじょう', alias:['toyosumarket'], st:[['市場前',1]] },
  { ja:'築地場外市場', en:'Tsukiji Outer Market', kana:'つきじじょうがいしじょう', alias:['築地市場','tsukiji'], st:[['築地',4],['東銀座',5]] },
  { ja:'両国国技館', en:'Ryogoku Kokugikan', kana:'りょうごくこくぎかん', alias:['国技館','kokugikan'], st:[['両国',2]] },
  { ja:'東京ビッグサイト', en:'Tokyo Big Sight', kana:'とうきょうびっぐさいと', alias:['ビッグサイト','bigsight'], st:[['東京ビッグサイト',3],['国際展示場',7]] },
  { ja:'横浜中華街', en:'Yokohama Chinatown', kana:'よこはまちゅうかがい', alias:['中華街','chinatown'], st:[['元町・中華街',3],['石川町',5]] },
  { ja:'鎌倉大仏', en:'Great Buddha of Kamakura', kana:'かまくらだいぶつ', alias:['大仏','kamakurabuddha'], st:[['長谷',7]] },
  { ja:'江の島', en:'Enoshima', kana:'えのしま', alias:['江ノ島','enoshima'], st:[['片瀬江ノ島',3],['江ノ島',5]] },
  { ja:'サンリオピューロランド', en:'Sanrio Puroland', kana:'さんりおぴゅーろらんど', alias:['ピューロランド','puroland'], st:[['京王多摩センター',5],['小田急多摩センター',5],['多摩センター',5]] },
  { ja:'よみうりランド', en:'Yomiuriland', kana:'よみうりらんど', alias:['yomiuriland'], st:[['京王よみうりランド',5],['読売ランド前',10]] },
  { ja:'昭和記念公園', en:'Showa Kinen Park', kana:'しょうわきねんこうえん', alias:['showakinenpark'], st:[['西立川',2],['立川',10]] },
  { ja:'井の頭公園', en:'Inokashira Park', kana:'いのかしらこうえん', alias:['inokashirapark'], st:[['井の頭公園',1],['吉祥寺',5]] },
  { ja:'日産スタジアム', en:'Nissan Stadium', kana:'にっさんすたじあむ', alias:['nissanstadium'], st:[['新横浜',12],['小机',7]] },
  { ja:'横浜アリーナ', en:'Yokohama Arena', kana:'よこはまありーな', alias:['yokohamaarena'], st:[['新横浜',5]] },
  { ja:'ZOZOマリンスタジアム', en:'ZOZO Marine Stadium', kana:'ぞぞまりんすたじあむ', alias:['マリンスタジアム','千葉マリンスタジアム','marinestadium'], st:[['海浜幕張',15]] },
  { ja:'東京競馬場', en:'Tokyo Racecourse', kana:'とうきょうけいばじょう', alias:['tokyoracecourse'], st:[['府中競馬正門前',2],['東府中',10]] },
  { ja:'ジブリ美術館', en:'Ghibli Museum', kana:'じぶりびじゅつかん', alias:['ghiblimuseum'], st:[['三鷹',15]] },
  { ja:'サンシャインシティ', en:'Sunshine City', kana:'さんしゃいんしてぃ', alias:['sunshinecity'], st:[['東池袋',3],['池袋',8]] },
  { ja:'麻布台ヒルズ', en:'Azabudai Hills', kana:'あざぶだいひるず', alias:['azabudaihills'], st:[['神谷町',3],['六本木一丁目',5]] },
  { ja:'虎ノ門ヒルズ', en:'Toranomon Hills', kana:'とらのもんひるず', alias:['toranomonhills'], st:[['虎ノ門ヒルズ',2],['虎ノ門',5]] },
  // 神社仏閣・観光地
  { ja:'増上寺', en:'Zojo-ji Temple', kana:'ぞうじょうじ', alias:['zojoji'], st:[['御成門',3],['芝公園',3],['大門',10]] },
  { ja:'神田明神', en:'Kanda Myojin Shrine', kana:'かんだみょうじん', alias:['神田神社','kandamyojin'], st:[['御茶ノ水',5],['末広町',5],['新御茶ノ水',5]] },
  { ja:'湯島天神', en:'Yushima Tenjin Shrine', kana:'ゆしまてんじん', alias:['湯島天満宮','yushimatenjin'], st:[['湯島',2],['上野広小路',5],['御徒町',8]] },
  { ja:'根津神社', en:'Nezu Shrine', kana:'ねづじんじゃ', alias:['nezujinja'], st:[['根津',5],['千駄木',5],['東大前',5]] },
  { ja:'柴又帝釈天', en:'Shibamata Taishakuten', kana:'しばまたたいしゃくてん', alias:['帝釈天','taishakuten'], st:[['柴又',3]] },
  { ja:'川崎大師', en:'Kawasaki Daishi Temple', kana:'かわさきだいし', alias:['kawasakidaishi'], st:[['川崎大師',8],['東門前',7]] },
  { ja:'高幡不動尊', en:'Takahata Fudoson Temple', kana:'たかはたふどうそん', alias:['高幡不動','takahatafudo'], st:[['高幡不動',2]] },
  { ja:'鶴岡八幡宮', en:'Tsurugaoka Hachimangu Shrine', kana:'つるがおかはちまんぐう', alias:['tsurugaokahachimangu'], st:[['鎌倉',10]] },
  { ja:'長谷寺', en:'Hase-dera Temple', kana:'はせでら', alias:['hasedera'], st:[['長谷',5]] },
  { ja:'高尾山', en:'Mt. Takao', kana:'たかおさん', alias:['高尾山薬王院','mttakao','takaosan'], st:[['高尾山口',5]] },
  { ja:'武蔵一宮氷川神社', en:'Hikawa Shrine, Omiya', kana:'むさしいちのみやひかわじんじゃ', alias:['大宮氷川神社','氷川神社','hikawajinja'], st:[['北大宮',10],['大宮',15]] },
  { ja:'成田山新勝寺', en:'Naritasan Shinsho-ji Temple', kana:'なりたさんしんしょうじ', alias:['成田山','naritasan'], st:[['成田',10],['京成成田',10]] },
  { ja:'靖国神社', en:'Yasukuni Shrine', kana:'やすくにじんじゃ', alias:['yasukuni'], st:[['九段下',5],['市ケ谷',10],['飯田橋',10]] },
  { ja:'日枝神社', en:'Hie Shrine', kana:'ひえじんじゃ', alias:['hiejinja'], st:[['赤坂',3],['溜池山王',3],['国会議事堂前',5]] },
  { ja:'亀戸天神', en:'Kameido Tenjin Shrine', kana:'かめいどてんじん', alias:['亀戸天神社','kameidotenjin'], st:[['亀戸',10],['錦糸町',15]] },
  { ja:'富岡八幡宮', en:'Tomioka Hachimangu Shrine', kana:'とみおかはちまんぐう', alias:['tomiokahachimangu'], st:[['門前仲町',3]] },
  { ja:'池上本門寺', en:'Ikegami Honmon-ji Temple', kana:'いけがみほんもんじ', alias:['honmonji'], st:[['池上',10]] },
  { ja:'西新井大師', en:'Nishi-Arai Daishi Temple', kana:'にしあらいだいし', alias:['nishiarai daishi'], st:[['大師前',5],['西新井',10]] },
  // 公園・博物館・水族館・動物園
  { ja:'新宿御苑', en:'Shinjuku Gyoen National Garden', kana:'しんじゅくぎょえん', alias:['shinjukugyoen'], st:[['新宿御苑前',5],['千駄ケ谷',5],['新宿',10]] },
  { ja:'代々木公園', en:'Yoyogi Park', kana:'よよぎこうえん', alias:['yoyogipark'], st:[['原宿',3],['代々木公園',3],['明治神宮前',5]] },
  { ja:'浜離宮恩賜庭園', en:'Hamarikyu Gardens', kana:'はまりきゅうおんしていえん', alias:['浜離宮','hamarikyu'], st:[['汐留',5],['築地市場',7],['新橋',10]] },
  { ja:'六義園', en:'Rikugien Gardens', kana:'りくぎえん', alias:['rikugien'], st:[['駒込',7],['千石',10]] },
  { ja:'清澄庭園', en:'Kiyosumi Garden', kana:'きよすみていえん', alias:['kiyosumigarden'], st:[['清澄白河',3]] },
  { ja:'小石川後楽園', en:'Koishikawa Korakuen Garden', kana:'こいしかわこうらくえん', alias:['koishikawakorakuen'], st:[['後楽園',3],['飯田橋',3],['水道橋',8]] },
  { ja:'葛西臨海公園', en:'Kasai Rinkai Park', kana:'かさいりんかいこうえん', alias:['kasairinkaipark'], st:[['葛西臨海公園',1]] },
  { ja:'駒沢オリンピック公園', en:'Komazawa Olympic Park', kana:'こまざわおりんぴっくこうえん', alias:['駒沢公園','komazawapark'], st:[['駒沢大学',15]] },
  { ja:'東京国立博物館', en:'Tokyo National Museum', kana:'とうきょうこくりつはくぶつかん', alias:['東博','tokyonationalmuseum','tnm'], st:[['上野',10],['鶯谷',10]] },
  { ja:'国立科学博物館', en:'National Museum of Nature and Science', kana:'こくりつかがくはくぶつかん', alias:['科博','kahaku'], st:[['上野',10]] },
  { ja:'国立新美術館', en:'The National Art Center, Tokyo', kana:'こくりつしんびじゅつかん', alias:['nationalartcenter'], st:[['乃木坂',3],['六本木',5]] },
  { ja:'東京国立近代美術館', en:'National Museum of Modern Art, Tokyo', kana:'とうきょうこくりつきんだいびじゅつかん', alias:['近代美術館','momat'], st:[['竹橋',3]] },
  { ja:'鉄道博物館', en:'The Railway Museum', kana:'てつどうはくぶつかん', alias:['てっぱく','railwaymuseum'], st:[['鉄道博物館',1]] },
  { ja:'すみだ水族館', en:'Sumida Aquarium', kana:'すみだすいぞくかん', alias:['sumidaaquarium'], st:[['押上',5],['とうきょうスカイツリー',5]] },
  { ja:'しながわ水族館', en:'Shinagawa Aquarium', kana:'しながわすいぞくかん', alias:['shinagawaaquarium'], st:[['大森海岸',8]] },
  { ja:'多摩動物公園', en:'Tama Zoological Park', kana:'たまどうぶつこうえん', alias:['tamazoo'], st:[['多摩動物公園',1]] },
  { ja:'東武動物公園', en:'Tobu Zoo', kana:'とうぶどうぶつこうえん', alias:['tobuzoo'], st:[['東武動物公園',10]] },
  { ja:'横浜赤レンガ倉庫', en:'Yokohama Red Brick Warehouse', kana:'よこはまあかれんがそうこ', alias:['赤レンガ倉庫','redbrickwarehouse'], st:[['馬車道',6],['日本大通り',6],['桜木町',15]] },
  { ja:'山下公園', en:'Yamashita Park', kana:'やましたこうえん', alias:['yamashitapark'], st:[['元町・中華街',3],['日本大通り',5]] },
  { ja:'八景島シーパラダイス', en:'Yokohama Hakkeijima Sea Paradise', kana:'はっけいじましーぱらだいす', alias:['シーパラダイス','hakkeijima'], st:[['八景島',1]] },
  { ja:'新江ノ島水族館', en:'Enoshima Aquarium', kana:'しんえのしますいぞくかん', alias:['えのすい','enoshimaaquarium'], st:[['片瀬江ノ島',3],['湘南江の島',5]] },
  { ja:'ハリー・ポッター スタジオツアー東京', en:'Warner Bros. Studio Tour Tokyo', kana:'はりーぽったーすたじおつあーとうきょう', alias:['ハリーポッター','harrypotter','スタジオツアー'], st:[['豊島園',2],['練馬',10]] },
  // 商業施設・繁華街
  { ja:'表参道', en:'Omotesando', kana:'おもてさんどう', alias:['omotesando'], st:[['表参道',2],['明治神宮前',5],['原宿',7]] },
  { ja:'東京ミッドタウン', en:'Tokyo Midtown', kana:'とうきょうみっどたうん', alias:['ミッドタウン六本木','tokyomidtown'], st:[['六本木',3],['乃木坂',3]] },
  { ja:'東京ミッドタウン日比谷', en:'Tokyo Midtown Hibiya', kana:'とうきょうみっどたうんひびや', alias:['midtownhibiya'], st:[['日比谷',3],['有楽町',5],['銀座',5]] },
  { ja:'日本橋三越本店', en:'Mitsukoshi Nihombashi', kana:'にほんばしみつこしほんてん', alias:['三越本店','mitsukoshi'], st:[['三越前',1],['日本橋',5],['新日本橋',5]] },
  { ja:'恵比寿ガーデンプレイス', en:'Ebisu Garden Place', kana:'えびすがーでんぷれいす', alias:['gardenplace'], st:[['恵比寿',5]] },
  { ja:'中野ブロードウェイ', en:'Nakano Broadway', kana:'なかのぶろーどうぇい', alias:['nakanobroadway'], st:[['中野',5]] },
  { ja:'巣鴨地蔵通り商店街', en:'Sugamo Jizo-dori Shopping Street', kana:'すがもじぞうどおりしょうてんがい', alias:['巣鴨地蔵通り','とげぬき地蔵','sugamo'], st:[['巣鴨',5]] },
  { ja:'谷中銀座', en:'Yanaka Ginza', kana:'やなかぎんざ', alias:['yanakaginza'], st:[['日暮里',5],['千駄木',5]] },
  { ja:'小江戸川越', en:'Koedo Kawagoe', kana:'こえどかわごえ', alias:['川越一番街','時の鐘','koedokawagoe'], st:[['本川越',10],['川越市',15]] },
  { ja:'ラゾーナ川崎プラザ', en:'Lazona Kawasaki Plaza', kana:'らぞーなかわさきぷらざ', alias:['ラゾーナ川崎','lazona'], st:[['川崎',3]] },
  { ja:'横浜ランドマークタワー', en:'Yokohama Landmark Tower', kana:'よこはまらんどまーくたわー', alias:['ランドマークタワー','landmarktower'], st:[['みなとみらい',3],['桜木町',5]] },
  { ja:'イオンレイクタウン', en:'AEON LakeTown', kana:'いおんれいくたうん', alias:['レイクタウン','laketown'], st:[['越谷レイクタウン',1]] },
  { ja:'ららぽーとTOKYO-BAY', en:'LaLaport TOKYO-BAY', kana:'ららぽーととうきょうべい', alias:['ららぽーと船橋','lalaport'], st:[['南船橋',5],['船橋競馬場',10]] },
  { ja:'南町田グランベリーパーク', en:'Minami-machida Grandberry Park', kana:'みなみまちだぐらんべりーぱーく', alias:['グランベリーパーク','grandberrypark'], st:[['南町田グランベリーパーク',1]] },
  { ja:'コクーンシティ', en:'Cocoon City', kana:'こくーんしてぃ', alias:['cocooncity'], st:[['さいたま新都心',3]] },
  { ja:'ららぽーと柏の葉', en:'LaLaport Kashiwanoha', kana:'ららぽーとかしわのは', alias:['lalaportkashiwanoha'], st:[['柏の葉キャンパス',2]] },
  // スタジアム・ホール
  { ja:'日本武道館', en:'Nippon Budokan', kana:'にっぽんぶどうかん', alias:['武道館','budokan'], st:[['九段下',5]] },
  { ja:'東京体育館', en:'Tokyo Metropolitan Gymnasium', kana:'とうきょうたいいくかん', alias:['tokyogymnasium'], st:[['千駄ケ谷',1],['国立競技場',1]] },
  { ja:'国立代々木競技場', en:'Yoyogi National Gymnasium', kana:'こくりつよよぎきょうぎじょう', alias:['代々木第一体育館','yoyogigymnasium'], st:[['原宿',3],['代々木公園',3],['明治神宮前',5]] },
  { ja:'東京国際フォーラム', en:'Tokyo International Forum', kana:'とうきょうこくさいふぉーらむ', alias:['国際フォーラム','tokyoforum'], st:[['有楽町',1],['東京',5]] },
  { ja:'NHKホール', en:'NHK Hall', kana:'えぬえいちけーほーる', alias:['nhkhall'], st:[['原宿',10],['代々木公園',10]] },
  { ja:'東京芸術劇場', en:'Tokyo Metropolitan Theatre', kana:'とうきょうげいじゅつげきじょう', alias:['芸術劇場','geigeki'], st:[['池袋',2]] },
  { ja:'サントリーホール', en:'Suntory Hall', kana:'さんとりーほーる', alias:['suntoryhall'], st:[['六本木一丁目',5],['溜池山王',10]] },
  { ja:'パシフィコ横浜', en:'Pacifico Yokohama', kana:'ぱしふぃこよこはま', alias:['pacifico'], st:[['みなとみらい',5],['桜木町',12]] },
  { ja:'横浜スタジアム', en:'Yokohama Stadium', kana:'よこはますたじあむ', alias:['ハマスタ','yokohamastadium'], st:[['関内',3],['日本大通り',5]] },
  { ja:'秩父宮ラグビー場', en:'Chichibunomiya Rugby Stadium', kana:'ちちぶのみやらぐびーじょう', alias:['秩父宮','chichibunomiya'], st:[['外苑前',5],['青山一丁目',10]] },
  { ja:'ベルーナドーム', en:'Belluna Dome', kana:'べるーなどーむ', alias:['西武ドーム','seibudome','bellunadome'], st:[['西武球場前',3]] },
  { ja:'埼玉スタジアム2002', en:'Saitama Stadium 2002', kana:'さいたますたじあむにせんに', alias:['埼スタ','saitamastadium'], st:[['浦和美園',15]] },
  { ja:'フクダ電子アリーナ', en:'Fukuda Denshi Arena', kana:'ふくだでんしありーな', alias:['フクアリ','fukudaarena'], st:[['蘇我',8]] },
  { ja:'大井競馬場', en:'Oi Racecourse', kana:'おおいけいばじょう', alias:['oiracecourse'], st:[['立会川',12],['青物横丁',15]] },
  { ja:'戸田競艇場', en:'Boat Race Toda', kana:'とだきょうていじょう', alias:['ボートレース戸田','todaboat'], st:[['戸田公園',10]] },
  // 大学
  { ja:'東京大学（本郷キャンパス）', en:'University of Tokyo, Hongo', kana:'とうきょうだいがく', alias:['東大','universityoftokyo','utokyo'], st:[['東大前',5],['本郷三丁目',8],['根津',8]] },
  { ja:'早稲田大学', en:'Waseda University', kana:'わせだだいがく', alias:['早稲田','wasedauniversity'], st:[['早稲田',5],['高田馬場',15]] },
  { ja:'慶應義塾大学（三田キャンパス）', en:'Keio University, Mita', kana:'けいおうぎじゅくだいがく', alias:['慶應','keiouniversity'], st:[['田町',8],['三田',7],['赤羽橋',8]] },
  { ja:'明治大学（駿河台キャンパス）', en:'Meiji University, Surugadai', kana:'めいじだいがく', alias:['明治','meijiuniversity'], st:[['御茶ノ水',3],['新御茶ノ水',5],['神保町',5]] },
  { ja:'青山学院大学', en:'Aoyama Gakuin University', kana:'あおやまがくいんだいがく', alias:['青学','aoyamagakuin'], st:[['表参道',5],['渋谷',10]] },
  { ja:'立教大学', en:'Rikkyo University', kana:'りっきょうだいがく', alias:['立教','rikkyouniversity'], st:[['池袋',7],['要町',7]] },
  { ja:'中央大学（後楽園キャンパス）', en:'Chuo University, Korakuen', kana:'ちゅうおうだいがく', alias:['中央大','chuouniversity'], st:[['後楽園',5],['春日',5]] },
  { ja:'法政大学（市ケ谷キャンパス）', en:'Hosei University, Ichigaya', kana:'ほうせいだいがく', alias:['法政','hoseiuniversity'], st:[['市ケ谷',10],['飯田橋',10]] },
  { ja:'上智大学', en:'Sophia University', kana:'じょうちだいがく', alias:['上智','sophiauniversity'], st:[['四ツ谷',5]] },
  { ja:'一橋大学', en:'Hitotsubashi University', kana:'ひとつばしだいがく', alias:['一橋','hitotsubashi'], st:[['国立',6]] },
  { ja:'横浜国立大学', en:'Yokohama National University', kana:'よこはまこくりつだいがく', alias:['横国','ynu'], st:[['和田町',15]] },
  { ja:'千葉大学（西千葉キャンパス）', en:'Chiba University, Nishi-Chiba', kana:'ちばだいがく', alias:['千葉大','chibauniversity'], st:[['西千葉',5],['みどり台',7]] },
  { ja:'東京科学大学（大岡山キャンパス）', en:'Institute of Science Tokyo, Ookayama', kana:'とうきょうかがくだいがく', alias:['東工大','東京工業大学','sciencetokyo'], st:[['大岡山',1]] },
  { ja:'駒澤大学', en:'Komazawa University', kana:'こまざわだいがく', alias:['駒澤','komazawauniversity'], st:[['駒沢大学',10]] },
  // 病院
  { ja:'東京大学医学部附属病院', en:'University of Tokyo Hospital', kana:'とうきょうだいがくいがくぶふぞくびょういん', alias:['東大病院','utokyohospital'], st:[['東大前',5],['湯島',8],['本郷三丁目',10]] },
  { ja:'順天堂医院', en:'Juntendo University Hospital', kana:'じゅんてんどういいん', alias:['順天堂病院','juntendo'], st:[['御茶ノ水',5],['新御茶ノ水',5]] },
  { ja:'慶應義塾大学病院', en:'Keio University Hospital', kana:'けいおうぎじゅくだいがくびょういん', alias:['慶應病院','keiohospital'], st:[['信濃町',5]] },
  { ja:'聖路加国際病院', en:"St. Luke's International Hospital", kana:'せいるかこくさいびょういん', alias:['聖路加','stlukes'], st:[['築地',5],['新富町',8]] },
  { ja:'がん研有明病院', en:'Cancer Institute Hospital, Ariake', kana:'がんけんありあけびょういん', alias:['がん研','ganken'], st:[['有明',3],['国際展示場',5]] },
  { ja:'虎の門病院', en:'Toranomon Hospital', kana:'とらのもんびょういん', alias:['toranomonhospital'], st:[['虎ノ門ヒルズ',5],['虎ノ門',5],['神谷町',8]] },
  { ja:'昭和大学病院', en:'Showa University Hospital', kana:'しょうわだいがくびょういん', alias:['昭和大病院','showahospital'], st:[['旗の台',5]] },
  { ja:'日本赤十字社医療センター', en:'Japanese Red Cross Medical Center', kana:'にっぽんせきじゅうじしゃいりょうせんたー', alias:['日赤医療センター','redcrosshospital'], st:[['広尾',5]] },
  { ja:'自治医科大学附属さいたま医療センター', en:'Jichi Medical University Saitama Medical Center', kana:'じちいかだいがくふぞくさいたまいりょうせんたー', alias:['さいたま医療センター','jichi'], st:[['さいたま新都心',7]] },
  { ja:'東海大学医学部付属病院', en:'Tokai University Hospital', kana:'とうかいだいがくいがくぶふぞくびょういん', alias:['東海大病院','tokaihospital'], st:[['伊勢原',15]] },
  // 役所・港・交通拠点
  { ja:'東京都庁', en:'Tokyo Metropolitan Government Building', kana:'とうきょうとちょう', alias:['都庁','tokyometropolitangovernment'], st:[['都庁前',3],['西新宿',5],['新宿',10]] },
  { ja:'国会議事堂', en:'National Diet Building', kana:'こっかいぎじどう', alias:['dietbuilding'], st:[['国会議事堂前',3],['永田町',5]] },
  { ja:'横浜市役所', en:'Yokohama City Hall', kana:'よこはましやくしょ', alias:['yokohamacityhall'], st:[['馬車道',3],['桜木町',5]] },
  { ja:'川崎市役所', en:'Kawasaki City Hall', kana:'かわさきしやくしょ', alias:['kawasakicityhall'], st:[['川崎',10]] },
  { ja:'さいたま市役所', en:'Saitama City Hall', kana:'さいたましやくしょ', alias:['saitamacityhall'], st:[['浦和',10]] },
  { ja:'千葉市役所', en:'Chiba City Hall', kana:'ちばしやくしょ', alias:['chibacityhall'], st:[['千葉みなと',10],['市役所前',3]] },
  { ja:'板橋区役所', en:'Itabashi City Hall', kana:'いたばしくやくしょ', alias:['itabashicityhall'], st:[['板橋区役所前',3],['大山',5]] },
  { ja:'横浜港大さん橋', en:'Osanbashi Pier, Yokohama', kana:'よこはまこうおおさんばし', alias:['大さん橋','osanbashi'], st:[['日本大通り',7],['元町・中華街',10]] },
  { ja:'東京国際クルーズターミナル', en:'Tokyo International Cruise Terminal', kana:'とうきょうこくさいくるーずたーみなる', alias:['クルーズターミナル','cruiseterminal'], st:[['東京国際クルーズターミナル',8]] },
  { ja:'竹芝客船ターミナル', en:'Takeshiba Passenger Ship Terminal', kana:'たけしばきゃくせんたーみなる', alias:['竹芝桟橋','takeshiba'], st:[['竹芝',3],['浜松町',10]] },
  { ja:'バスタ新宿', en:'Shinjuku Expressway Bus Terminal', kana:'ばすたしんじゅく', alias:['バスタ','bustashinjuku'], st:[['新宿',3]] },
  { ja:'東京シティエアターミナル', en:'Tokyo City Air Terminal', kana:'とうきょうしてぃえあたーみなる', alias:['tcat','ティーキャット'], st:[['水天宮前',3],['人形町',5]] },
  // 追加: 東京23区の観光・公園・文化施設
  { ja:'雷門・仲見世通り', en:'Kaminarimon / Nakamise-dori', kana:'かみなりもん・なかみせどおり', alias:['雷門','仲見世','kaminarimon'], st:[['浅草',3]] },
  { ja:'浅草花やしき', en:'Asakusa Hanayashiki', kana:'あさくさはなやしき', alias:['花やしき','hanayashiki'], st:[['浅草',5]] },
  { ja:'合羽橋道具街', en:'Kappabashi Kitchenware Street', kana:'かっぱばしどうぐがい', alias:['合羽橋','かっぱ橋','kappabashi'], st:[['田原町',5],['稲荷町',5]] },
  { ja:'アメ横', en:'Ameyoko Shopping Street', kana:'あめよこ', alias:['アメヤ横丁','ameyoko'], st:[['上野',3],['御徒町',3]] },
  { ja:'すみだ北斎美術館', en:'Sumida Hokusai Museum', kana:'すみだほくさいびじゅつかん', alias:['北斎美術館','hokusaimuseum'], st:[['両国',5],['錦糸町',9]] },
  { ja:'江戸東京博物館', en:'Edo-Tokyo Museum', kana:'えどとうきょうはくぶつかん', alias:['edotokyomuseum'], st:[['両国',3]] },
  { ja:'科学技術館', en:'Science Museum, Tokyo', kana:'かがくぎじゅつかん', alias:['sciencemuseum'], st:[['竹橋',5],['九段下',7]] },
  { ja:'皇居東御苑', en:'East Gardens of the Imperial Palace', kana:'こうきょひがしぎょえん', alias:['東御苑','eastgardens'], st:[['大手町',5],['竹橋',5]] },
  { ja:'北の丸公園', en:'Kitanomaru Park', kana:'きたのまるこうえん', alias:['kitanomarupark'], st:[['竹橋',5],['九段下',5]] },
  { ja:'日比谷公園', en:'Hibiya Park', kana:'ひびやこうえん', alias:['hibiyapark'], st:[['日比谷',2],['内幸町',3]] },
  { ja:'芝公園', en:'Shiba Park', kana:'しばこうえん', alias:['shibapark'], st:[['芝公園',2],['御成門',3]] },
  { ja:'旧芝離宮恩賜庭園', en:'Kyu Shiba Rikyu Gardens', kana:'きゅうしばりきゅうおんしていえん', alias:['旧芝離宮','kyushibarikyu'], st:[['浜松町',3],['大門',5]] },
  { ja:'有栖川宮記念公園', en:'Arisugawa-no-miya Memorial Park', kana:'ありすがわのみやきねんこうえん', alias:['有栖川公園','arisugawapark'], st:[['広尾',3]] },
  { ja:'旧古河庭園', en:'Kyu-Furukawa Gardens', kana:'きゅうふるかわていえん', alias:['kyufurukawa'], st:[['上中里',7],['西ケ原',7]] },
  { ja:'旧岩崎邸庭園', en:'Kyu-Iwasaki-tei Gardens', kana:'きゅういわさきていていえん', alias:['旧岩崎邸','kyuiwasaki'], st:[['湯島',3]] },
  { ja:'飛鳥山公園', en:'Asukayama Park', kana:'あすかやまこうえん', alias:['飛鳥山','asukayama'], st:[['王子',3]] },
  { ja:'石神井公園', en:'Shakujii Park', kana:'しゃくじいこうえん', alias:['shakujiipark'], st:[['石神井公園',7]] },
  { ja:'等々力渓谷', en:'Todoroki Valley', kana:'とどろきけいこく', alias:['todorokivalley'], st:[['等々力',3]] },
  { ja:'九品仏浄真寺', en:'Kuhonbutsu Joshin-ji Temple', kana:'くほんぶつじょうしんじ', alias:['九品仏','kuhonbutsu'], st:[['九品仏',3]] },
  { ja:'豪徳寺', en:'Gotokuji Temple', kana:'ごうとくじ', alias:['gotokuji'], st:[['豪徳寺',5],['宮の坂',5]] },
  { ja:'松陰神社', en:'Shoin Shrine', kana:'しょういんじんじゃ', alias:['shoinjinja'], st:[['松陰神社前',3]] },
  { ja:'明治神宮外苑', en:'Meiji Jingu Gaien', kana:'めいじじんぐうがいえん', alias:['神宮外苑','jingugaien'], st:[['外苑前',5],['青山一丁目',5]] },
  { ja:'東京都庭園美術館', en:'Tokyo Metropolitan Teien Art Museum', kana:'とうきょうとていえんびじゅつかん', alias:['庭園美術館','teienartmuseum'], st:[['目黒',7],['白金台',6]] },
  { ja:'国立西洋美術館', en:'National Museum of Western Art', kana:'こくりつせいようびじゅつかん', alias:['西洋美術館','nmwa'], st:[['上野',7]] },
  { ja:'歌舞伎座', en:'Kabukiza Theatre', kana:'かぶきざ', alias:['kabukiza'], st:[['東銀座',3],['銀座',5]] },
  { ja:'明治座', en:'Meijiza Theatre', kana:'めいじざ', alias:['meijiza'], st:[['浜町',3],['人形町',5]] },
  { ja:'東京宝塚劇場', en:'Tokyo Takarazuka Theater', kana:'とうきょうたからづかげきじょう', alias:['宝塚劇場','takarazuka'], st:[['日比谷',5],['有楽町',5]] },
  { ja:'東京オペラシティ', en:'Tokyo Opera City', kana:'とうきょうおぺらしてぃ', alias:['オペラシティ','operacity'], st:[['初台',3]] },
  { ja:'新国立劇場', en:'New National Theatre, Tokyo', kana:'しんこくりつげきじょう', alias:['newnationaltheatre'], st:[['初台',3]] },
  { ja:'神保町古書店街', en:'Jimbocho Book Town', kana:'じんぼうちょうこしょてんがい', alias:['神保町','jimbocho'], st:[['神保町',3]] },
  { ja:'神楽坂', en:'Kagurazaka', kana:'かぐらざか', alias:['kagurazaka'], st:[['神楽坂',3],['飯田橋',5]] },
  { ja:'二子玉川ライズ', en:'Futako Tamagawa Rise', kana:'ふたこたまがわらいず', alias:['ライズ','futakotamagawa'], st:[['二子玉川',3]] },
  { ja:'目黒川', en:'Meguro River', kana:'めぐろがわ', alias:['meguroriver'], st:[['中目黒',3]] },
  { ja:'水天宮', en:'Suitengu Shrine', kana:'すいてんぐう', alias:['suitengu'], st:[['水天宮前',3]] },
  { ja:'小石川植物園', en:'Koishikawa Botanical Garden', kana:'こいしかわしょくぶつえん', alias:['koishikawabotanical'], st:[['白山',10],['茗荷谷',10]] },
  { ja:'千鳥ケ淵', en:'Chidorigafuchi', kana:'ちどりがふち', alias:['千鳥ヶ淵','chidorigafuchi'], st:[['半蔵門',5],['九段下',5]] },
  { ja:'フジテレビ本社ビル', en:'Fuji TV Headquarters', kana:'ふじてれびほんしゃびる', alias:['フジテレビ','fujitv'], st:[['台場',5],['東京テレポート',5]] },
  { ja:'ダイバーシティ東京プラザ', en:'DiverCity Tokyo Plaza', kana:'だいばーしてぃとうきょうぷらざ', alias:['ダイバーシティ','divercity'], st:[['東京テレポート',3],['台場',5]] },
  { ja:'日本科学未来館', en:'Miraikan', kana:'にっぽんかがくみらいかん', alias:['未来館','miraikan'], st:[['東京国際クルーズターミナル',5],['テレコムセンター',5]] },
  { ja:'有明ガーデン', en:'Ariake Garden', kana:'ありあけがーでん', alias:['ariakegarden'], st:[['有明',3],['国際展示場',5]] },
  { ja:'有明アリーナ', en:'Ariake Arena', kana:'ありあけありーな', alias:['ariakearena'], st:[['新豊洲',8],['有明テニスの森',8]] },
  { ja:'葛西臨海水族園', en:'Tokyo Sea Life Park', kana:'かさいりんかいすいぞくえん', alias:['tokyosealifepark'], st:[['葛西臨海公園',5]] },
  { ja:'高輪ゲートウェイシティ', en:'Takanawa Gateway City', kana:'たかなわげーとうぇいしてぃ', alias:['takanawagatewaycity'], st:[['高輪ゲートウェイ',3]] },
  { ja:'渋谷区役所', en:'Shibuya City Hall', kana:'しぶやくやくしょ', alias:['shibuyacityhall'], st:[['渋谷',5]] },
  { ja:'文京シビックセンター', en:'Bunkyo Civic Center', kana:'ぶんきょうしびっくせんたー', alias:['文京区役所','bunkyocivic'], st:[['後楽園',3],['春日',3]] },
  { ja:'専修大学（神田キャンパス）', en:'Senshu University, Kanda', kana:'せんしゅうだいがく', alias:['専修大','senshuuniversity'], st:[['神保町',3]] },
  { ja:'東洋大学（白山キャンパス）', en:'Toyo University, Hakusan', kana:'とうようだいがく', alias:['東洋大','toyouniversity'], st:[['白山',5]] },
  { ja:'学習院大学', en:'Gakushuin University', kana:'がくしゅういんだいがく', alias:['学習院','gakushuin'], st:[['目白',3]] },
  { ja:'武蔵大学', en:'Musashi University', kana:'むさしだいがく', alias:['武蔵大','musashiuniversity'], st:[['江古田',7]] },
  { ja:'お茶の水女子大学', en:'Ochanomizu University', kana:'おちゃのみずじょしだいがく', alias:['お茶大','ochanomizuuniversity'], st:[['茗荷谷',7],['護国寺',7]] },
  { ja:'東京科学大学（湯島キャンパス）', en:'Institute of Science Tokyo, Yushima', kana:'とうきょうかがくだいがくゆしま', alias:['医科歯科大学','東京医科歯科大学'], st:[['御茶ノ水',5]] },
  { ja:'日本医科大学付属病院', en:'Nippon Medical School Hospital', kana:'にっぽんいかだいがくふぞくびょういん', alias:['日医大病院','nms'], st:[['根津',5],['千駄木',5]] },
  { ja:'東京女子医科大学病院', en:"Tokyo Women's Medical University Hospital", kana:'とうきょうじょしいかだいがくびょういん', alias:['女子医大','twmu'], st:[['若松河田',5]] },
  { ja:'国立がん研究センター中央病院', en:'National Cancer Center Hospital', kana:'こくりつがんけんきゅうせんたーちゅうおうびょういん', alias:['国立がん研究センター','ncch'], st:[['築地',5]] },
  { ja:'三井記念病院', en:'Mitsui Memorial Hospital', kana:'みついきねんびょういん', alias:['mitsuimemorial'], st:[['神田',5],['新日本橋',5]] },
  // 追加: 東京多摩
  { ja:'吉祥寺サンロード', en:'Kichijoji Sunroad', kana:'きちじょうじさんろーど', alias:['サンロード','kichijoji'], st:[['吉祥寺',3]] },
  { ja:'ハモニカ横丁', en:'Harmonica Yokocho', kana:'はもにかよこちょう', alias:['harmonicayokocho'], st:[['吉祥寺',3]] },
  { ja:'小金井公園', en:'Koganei Park', kana:'こがねいこうえん', alias:['koganeipark'], st:[['花小金井',15]] },
  { ja:'大國魂神社', en:'Okunitama Shrine', kana:'おおくにたまじんじゃ', alias:['okunitamajinja'], st:[['府中',5]] },
  { ja:'武蔵野の森総合スポーツプラザ', en:'Musashino Forest Sport Plaza', kana:'むさしののもりそうごうすぽーつぷらざ', alias:['武蔵野の森','musashinomori'], st:[['飛田給',5]] },
  { ja:'立川グリーンスプリングス', en:'GREEN SPRINGS, Tachikawa', kana:'たちかわぐりーんすぷりんぐす', alias:['グリーンスプリングス','greensprings'], st:[['立川',5]] },
  { ja:'ららぽーと立川立飛', en:'LaLaport Tachikawa Tachihi', kana:'ららぽーとたちかわたちひ', alias:['lalaporttachikawa'], st:[['立飛',3]] },
  { ja:'京王れーるランド', en:'Keio Rail-Land', kana:'けいおうれーるらんど', alias:['れーるランド','railland'], st:[['多摩動物公園',3]] },
  { ja:'府中市郷土の森博物館', en:'Fuchu City Kyodo-no-Mori Museum', kana:'ふちゅうしきょうどのもりはくぶつかん', alias:['郷土の森','kyodonomori'], st:[['分倍河原',15]] },
  { ja:'成蹊大学', en:'Seikei University', kana:'せいけいだいがく', alias:['成蹊','seikeiuniversity'], st:[['吉祥寺',15]] },
  { ja:'東京外国語大学', en:'Tokyo University of Foreign Studies', kana:'とうきょうがいこくごだいがく', alias:['外大','tufs'], st:[['多磨',5]] },
  { ja:'電気通信大学', en:'University of Electro-Communications', kana:'でんきつうしんだいがく', alias:['電通大','uec'], st:[['調布',5]] },
  { ja:'東京都立大学（南大沢キャンパス）', en:'Tokyo Metropolitan University, Minami-Osawa', kana:'とうきょうとりつだいがく', alias:['都立大','tmu'], st:[['南大沢',5]] },
  { ja:'中央大学（多摩キャンパス）', en:'Chuo University, Tama', kana:'ちゅうおうだいがくたま', alias:['中大多摩'], st:[['中央大学・明星大学',5]] },
  { ja:'拝島大師', en:'Haijima Daishi Temple', kana:'はいじまだいし', alias:['haijimadaishi'], st:[['拝島',5]] },
  { ja:'コストコ多摩境倉庫店', en:'Costco Tama-Sakai', kana:'こすとこたまさかいそうこてん', alias:['コストコ多摩境','costco'], st:[['多摩境',5]] },
  // 追加: 神奈川
  { ja:'生田緑地', en:'Ikuta Ryokuchi Park', kana:'いくたりょくち', alias:['ikutaryokuchi'], st:[['向ヶ丘遊園',15]] },
  { ja:'藤子・F・不二雄ミュージアム', en:'Fujiko F. Fujio Museum', kana:'ふじこえふふじおみゅーじあむ', alias:['ドラえもんミュージアム','fujikomuseum'], st:[['登戸',15],['向ヶ丘遊園',15]] },
  { ja:'川崎水族館（カワスイ）', en:'Kawasaki Aquarium', kana:'かわさきすいぞくかん', alias:['カワスイ','kawasui'], st:[['川崎',3]] },
  { ja:'ミューザ川崎シンフォニーホール', en:'Muza Kawasaki Symphony Hall', kana:'みゅーざかわさきしんふぉにーほーる', alias:['ミューザ川崎','muza'], st:[['川崎',3]] },
  { ja:'川崎競馬場', en:'Kawasaki Racecourse', kana:'かわさきけいばじょう', alias:['kawasakiracecourse'], st:[['港町',5]] },
  { ja:'等々力陸上競技場', en:'Todoroki Athletics Stadium', kana:'とどろきりくじょうきょうぎじょう', alias:['等々力スタジアム','todorokistadium'], st:[['武蔵小杉',15],['新丸子',10]] },
  { ja:'港の見える丘公園', en:'Harbor View Park, Yokohama', kana:'みなとのみえるおかこうえん', alias:['harborviewpark'], st:[['元町・中華街',5]] },
  { ja:'横浜美術館', en:'Yokohama Museum of Art', kana:'よこはまびじゅつかん', alias:['yokohamamuseum'], st:[['みなとみらい',5]] },
  { ja:'よこはまコスモワールド', en:'Yokohama Cosmo World', kana:'よこはまこすもわーるど', alias:['コスモワールド','cosmoworld'], st:[['みなとみらい',5],['桜木町',10]] },
  { ja:'カップヌードルミュージアム横浜', en:'Cup Noodles Museum Yokohama', kana:'かっぷぬーどるみゅーじあむよこはま', alias:['カップヌードルミュージアム','cupnoodlesmuseum'], st:[['みなとみらい',8],['馬車道',8]] },
  { ja:'横浜ハンマーヘッド', en:'Yokohama Hammerhead', kana:'よこはまはんまーへっど', alias:['ハンマーヘッド','hammerhead'], st:[['馬車道',10]] },
  { ja:'伊勢山皇大神宮', en:'Iseyama Kotaijingu Shrine', kana:'いせやまこうたいじんぐう', alias:['iseyama'], st:[['桜木町',10],['日ノ出町',10]] },
  { ja:'弘明寺', en:'Gumyo-ji Temple', kana:'ぐみょうじ', alias:['gumyoji'], st:[['弘明寺',5]] },
  { ja:'称名寺', en:'Shomyo-ji Temple', kana:'しょうみょうじ', alias:['shomyoji'], st:[['金沢文庫',10]] },
  { ja:'神奈川県庁', en:'Kanagawa Prefectural Government', kana:'かながわけんちょう', alias:['県庁','kanagawaprefecture'], st:[['日本大通り',3],['関内',7]] },
  { ja:'三笠公園', en:'Mikasa Park, Yokosuka', kana:'みかさこうえん', alias:['mikasapark'], st:[['横須賀中央',15]] },
  { ja:'ヴェルニー公園', en:'Verny Park, Yokosuka', kana:'ゔぇるにーこうえん', alias:['vernypark'], st:[['汐入',5]] },
  { ja:'逗子海岸', en:'Zushi Beach', kana:'ずしかいがん', alias:['zushibeach'], st:[['逗子・葉山',10],['逗子',10]] },
  { ja:'建長寺', en:'Kencho-ji Temple', kana:'けんちょうじ', alias:['kenchoji'], st:[['北鎌倉',15]] },
  { ja:'円覚寺', en:'Engaku-ji Temple', kana:'えんがくじ', alias:['engakuji'], st:[['北鎌倉',3]] },
  { ja:'明月院', en:'Meigetsu-in Temple', kana:'めいげついん', alias:['meigetsuin'], st:[['北鎌倉',10]] },
  { ja:'小町通り', en:'Komachi-dori Street, Kamakura', kana:'こまちどおり', alias:['komachidori'], st:[['鎌倉',3]] },
  { ja:'由比ガ浜海岸', en:'Yuigahama Beach', kana:'ゆいがはまかいがん', alias:['由比ヶ浜','yuigahama'], st:[['和田塚',5],['由比ヶ浜',5]] },
  { ja:'稲村ケ崎', en:'Inamuragasaki', kana:'いなむらがさき', alias:['稲村ヶ崎','inamuragasaki'], st:[['稲村ヶ崎',3]] },
  { ja:'片瀬海岸', en:'Katase Beach', kana:'かたせかいがん', alias:['katasebeach'], st:[['片瀬江ノ島',3]] },
  { ja:'鵠沼海岸', en:'Kugenuma Beach', kana:'くげぬまかいがん', alias:['kugenuma'], st:[['鵠沼海岸',5]] },
  { ja:'辻堂海浜公園', en:'Tsujido Seaside Park', kana:'つじどうかいひんこうえん', alias:['tsujidopark'], st:[['辻堂',15]] },
  { ja:'サザンビーチちがさき', en:'Southern Beach Chigasaki', kana:'さざんびーちちがさき', alias:['サザンビーチ','southernbeach'], st:[['茅ケ崎',15]] },
  { ja:'寒川神社', en:'Samukawa Shrine', kana:'さむかわじんじゃ', alias:['samukawajinja'], st:[['宮山',5]] },
  { ja:'淵野辺公園', en:'Fuchinobe Park', kana:'ふちのべこうえん', alias:['fuchinobepark'], st:[['淵野辺',10]] },
  { ja:'小田原城', en:'Odawara Castle', kana:'おだわらじょう', alias:['odawaracastle'], st:[['小田原',10]] },
  { ja:'湯河原温泉', en:'Yugawara Onsen', kana:'ゆがわらおんせん', alias:['yugawara'], st:[['湯河原',10]] },
  { ja:'熱海サンビーチ', en:'Atami Sun Beach', kana:'あたみさんびーち', alias:['サンビーチ','atamisunbeach'], st:[['熱海',5]] },
  { ja:'三浦海岸', en:'Miura Beach', kana:'みうらかいがん', alias:['miurabeach'], st:[['三浦海岸',5]] },
  { ja:'横浜市立大学附属病院', en:'Yokohama City University Hospital', kana:'よこはましりつだいがくふぞくびょういん', alias:['横浜市大病院','ycuhospital'], st:[['金沢八景',10]] },
  // 追加: 千葉
  { ja:'千葉ポートタワー', en:'Chiba Port Tower', kana:'ちばぽーとたわー', alias:['ポートタワー','chibaporttower'], st:[['千葉みなと',15]] },
  { ja:'千葉市動物公園', en:'Chiba Zoological Park', kana:'ちばしどうぶつこうえん', alias:['千葉動物公園','chibazoo'], st:[['動物公園',3]] },
  { ja:'亥鼻公園・千葉城', en:'Inohana Park / Chiba Castle', kana:'いのはなこうえん・ちばじょう', alias:['亥鼻公園','千葉城','chibacastle'], st:[['本千葉',10]] },
  { ja:'千葉神社', en:'Chiba Shrine', kana:'ちばじんじゃ', alias:['chibajinja'], st:[['千葉',10],['本千葉',10]] },
  { ja:'稲毛海浜公園', en:'Inage Seaside Park', kana:'いなげかいひんこうえん', alias:['inagepark'], st:[['稲毛海岸',15]] },
  { ja:'船橋競馬場', en:'Funabashi Racecourse', kana:'ふなばしけいばじょう', alias:['funabashiracecourse'], st:[['船橋競馬場',5]] },
  { ja:'船橋大神宮', en:'Funabashi Daijingu Shrine', kana:'ふなばしだいじんぐう', alias:['意富比神社','funabashidaijingu'], st:[['大神宮下',3]] },
  { ja:'中山法華経寺', en:'Nakayama Hokekyo-ji Temple', kana:'なかやまほけきょうじ', alias:['法華経寺','hokekyoji'], st:[['下総中山',10]] },
  { ja:'葛飾八幡宮', en:'Katsushika Hachimangu Shrine', kana:'かつしかはちまんぐう', alias:['katsushikahachimangu'], st:[['本八幡',10]] },
  { ja:'松戸戸定邸', en:'Tojo-tei House, Matsudo', kana:'まつどとじょうてい', alias:['戸定邸','tojotei'], st:[['松戸',10]] },
  { ja:'本土寺', en:'Hondo-ji Temple', kana:'ほんどじ', alias:['hondoji'], st:[['北小金',10]] },
  { ja:'柏の葉公園', en:'Kashiwanoha Park', kana:'かしわのはこうえん', alias:['kashiwanoha'], st:[['柏の葉キャンパス',10]] },
  { ja:'手賀沼', en:'Lake Teganuma', kana:'てがぬま', alias:['teganuma'], st:[['我孫子',15]] },
  { ja:'佐倉城址公園', en:'Sakura Castle Park', kana:'さくらじょうしこうえん', alias:['佐倉城','sakuracastle'], st:[['佐倉',15],['京成佐倉',15]] },
  { ja:'国立歴史民俗博物館', en:'National Museum of Japanese History', kana:'こくりつれきしみんぞくはくぶつかん', alias:['歴博','rekishaku'], st:[['京成佐倉',15],['佐倉',15]] },
  { ja:'水郷佐原', en:'Suigo Sawara', kana:'すいごうさわら', alias:['佐原の町並み','sawara'], st:[['佐原',10]] },
  { ja:'潮来あやめ園', en:'Itako Ayame Garden', kana:'いたこあやめえん', alias:['あやめ園','itako'], st:[['潮来',10]] },
  { ja:'鹿島神宮', en:'Kashima Jingu Shrine', kana:'かしまじんぐう', alias:['kashimajingu'], st:[['鹿島神宮',10]] },
  { ja:'一宮海岸', en:'Ichinomiya Beach', kana:'いちのみやかいがん', alias:['ichinomiyabeach'], st:[['上総一ノ宮',15]] },
  { ja:'御宿海岸', en:'Onjuku Beach', kana:'おんじゅくかいがん', alias:['onjukubeach'], st:[['御宿',10]] },
  { ja:'勝浦朝市', en:'Katsuura Morning Market', kana:'かつうらあさいち', alias:['katsuura'], st:[['勝浦',10]] },
  { ja:'誕生寺', en:'Tanjo-ji Temple', kana:'たんじょうじ', alias:['tanjoji'], st:[['安房小湊',10]] },
  { ja:'館山城', en:'Tateyama Castle', kana:'たてやまじょう', alias:['tateyamacastle'], st:[['館山',15]] },
  { ja:'鋸山・日本寺', en:'Mt. Nokogiri / Nihon-ji Temple', kana:'のこぎりやま・にほんじ', alias:['鋸山','日本寺','nokogiriyama'], st:[['浜金谷',15]] },
  { ja:'千葉県庁', en:'Chiba Prefectural Government', kana:'ちばけんちょう', alias:['chibaprefecture'], st:[['本千葉',10],['千葉',15]] },
  { ja:'千葉大学医学部附属病院', en:'Chiba University Hospital', kana:'ちばだいがくいがくぶふぞくびょういん', alias:['千葉大病院','chibahospital'], st:[['本千葉',15]] },
  // 追加: 埼玉
  { ja:'大宮公園', en:'Omiya Park', kana:'おおみやこうえん', alias:['omiyapark'], st:[['大宮公園',5],['北大宮',10]] },
  { ja:'駒場スタジアム', en:'Komaba Stadium, Urawa', kana:'こまばすたじあむ', alias:['浦和駒場スタジアム','komabastadium'], st:[['浦和',15]] },
  { ja:'浦和競馬場', en:'Urawa Racecourse', kana:'うらわけいばじょう', alias:['urawaracecourse'], st:[['南浦和',15]] },
  { ja:'所沢航空記念公園', en:'Tokorozawa Aviation Memorial Park', kana:'ところざわこうくうきねんこうえん', alias:['航空公園','tokorozawaaviation'], st:[['航空公園',10]] },
  { ja:'角川武蔵野ミュージアム', en:'Kadokawa Culture Museum', kana:'かどかわむさしのみゅーじあむ', alias:['ところざわサクラタウン','kadokawamuseum'], st:[['東所沢',10]] },
  { ja:'狭山湖', en:'Lake Sayama', kana:'さやまこ', alias:['sayamako'], st:[['西武球場前',15]] },
  { ja:'秩父神社', en:'Chichibu Shrine', kana:'ちちぶじんじゃ', alias:['chichibujinja'], st:[['西武秩父',15]] },
  { ja:'羊山公園', en:'Hitsujiyama Park', kana:'ひつじやまこうえん', alias:['hitsujiyama'], st:[['西武秩父',15],['横瀬',15]] },
  { ja:'川越氷川神社', en:'Kawagoe Hikawa Shrine', kana:'かわごえひかわじんじゃ', alias:['kawagoehikawa'], st:[['本川越',20]] },
  { ja:'喜多院', en:'Kita-in Temple, Kawagoe', kana:'きたいん', alias:['川越大師','kitain'], st:[['川越',10],['本川越',10]] },
  { ja:'菓子屋横丁', en:'Kashiya Yokocho, Kawagoe', kana:'かしやよこちょう', alias:['kashiyayokocho'], st:[['本川越',15]] },
  { ja:'嵐山渓谷', en:'Ranzan Valley', kana:'らんざんけいこく', alias:['ranzanvalley'], st:[['武蔵嵐山',15]] },
  { ja:'草加松原', en:'Soka Matsubara', kana:'そうかまつばら', alias:['sokamatsubara'], st:[['草加',10]] },
  { ja:'平林寺', en:'Heirin-ji Temple', kana:'へいりんじ', alias:['heirinji'], st:[['新座',15]] },
  { ja:'巾着田', en:'Kinchakuda', kana:'きんちゃくだ', alias:['kinchakuda'], st:[['高麗',15]] },
  { ja:'越生梅林', en:'Ogose Plum Grove', kana:'おごせばいりん', alias:['ogose'], st:[['越生',10]] },
  { ja:'埼玉県庁', en:'Saitama Prefectural Government', kana:'さいたまけんちょう', alias:['saitamaprefecture'], st:[['浦和',10]] },
  { ja:'防衛医科大学校病院', en:'National Defense Medical College Hospital', kana:'ぼうえいいかだいがっこうびょういん', alias:['防衛医大','ndmc'], st:[['航空公園',10]] },
  // 追加: 茨城・栃木・群馬
  { ja:'宇都宮城址公園', en:'Utsunomiya Castle Ruins Park', kana:'うつのみやじょうしこうえん', alias:['宇都宮城','utsunomiyacastle'], st:[['宇都宮',15]] },
  { ja:'日光東照宮', en:'Nikko Toshogu Shrine', kana:'にっこうとうしょうぐう', alias:['東照宮','nikkotoshogu'], st:[['東武日光',30]] },
  { ja:'神橋', en:'Shinkyo Bridge, Nikko', kana:'しんきょう', alias:['shinkyo'], st:[['東武日光',20]] },
  { ja:'鬼怒川温泉', en:'Kinugawa Onsen', kana:'きぬがわおんせん', alias:['kinugawa'], st:[['鬼怒川温泉',5]] },
  { ja:'東武ワールドスクウェア', en:'Tobu World Square', kana:'とうぶわーるどすくうぇあ', alias:['ワールドスクウェア','tobuworldsquare'], st:[['東武ワールドスクウェア',5]] },
  { ja:'佐野厄除け大師', en:'Sano Yakuyoke Daishi Temple', kana:'さのやくよけだいし', alias:['惣宗寺','sanodaishi'], st:[['佐野',10],['佐野市',10]] },
  { ja:'栃木蔵の街', en:'Tochigi Kura-no-Machi', kana:'とちぎくらのまち', alias:['蔵の街','kuranomachi'], st:[['栃木',10]] },
  { ja:'館林つつじが岡公園', en:'Tatebayashi Tsutsujigaoka Park', kana:'たてばやしつつじがおかこうえん', alias:['つつじが岡公園','tsutsujigaoka'], st:[['館林',15]] },
  { ja:'栃木県庁', en:'Tochigi Prefectural Government', kana:'とちぎけんちょう', alias:['tochigiprefecture'], st:[['宇都宮',15]] },
  // 追加: 東京（区役所・病院・大学・ホール・公園ほか）
  { ja:'世田谷区役所', en:'Setagaya City Hall', kana:'せたがやくやくしょ', alias:['setagayakuyakusho'], st:[['松陰神社前',5],['梅ケ丘',15]] },
  { ja:'大田区役所', en:'Ota City Hall', kana:'おおたくやくしょ', alias:['otakuyakusho'], st:[['蒲田',1],['京急蒲田',7]] },
  { ja:'港区役所', en:'Minato City Hall', kana:'みなとくやくしょ', alias:['minatokuyakusho'], st:[['大門',5],['浜松町',9]] },
  { ja:'豊島区役所', en:'Toshima City Hall', kana:'としまくやくしょ', alias:['toshimakuyakusho'], st:[['東池袋',3],['池袋',9]] },
  { ja:'江東区役所', en:'Koto City Hall', kana:'こうとうくやくしょ', alias:['kotokuyakusho'], st:[['東陽町',5]] },
  { ja:'杉並区役所', en:'Suginami City Hall', kana:'すぎなみくやくしょ', alias:['suginamikuyakusho'], st:[['南阿佐ケ谷',2],['阿佐ケ谷',7]] },
  { ja:'府中市役所', en:'Fuchu City Hall', kana:'ふちゅうしやくしょ', alias:['fuchushiyakusho'], st:[['府中',5]] },
  { ja:'町田市役所', en:'Machida City Hall', kana:'まちだしやくしょ', alias:['machidashiyakusho'], st:[['町田',9]] },
  { ja:'東京医科大学病院', en:'Tokyo Medical University Hospital', kana:'とうきょういかだいがくびょういん', alias:['東京医大病院','tokyoikadaigakubyoin'], st:[['西新宿',5],['都庁前',7]] },
  { ja:'帝京大学医学部附属病院', en:'Teikyo University Hospital', kana:'ていきょうだいがくいがくぶふぞくびょういん', alias:['帝京大学病院','teikyodaigakubyoin'], st:[['板橋',10],['板橋区役所前',10]] },
  { ja:'東京慈恵会医科大学附属病院', en:'Jikei University Hospital', kana:'とうきょうじけいかいいかだいがくふぞくびょういん', alias:['慈恵医大病院','jikeihospital'], st:[['御成門',3],['神谷町',5]] },
  { ja:'東邦大学医療センター大森病院', en:'Toho University Omori Medical Center', kana:'とうほうだいがくいりょうせんたーおおもりびょういん', alias:['東邦大学大森病院','tohoomoribyoin'], st:[['梅屋敷',3],['大森',10]] },
  { ja:'武蔵野赤十字病院', en:'Musashino Red Cross Hospital', kana:'むさしのせきじゅうじびょういん', alias:['武蔵野日赤','musashinosekijujibyoin'], st:[['武蔵境',10]] },
  { ja:'東京都立墨東病院', en:'Tokyo Metropolitan Bokutoh Hospital', kana:'とうきょうとりつぼくとうびょういん', alias:['墨東病院','bokutobyoin'], st:[['錦糸町',10]] },
  { ja:'東京理科大学（神楽坂キャンパス）', en:'Tokyo University of Science, Kagurazaka Campus', kana:'とうきょうりかだいがくかぐらざかきゃんぱす', alias:['東京理科大','tokyorikadaigaku'], st:[['飯田橋',5],['神楽坂',8]] },
  { ja:'國學院大學（渋谷キャンパス）', en:'Kokugakuin University, Shibuya Campus', kana:'こくがくいんだいがくしぶやきゃんぱす', alias:['國學院','国学院大学','kokugakuindaigaku'], st:[['渋谷',13]] },
  { ja:'明治学院大学（白金キャンパス）', en:'Meiji Gakuin University, Shirokane Campus', kana:'めいじがくいんだいがくしろかねきゃんぱす', alias:['明治学院','明学','meijigakuindaigaku'], st:[['白金台',7],['白金高輪',7]] },
  { ja:'日本女子大学（目白キャンパス）', en:'Japan Women\'s University, Mejiro Campus', kana:'にほんじょしだいがくめじろきゃんぱす', alias:['日本女子大','nihonjoshidaigaku'], st:[['雑司が谷',8],['目白',15]] },
  { ja:'玉川大学', en:'Tamagawa University', kana:'たまがわだいがく', alias:['tamagawadaigaku'], st:[['玉川学園前',3]] },
  { ja:'明星大学', en:'Meisei University', kana:'めいせいだいがく', alias:['meiseidaigaku'], st:[['中央大学・明星大学',8],['多摩動物公園',10]] },
  { ja:'日本工学院専門学校', en:'Nihon Kogakuin College', kana:'にほんこうがくいんせんもんがっこう', alias:['日本工学院','nihonkogakuin'], st:[['蒲田',2]] },
  { ja:'すみだトリフォニーホール', en:'Sumida Triphony Hall', kana:'すみだとりふぉにーほーる', alias:['トリフォニーホール','sumidatorifoni'], st:[['錦糸町',5]] },
  { ja:'世田谷パブリックシアター', en:'Setagaya Public Theatre', kana:'せたがやぱぶりっくしあたー', alias:['世田谷パブリック','setagayapublictheatre'], st:[['三軒茶屋',2]] },
  { ja:'本多劇場', en:'Honda Theater', kana:'ほんだげきじょう', alias:['hondagekijo'], st:[['下北沢',3]] },
  { ja:'杉並公会堂', en:'Suginami Public Hall', kana:'すぎなみこうかいどう', alias:['suginamikokaido'], st:[['荻窪',7]] },
  { ja:'パルテノン多摩', en:'Parthenon Tama', kana:'ぱるてのんたま', alias:['parthenontama'], st:[['多摩センター',5]] },
  { ja:'J:COMホール八王子', en:'J:COM Hall Hachioji', kana:'じぇいこむほーるはちおうじ', alias:['ジェイコムホール八王子','jcomhallhachioji'], st:[['八王子',4]] },
  { ja:'東京都美術館', en:'Tokyo Metropolitan Art Museum', kana:'とうきょうとびじゅつかん', alias:['都美','tokyotobijutsukan'], st:[['上野',7]] },
  { ja:'森美術館', en:'Mori Art Museum', kana:'もりびじゅつかん', alias:['moriartmuseum','moribijutsukan'], st:[['六本木',3]] },
  { ja:'アーティゾン美術館', en:'Artizon Museum', kana:'あーてぃぞんびじゅつかん', alias:['artizon','artizonbijutsukan'], st:[['東京',5],['京橋',5]] },
  { ja:'地下鉄博物館', en:'Metro Museum', kana:'ちかてつはくぶつかん', alias:['葛西地下鉄博物館','chikatetsuhakubutsukan'], st:[['葛西',1]] },
  { ja:'ちひろ美術館・東京', en:'Chihiro Art Museum Tokyo', kana:'ちひろびじゅつかんとうきょう', alias:['ちひろ美術館','chihirobijutsukan'], st:[['上井草',7]] },
  { ja:'江戸東京たてもの園', en:'Edo-Tokyo Open Air Architectural Museum', kana:'えどとうきょうたてものえん', alias:['たてもの園','edotokyotatemonoen'], st:[['花小金井',18]] },
  { ja:'サンシャイン水族館', en:'Sunshine Aquarium', kana:'さんしゃいんすいぞくかん', alias:['sunshineaquarium','sunshinesuizokukan'], st:[['東池袋',3],['池袋',8]] },
  { ja:'マクセル アクアパーク品川', en:'Maxell Aqua Park Shinagawa', kana:'まくせるあくあぱーくしながわ', alias:['アクアパーク品川','aquaparkshinagawa'], st:[['品川',2]] },
  { ja:'井の頭自然文化園', en:'Inokashira Park Zoo', kana:'いのがしらしぜんぶんかえん', alias:['井の頭動物園','inokashirashizenbunkaen'], st:[['吉祥寺',10]] },
  { ja:'夢の島熱帯植物館', en:'Yumenoshima Tropical Greenhouse Dome', kana:'ゆめのしまねったいしょくぶつかん', alias:['夢の島植物館','yumenoshimanettaishokubutsukan'], st:[['新木場',13]] },
  { ja:'木場公園', en:'Kiba Park', kana:'きばこうえん', alias:['kibakoen'], st:[['木場',5]] },
  { ja:'水元公園', en:'Mizumoto Park', kana:'みずもとこうえん', alias:['mizumotokoen'], st:[['金町',20]] },
  { ja:'光が丘公園', en:'Hikarigaoka Park', kana:'ひかりがおかこうえん', alias:['hikarigaokakoen'], st:[['光が丘',8]] },
  { ja:'砧公園', en:'Kinuta Park', kana:'きぬたこうえん', alias:['kinutakoen'], st:[['用賀',20]] },
  { ja:'新宿中央公園', en:'Shinjuku Central Park', kana:'しんじゅくちゅうおうこうえん', alias:['shinjukuchuokoen'], st:[['都庁前',5],['西新宿',5]] },
  { ja:'府中の森公園', en:'Fuchu no Mori Park', kana:'ふちゅうのもりこうえん', alias:['fuchunomorikoen'], st:[['東府中',10]] },
  { ja:'東京大神宮', en:'Tokyo Daijingu Shrine', kana:'とうきょうだいじんぐう', alias:['tokyodaijingu'], st:[['飯田橋',5]] },
  { ja:'愛宕神社', en:'Atago Shrine', kana:'あたごじんじゃ', alias:['atagojinja'], st:[['神谷町',5],['虎ノ門ヒルズ',5]] },
  { ja:'小網神社', en:'Koami Shrine', kana:'こあみじんじゃ', alias:['koamijinja'], st:[['人形町',5],['茅場町',10]] },
  { ja:'新宿花園神社', en:'Hanazono Shrine', kana:'しんじゅくはなぞのじんじゃ', alias:['花園神社','hanazonojinja'], st:[['新宿三丁目',1],['新宿',7]] },
  { ja:'布多天神社', en:'Fuda Tenjinja Shrine', kana:'ふだてんじんじゃ', alias:['futatenjinja'], st:[['調布',5]] },
  { ja:'鬼子母神堂（雑司が谷）', en:'Kishimojindo Temple, Zoshigaya', kana:'きしもじんどうぞうしがや', alias:['鬼子母神','雑司が谷鬼子母神','kishimojindo'], st:[['雑司が谷',5],['鬼子母神前',5]] },
  { ja:'伊勢丹新宿店', en:'Isetan Shinjuku Store', kana:'いせたんしんじゅくてん', alias:['伊勢丹','新宿伊勢丹','isetanshinjuku'], st:[['新宿三丁目',1],['新宿',5]] },
  { ja:'砂町銀座商店街', en:'Sunamachi Ginza Shopping Street', kana:'すなまちぎんざしょうてんがい', alias:['砂町銀座','sunamachiginza'], st:[['西大島',15],['南砂町',18]] },
  { ja:'戸越銀座商店街', en:'Togoshi Ginza Shopping Street', kana:'とごしぎんざしょうてんがい', alias:['戸越銀座','togoshiginza'], st:[['戸越銀座',1],['戸越',3]] },
  { ja:'京王閣競輪場', en:'Keio-kaku Velodrome', kana:'けいおうかくけいりんじょう', alias:['京王閣','keiokaku'], st:[['京王多摩川',5]] },
  { ja:'立川競輪場', en:'Tachikawa Velodrome', kana:'たちかわけいりんじょう', alias:['立川競輪','tachikawakeirinjo'], st:[['立川',15],['西国立',10]] },
  { ja:'ボートレース平和島', en:'Boat Race Heiwajima', kana:'ぼーとれーすへいわじま', alias:['平和島競艇場','boatraceheiwajima'], st:[['平和島',10],['大森海岸',15]] },
  // 追加: 神奈川（市役所・病院・大学・ホール・公園ほか）
  { ja:'神奈川県立歴史博物館', en:'Kanagawa Prefectural Museum of Cultural History', kana:'かながわけんりつれきしはくぶつかん', alias:['県立歴史博物館','kanagawahistorymuseum'], st:[['馬車道',1],['関内',5]] },
  { ja:'横浜開港資料館', en:'Yokohama Archives of History', kana:'よこはまかいこうしりょうかん', alias:['開港資料館','yokohamaarchives'], st:[['日本大通り',2],['関内',10]] },
  { ja:'横浜マリンタワー', en:'Yokohama Marine Tower', kana:'よこはままりんたわー', alias:['マリンタワー','marinetower'], st:[['元町・中華街',1],['石川町',13]] },
  { ja:'野毛山動物園', en:'Nogeyama Zoo', kana:'のげやまどうぶつえん', alias:['nogeyamazoo'], st:[['日ノ出町',10],['桜木町',15]] },
  { ja:'三溪園', en:'Sankeien Garden', kana:'さんけいえん', alias:['sankeien'], st:[['根岸',25],['山手',30]] },
  { ja:'元町商店街', en:'Motomachi Shopping Street, Yokohama', kana:'もとまちしょうてんがい', alias:['横浜元町','motomachishopping'], st:[['元町・中華街',1],['石川町',5]] },
  { ja:'伊勢佐木町商店街', en:'Isezakicho Shopping Street', kana:'いせざきちょうしょうてんがい', alias:['伊勢佐木町','isezaki'], st:[['伊勢佐木長者町',2],['関内',5]] },
  { ja:'横浜市歴史博物館', en:'Yokohama History Museum', kana:'よこはましれきしはくぶつかん', alias:['yokohamahistorymuseum'], st:[['センター北',5]] },
  { ja:'神奈川大学横浜キャンパス', en:'Kanagawa University Yokohama Campus', kana:'かながわだいがくよこはまきゃんぱす', alias:['神奈川大学','kanagawauniversity'], st:[['東白楽',12],['白楽',13]] },
  { ja:'横浜市立大学金沢八景キャンパス', en:'Yokohama City University Kanazawa-Hakkei Campus', kana:'よこはましりつだいがくかなざわはっけいきゃんぱす', alias:['横浜市大','yokohamacityuniversity'], st:[['金沢八景',5]] },
  { ja:'横浜市立みなと赤十字病院', en:'Yokohama City Minato Red Cross Hospital', kana:'よこはましりつみなとせきじゅうじびょういん', alias:['みなと赤十字病院','minatoredcross'], st:[['元町・中華街',5]] },
  { ja:'横浜市立金沢動物園', en:'Kanazawa Zoo, Yokohama', kana:'よこはましりつかなざわどうぶつえん', alias:['金沢動物園','kanazawazoo'], st:[['金沢文庫',30]] },
  { ja:'ニッパツ三ツ沢球技場', en:'Nippatsu Mitsuzawa Stadium', kana:'にっぱつみつざわきゅうぎじょう', alias:['三ツ沢球技場','mitsuzawastadium'], st:[['三ツ沢上町',15]] },
  { ja:'神奈川芸術劇場（KAAT）', en:'KAAT Kanagawa Arts Theatre', kana:'かながわげいじゅつげきじょう', alias:['KAAT','kaat'], st:[['日本大通り',5],['元町・中華街',8]] },
  { ja:'川崎競輪場', en:'Kawasaki Velodrome', kana:'かわさきけいりんじょう', alias:['kawasakikeirin'], st:[['京急川崎',12],['川崎',15]] },
  { ja:'岡本太郎美術館', en:'Taro Okamoto Museum of Art, Kawasaki', kana:'おかもとたろうびじゅつかん', alias:['taroookamotomuseum'], st:[['向ケ丘遊園',17],['登戸',25]] },
  { ja:'等々力緑地', en:'Todoroki Ryokuchi Park', kana:'とどろきりょくち', alias:['todorokiryokuchi'], st:[['武蔵中原',15],['武蔵小杉',20]] },
  { ja:'グランツリー武蔵小杉', en:'Grand Tree Musashi-Kosugi', kana:'ぐらんつりーむさしこすぎ', alias:['グランツリー','grandtreekosugi'], st:[['武蔵小杉',4]] },
  { ja:'専修大学生田キャンパス', en:'Senshu University Ikuta Campus', kana:'せんしゅうだいがくいくたきゃんぱす', alias:['senshuikuta'], st:[['向ケ丘遊園',10],['生田',17]] },
  { ja:'明治大学生田キャンパス', en:'Meiji University Ikuta Campus', kana:'めいじだいがくいくたきゃんぱす', alias:['meijiikuta'], st:[['生田',10]] },
  { ja:'川崎市立川崎病院', en:'Kawasaki Municipal Hospital', kana:'かわさきしりつかわさきびょういん', alias:['川崎病院','kawasakihospital'], st:[['京急川崎',12],['川崎',15]] },
  { ja:'川崎市麻生区役所', en:'Asao Ward Office, Kawasaki', kana:'かわさきしあさおくやくしょ', alias:['麻生区役所','asaowardoffice'], st:[['新百合ケ丘',3]] },
  { ja:'相模原市役所', en:'Sagamihara City Hall', kana:'さがみはらしやくしょ', alias:['sagamiharacityhall'], st:[['相模原',15]] },
  { ja:'相模女子大学', en:'Sagami Women\'s University', kana:'さがみじょしだいがく', alias:['sagamiwomensuniversity'], st:[['相模大野',10]] },
  { ja:'青山学院大学相模原キャンパス', en:'Aoyama Gakuin University Sagamihara Campus', kana:'あおやまがくいんだいがくさがみはらきゃんぱす', alias:['青学相模原','aoyamasagamihara'], st:[['淵野辺',10]] },
  { ja:'相模原市立博物館', en:'Sagamihara City Museum', kana:'さがみはらしりつはくぶつかん', alias:['sagamiharamuseum'], st:[['淵野辺',15]] },
  { ja:'相模原ギオンスタジアム', en:'Sagamihara Gion Stadium', kana:'さがみはらぎおんすたじあむ', alias:['ギオンスタジアム','gionstadium'], st:[['原当麻',20]] },
  { ja:'よこすか芸術劇場', en:'Yokosuka Arts Theatre', kana:'よこすかげいじゅつげきじょう', alias:['yokosukaartstheatre'], st:[['汐入',1],['横須賀中央',8]] },
  { ja:'記念艦三笠', en:'Memorial Ship Mikasa', kana:'きねんかんみかさ', alias:['戦艦三笠','mikasa'], st:[['横須賀中央',15],['汐入',15]] },
  { ja:'猿島', en:'Sarushima Island', kana:'さるしま', alias:['sarushima'], st:[['横須賀中央',15]] },
  { ja:'横須賀美術館', en:'Yokosuka Museum of Art', kana:'よこすかびじゅつかん', alias:['yokosukamuseumofart'], st:[['馬堀海岸',35]] },
  { ja:'横須賀共済病院', en:'Yokosuka Kyosai Hospital', kana:'よこすかきょうさいびょういん', alias:['yokosukakyosai'], st:[['横須賀中央',10],['汐入',10]] },
  { ja:'鎌倉市役所', en:'Kamakura City Hall', kana:'かまくらしやくしょ', alias:['kamakuracityhall'], st:[['鎌倉',5]] },
  { ja:'鎌倉文学館', en:'Kamakura Museum of Literature', kana:'かまくらぶんがくかん', alias:['kamakuraliterature'], st:[['由比ケ浜',7],['和田塚',10]] },
  { ja:'銭洗弁財天宇賀福神社', en:'Zeniarai Benzaiten Ugafuku Shrine', kana:'ぜにあらいべんざいてんうがふくじんじゃ', alias:['銭洗弁天','zeniarai'], st:[['鎌倉',25]] },
  { ja:'大船観音寺', en:'Ofuna Kannon Temple', kana:'おおふなかんのんじ', alias:['大船観音','ofunakannon'], st:[['大船',5]] },
  { ja:'鎌倉芸術館', en:'Kamakura Performing Arts Center', kana:'かまくらげいじゅつかん', alias:['kamakurageijutsukan'], st:[['大船',10]] },
  { ja:'藤沢市役所', en:'Fujisawa City Hall', kana:'ふじさわしやくしょ', alias:['fujisawacityhall'], st:[['藤沢',5]] },
  { ja:'テラスモール湘南', en:'Terrace Mall Shonan', kana:'てらすもーるしょうなん', alias:['terracemallshonan'], st:[['辻堂',1]] },
  { ja:'江島神社', en:'Enoshima Shrine', kana:'えのしまじんじゃ', alias:['enoshimajinja'], st:[['片瀬江ノ島',15],['江ノ島',20]] },
  { ja:'茅ヶ崎市役所', en:'Chigasaki City Hall', kana:'ちがさきしやくしょ', alias:['chigasakicityhall'], st:[['茅ケ崎',5]] },
  { ja:'レモンガススタジアム平塚', en:'Lemon Gas Stadium Hiratsuka', kana:'れもんがすすたじあむひらつか', alias:['平塚競技場','hiratsukastadium'], st:[['平塚',20]] },
  { ja:'吾妻山公園', en:'Azumayama Park', kana:'あづまやまこうえん', alias:['azumayamapark'], st:[['二宮',5]] },
  { ja:'海老名市役所', en:'Ebina City Hall', kana:'えびなしやくしょ', alias:['ebinacityhall'], st:[['海老名',10]] },
  { ja:'ららぽーと海老名', en:'LaLaport Ebina', kana:'ららぽーとえびな', alias:['lalaportebina'], st:[['海老名',3]] },
  { ja:'厚木市役所', en:'Atsugi City Hall', kana:'あつぎしやくしょ', alias:['atsugicityhall'], st:[['本厚木',10]] },
  { ja:'鶴巻温泉', en:'Tsurumaki Onsen', kana:'つるまきおんせん', alias:['tsurumakionsen'], st:[['鶴巻温泉',3]] },
  { ja:'東海大学湘南キャンパス', en:'Tokai University Shonan Campus', kana:'とうかいだいがくしょうなんきゃんぱす', alias:['東海大学','tokaishonan'], st:[['東海大学前',15]] },
  { ja:'小田原三の丸ホール', en:'Odawara Sannomaru Hall', kana:'おだわらさんのまるほーる', alias:['三の丸ホール','sannomaruhall'], st:[['小田原',13]] },
  { ja:'報徳二宮神社', en:'Hotoku Ninomiya Shrine', kana:'ほうとくにのみやじんじゃ', alias:['二宮神社','hotokuninomiya'], st:[['小田原',10]] },
  // 追加: 千葉・埼玉（市役所・病院・大学・ホール・公園ほか）
  { ja:'船橋市役所', en:'Funabashi City Hall', kana:'ふなばししやくしょ', alias:['funabashicityhall'], st:[['京成船橋',5],['船橋',7]] },
  { ja:'市川市役所', en:'Ichikawa City Hall', kana:'いちかわしやくしょ', alias:['ichikawacityhall'], st:[['本八幡',5]] },
  { ja:'松戸市役所', en:'Matsudo City Hall', kana:'まつどしやくしょ', alias:['matsudocityhall'], st:[['松戸',7]] },
  { ja:'千葉県立美術館', en:'Chiba Prefectural Museum of Art', kana:'ちばけんりつびじゅつかん', alias:['chibaprefecturalmuseumofart'], st:[['千葉みなと',10]] },
  { ja:'千葉市美術館', en:'Chiba City Museum of Art', kana:'ちばしびじゅつかん', alias:['chibacitymuseumofart'], st:[['葭川公園',3],['千葉中央',7]] },
  { ja:'千葉県立中央博物館', en:'Natural History Museum and Institute, Chiba', kana:'ちばけんりつちゅうおうはくぶつかん', alias:['chibacentralmuseum'], st:[['千葉寺',7],['本千葉',15]] },
  { ja:'千葉工業大学（津田沼キャンパス）', en:'Chiba Institute of Technology, Tsudanuma Campus', kana:'ちばこうぎょうだいがくつだぬまきゃんぱす', alias:['千葉工大','chibainstituteoftechnology'], st:[['津田沼',1]] },
  { ja:'東邦大学（習志野キャンパス）', en:'Toho University, Narashino Campus', kana:'とうほうだいがくならしのきゃんぱす', alias:['tohouniversitynarashino'], st:[['京成大久保',10]] },
  { ja:'東京理科大学（野田キャンパス）', en:'Tokyo University of Science, Noda Campus', kana:'とうきょうりかだいがくのだきゃんぱす', alias:['理科大野田','tokyouniversityofsciencenoda'], st:[['運河',5]] },
  { ja:'麗澤大学', en:'Reitaku University', kana:'れいたくだいがく', alias:['reitakuuniversity'], st:[['南柏',13]] },
  { ja:'千葉商科大学', en:'Chiba University of Commerce', kana:'ちばしょうかだいがく', alias:['千葉商大','chibauniversityofcommerce'], st:[['国府台',10]] },
  { ja:'東邦大学医療センター佐倉病院', en:'Toho University Sakura Medical Center', kana:'とうほうだいがくいりょうせんたーさくらびょういん', alias:['tohosakuramedicalcenter'], st:[['京成佐倉',10]] },
  { ja:'亀田総合病院', en:'Kameda Medical Center', kana:'かめだそうごうびょういん', alias:['kamedamedicalcenter'], st:[['安房鴨川',15]] },
  { ja:'習志野文化ホール', en:'Narashino Cultural Hall', kana:'ならしのぶんかほーる', alias:['narashinoculturalhall'], st:[['津田沼',4]] },
  { ja:'市川市文化会館', en:'Ichikawa City Cultural Hall', kana:'いちかわしぶんかかいかん', alias:['ichikawaculturalhall'], st:[['本八幡',10]] },
  { ja:'千葉県文化会館', en:'Chiba Prefectural Cultural Hall', kana:'ちばけんぶんかかいかん', alias:['chibaculturalhall'], st:[['県庁前',6],['本千葉',10]] },
  { ja:'中山競馬場', en:'Nakayama Racecourse', kana:'なかやまけいばじょう', alias:['nakayamaracecourse'], st:[['東中山',5],['船橋法典',10]] },
  { ja:'松戸競輪場', en:'Matsudo Velodrome', kana:'まつどけいりんじょう', alias:['matsudovelodrome'], st:[['松戸',15]] },
  { ja:'千葉ポートアリーナ', en:'Chiba Port Arena', kana:'ちばぽーとありーな', alias:['chibaportarena'], st:[['市役所前',1],['千葉みなと',8]] },
  { ja:'イオンモール幕張新都心', en:'AEON Mall Makuhari New City', kana:'いおんもーるまくはりしんとしん', alias:['aeonmallmakuhari'], st:[['幕張豊砂',1]] },
  { ja:'テラスモール松戸', en:'Terrace Mall Matsudo', kana:'てらすもーるまつど', alias:['terracemallmatsudo'], st:[['新松戸',5]] },
  { ja:'鴨川シーワールド', en:'Kamogawa Sea World', kana:'かもがわしーわーるど', alias:['kamogawaseaworld'], st:[['安房鴨川',23]] },
  { ja:'市川市動植物園', en:'Ichikawa City Zoo and Botanical Garden', kana:'いちかわしどうしょくぶつえん', alias:['ichikawazoo'], st:[['大町',20]] },
  { ja:'谷津バラ園', en:'Yatsu Rose Garden', kana:'やつばらえん', alias:['yatsurosegarden'], st:[['谷津',5]] },
  { ja:'幕張海浜公園', en:'Makuhari Seaside Park', kana:'まくはりかいひんこうえん', alias:['makuhariseasidepark'], st:[['海浜幕張',10],['幕張豊砂',7]] },
  { ja:'ウオッセ21（銚子漁港）', en:'Wosse 21, Choshi Fishing Port', kana:'うおっせにじゅういち', alias:['ウオッセ21','wosse21'], st:[['銚子',15]] },
  { ja:'香取神宮', en:'Katori Jingu Shrine', kana:'かとりじんぐう', alias:['katorijingu'], st:[['香取',15]] },
  { ja:'検見川神社', en:'Kemigawa Shrine', kana:'けみがわじんじゃ', alias:['kemigawashrine'], st:[['検見川',2],['新検見川',7]] },
  { ja:'川口市役所', en:'Kawaguchi City Hall', kana:'かわぐちしやくしょ', alias:['kawaguchicityhall'], st:[['川口',5]] },
  { ja:'川越市役所', en:'Kawagoe City Hall', kana:'かわごえしやくしょ', alias:['kawagoecityhall'], st:[['本川越',15],['川越',20]] },
  { ja:'所沢市役所', en:'Tokorozawa City Hall', kana:'ところざわしやくしょ', alias:['tokorozawacityhall'], st:[['航空公園',5],['所沢',15]] },
  { ja:'越谷市役所', en:'Koshigaya City Hall', kana:'こしがやしやくしょ', alias:['koshigayacityhall'], st:[['越谷',7]] },
  { ja:'さいたま赤十字病院', en:'Saitama Red Cross Hospital', kana:'さいたまあかじゅうじびょういん', alias:['saitamaredcrosshospital'], st:[['さいたま新都心',5]] },
  { ja:'獨協医科大学埼玉医療センター', en:'Dokkyo Medical University Saitama Medical Center', kana:'どっきょういかだいがくさいたまいりょうせんたー', alias:['dokkyosaitamamedicalcenter'], st:[['越谷',10]] },
  { ja:'埼玉大学', en:'Saitama University', kana:'さいたまだいがく', alias:['saitamauniversity'], st:[['南与野',15]] },
  { ja:'獨協大学', en:'Dokkyo University', kana:'どっきょうだいがく', alias:['dokkyouniversity'], st:[['獨協大学前<草加松原>',1]] },
  { ja:'芝浦工業大学（大宮キャンパス）', en:'Shibaura Institute of Technology, Omiya Campus', kana:'しばうらこうぎょうだいがくおおみやきゃんぱす', alias:['芝浦工大大宮','shibauraomiya'], st:[['東大宮',6]] },
  { ja:'大宮ソニックシティ', en:'Omiya Sonic City', kana:'おおみやそにっくしてぃ', alias:['ソニックシティ','omiyasoniccity'], st:[['大宮',3]] },
  { ja:'彩の国さいたま芸術劇場', en:'Saitama Arts Theater', kana:'さいのくにさいたまげいじゅつげきじょう', alias:['saitamaartstheater'], st:[['与野本町',7]] },
  { ja:'川口総合文化センター・リリア', en:'Kawaguchi Lilia Hall', kana:'かわぐちそうごうぶんかせんたーりりあ', alias:['リリア','kawaguchililia'], st:[['川口',1]] },
  { ja:'埼玉県立近代美術館', en:'The Museum of Modern Art, Saitama', kana:'さいたまけんりつきんだいびじゅつかん', alias:['saitamamuseumofmodernart'], st:[['北浦和',3]] },
  { ja:'埼玉県立歴史と民俗の博物館', en:'Saitama Prefectural Museum of History and Folklore', kana:'さいたまけんりつれきしとみんぞくのはくぶつかん', alias:['saitamahistorymuseum'], st:[['大宮公園',5],['大宮',20]] },
  { ja:'川越城本丸御殿', en:'Kawagoe Castle Honmaru Palace', kana:'かわごえじょうほんまるごてん', alias:['kawagoecastle'], st:[['本川越',20]] },
  { ja:'忍城', en:'Oshi Castle', kana:'おしじょう', alias:['oshicastle'], st:[['行田',30]] },
  { ja:'飯能河原', en:'Hanno Riverside', kana:'はんのうがわら', alias:['hannoriverside'], st:[['飯能',15]] },
  { ja:'高麗神社', en:'Koma Shrine', kana:'こまじんじゃ', alias:['komashrine'], st:[['高麗',20]] },
  { ja:'調神社', en:'Tsuki Shrine', kana:'つきじんじゃ', alias:['tsukishrine'], st:[['浦和',10]] },
  { ja:'鷲宮神社', en:'Washinomiya Shrine', kana:'わしのみやじんじゃ', alias:['washinomiyashrine'], st:[['東鷲宮',25]] },
  { ja:'大宮競輪場', en:'Omiya Velodrome', kana:'おおみやけいりんじょう', alias:['omiyavelodrome'], st:[['大宮',15]] },
  { ja:'西武園ゆうえんち', en:'Seibuen Amusement Park', kana:'せいぶえんゆうえんち', alias:['seibuen'], st:[['西武園ゆうえんち',1]] },
  { ja:'ららぽーと新三郷', en:'LaLaport Shin-Misato', kana:'ららぽーとしんみさと', alias:['lalaportshinmisato'], st:[['新三郷',1]] },
  { ja:'川越一番街商店街（蔵造りの町並み）', en:'Kawagoe Ichibangai Shopping Street', kana:'かわごえいちばんがいしょうてんがい', alias:['蔵造りの町並み','kawagoeichibangai'], st:[['本川越',15],['川越',20]] },
  { ja:'別所沼公園', en:'Besshonuma Park', kana:'べっしょぬまこうえん', alias:['besshonumapark'], st:[['中浦和',5],['浦和',15]] },
  { ja:'サイデン化学アリーナ（さいたま市記念総合体育館）', en:'Saiden Chemical Arena', kana:'さいでんかがくありーな', alias:['saidenarena'], st:[['浦和',20]] },
  { ja:'秩父温泉 祭の湯', en:'Chichibu Onsen Matsuri-no-Yu', kana:'ちちぶおんせんまつりのゆ', alias:['祭の湯','matsurinoyu'], st:[['西武秩父',1]] },
  // 追加: 茨城・栃木・群馬ほか（市役所・病院・大学・ホール・温泉ほか）
  { ja:'つくばエキスポセンター', en:'Tsukuba Expo Center', kana:'つくばえきすぽせんたー', alias:['エキスポセンター','tsukubaexpocenter'], st:[['つくば',5]] },
  { ja:'トナリエつくばスクエア', en:'Tonarie Tsukuba Square', kana:'となりえつくばすくえあ', alias:['トナリエつくば','tonarietsukuba'], st:[['つくば',1]] },
  { ja:'イーアスつくば', en:'iias Tsukuba', kana:'いーあすつくば', alias:['イーアス','iiastsukuba'], st:[['研究学園',12]] },
  { ja:'つくば市役所', en:'Tsukuba City Hall', kana:'つくばしやくしょ', alias:['tsukubacityhall'], st:[['研究学園',10]] },
  { ja:'つくば市中央公園', en:'Tsukuba Central Park', kana:'つくばしちゅうおうこうえん', alias:['つくば中央公園','tsukubacentralpark'], st:[['つくば',3]] },
  { ja:'守谷市役所', en:'Moriya City Hall', kana:'もりやしやくしょ', alias:['moriyacityhall'], st:[['守谷',20]] },
  { ja:'取手競輪場', en:'Toride Velodrome', kana:'とりでけいりんじょう', alias:['楽天Kドリームスバンク取手','toridekeirin'], st:[['取手',10]] },
  { ja:'古河歴史博物館', en:'Koga History Museum', kana:'こがれきしはくぶつかん', alias:['kogahistorymuseum'], st:[['古河',15],['新古河',25]] },
  { ja:'鹿島サッカースタジアム', en:'Kashima Soccer Stadium', kana:'かしまさっかーすたじあむ', alias:['カシマスタジアム','kashimastadium'], st:[['鹿島サッカースタジアム',2]] },
  { ja:'宇都宮市役所', en:'Utsunomiya City Hall', kana:'うつのみやしやくしょ', alias:['utsunomiyacityhall'], st:[['東武宇都宮',10],['宇都宮',25]] },
  { ja:'宇都宮二荒山神社', en:'Utsunomiya Futarayama Shrine', kana:'うつのみやふたあらやまじんじゃ', alias:['futarayamajinjautsunomiya'], st:[['東武宇都宮',15],['宇都宮',20]] },
  { ja:'ライトキューブ宇都宮', en:'Light Cube Utsunomiya', kana:'らいときゅーぶうつのみや', alias:['lightcubeutsunomiya'], st:[['宇都宮',3]] },
  { ja:'オリオン通り', en:'Orion-dori Street, Utsunomiya', kana:'おりおんどおり', alias:['オリオンスクエア','oriondori'], st:[['東武宇都宮',5],['宇都宮',20]] },
  { ja:'栃木県立美術館', en:'Tochigi Prefectural Museum of Fine Arts', kana:'とちぎけんりつびじゅつかん', alias:['tochigiprefecturalmuseumofart'], st:[['東武宇都宮',25]] },
  { ja:'宇都宮大学（峰キャンパス）', en:'Utsunomiya University, Mine Campus', kana:'うつのみやだいがく', alias:['宇都宮大','utsunomiyauniversity'], st:[['宇都宮',30]] },
  { ja:'カンセキスタジアムとちぎ', en:'Kanseki Stadium Tochigi', kana:'かんせきすたじあむとちぎ', alias:['カンセキスタジアム','kansekistadium'], st:[['西川田',15],['雀宮',30]] },
  { ja:'自治医科大学附属病院', en:'Jichi Medical University Hospital', kana:'じちいかだいがくふぞくびょういん', alias:['自治医大病院','jichihospital'], st:[['自治医大',15]] },
  { ja:'獨協医科大学病院', en:'Dokkyo Medical University Hospital', kana:'どっきょういかだいがくびょういん', alias:['獨協医大病院','dokkyomedicalhospital'], st:[['おもちゃのまち',10]] },
  { ja:'壬生町おもちゃ博物館', en:'Mibu Toy Museum', kana:'みぶまちおもちゃはくぶつかん', alias:['おもちゃ博物館','mibutoymuseum'], st:[['おもちゃのまち',30],['国谷',30]] },
  { ja:'日光山輪王寺', en:'Rinno-ji Temple, Nikko', kana:'にっこうさんりんのうじ', alias:['輪王寺','rinnoji'], st:[['東武日光',25]] },
  { ja:'日光二荒山神社', en:'Nikko Futarasan Shrine', kana:'にっこうふたらさんじんじゃ', alias:['二荒山神社','futarasanjinja'], st:[['東武日光',35]] },
  { ja:'鬼怒楯岩大吊橋', en:'Kinu Tateiwa Suspension Bridge', kana:'きぬたていわおおつりばし', alias:['楯岩大吊橋','kinutateiwa'], st:[['鬼怒川温泉',15]] },
  { ja:'鬼怒川公園', en:'Kinugawa Park', kana:'きぬがわこうえん', alias:['kinugawapark'], st:[['鬼怒川公園',5]] },
  { ja:'小山市役所', en:'Oyama City Hall', kana:'おやましやくしょ', alias:['oyamacityhall'], st:[['小山',10]] },
  { ja:'白鷗大学', en:'Hakuoh University', kana:'はくおうだいがく', alias:['白鴎大学','hakuohuniversity'], st:[['小山',1]] },
  { ja:'栃木市役所', en:'Tochigi City Hall', kana:'とちぎしやくしょ', alias:['tochigicityhall'], st:[['栃木',20],['新栃木',20]] },
  { ja:'岩下の新生姜ミュージアム', en:'New Ginger Museum', kana:'いわしたのしんしょうがみゅーじあむ', alias:['新生姜ミュージアム','newgingermuseum'], st:[['栃木',12]] },
  { ja:'佐野市役所', en:'Sano City Hall', kana:'さのしやくしょ', alias:['sanocityhall'], st:[['佐野',5],['佐野市',12]] },
  { ja:'那須塩原市図書館みるる', en:'Nasushiobara City Library Miruru', kana:'なすしおばらしとしょかんみるる', alias:['みるる','miruru'], st:[['黒磯',1]] },
  { ja:'高崎市役所', en:'Takasaki City Hall', kana:'たかさきしやくしょ', alias:['takasakicityhall'], st:[['高崎',10]] },
  { ja:'高崎芸術劇場', en:'Takasaki City Theatre', kana:'たかさきげいじゅつげきじょう', alias:['takasakicitytheatre'], st:[['高崎',5]] },
  { ja:'群馬音楽センター', en:'Gunma Music Center', kana:'ぐんまおんがくせんたー', alias:['gunmamusiccenter'], st:[['高崎',10]] },
  { ja:'高崎アリーナ', en:'Takasaki Arena', kana:'たかさきありーな', alias:['takasakiarena'], st:[['高崎',8]] },
  { ja:'太田市役所', en:'Ota City Hall, Gunma', kana:'おおたしやくしょ', alias:['otacityhall'], st:[['太田',10]] },
  { ja:'太田市美術館・図書館', en:'Ota Art Museum and Library', kana:'おおたしびじゅつかんとしょかん', alias:['otaartmuseum'], st:[['太田',1]] },
  { ja:'桐生市役所', en:'Kiryu City Hall', kana:'きりゅうしやくしょ', alias:['kiryucityhall'], st:[['新桐生',25]] },
  { ja:'藪塚温泉', en:'Yabuzuka Onsen', kana:'やぶづかおんせん', alias:['yabuzukaonsen'], st:[['藪塚',15]] },
  { ja:'向井千秋記念子ども科学館', en:'Mukai Chiaki Children\'s Science Museum', kana:'むかいちあききねんこどもかがくかん', alias:['館林子ども科学館','mukaichiaki'], st:[['館林',20]] },
  { ja:'熊谷市役所', en:'Kumagaya City Hall', kana:'くまがやしやくしょ', alias:['kumagayacityhall'], st:[['熊谷',15]] },
  { ja:'本庄市役所', en:'Honjo City Hall', kana:'ほんじょうしやくしょ', alias:['honjocityhall'], st:[['本庄',15]] },
  { ja:'ペリエ千葉', en:'Perie Chiba', kana:'ぺりえちば', alias:['千葉駅ビル','periechiba'], st:[['千葉',1]] },
  { ja:'そごう千葉店', en:'Sogo Chiba', kana:'そごうちばてん', alias:['千葉そごう','sogochiba'], st:[['千葉',3]] },
  { ja:'シャポー市川', en:'Shapo Ichikawa', kana:'しゃぽーいちかわ', alias:['shapoichikawa'], st:[['市川',1]] },
  { ja:'東武百貨店船橋店', en:'Tobu Department Store Funabashi', kana:'とうぶひゃっかてんふなばしてん', alias:['船橋東武','tobufunabashi'], st:[['船橋',2]] },
  { ja:'アトレ松戸', en:'Atre Matsudo', kana:'あとれまつど', alias:['atrematsudo'], st:[['松戸',1]] },
  { ja:'キテミテマツド', en:'Kitemite Matsudo', kana:'きてみてまつど', alias:['kitemitematsudo'], st:[['松戸',3]] },
  { ja:'柏タカシマヤ', en:'Kashiwa Takashimaya', kana:'かしわたかしまや', alias:['柏高島屋','kashiwatakashimaya'], st:[['柏',2]] },
  { ja:'流山おおたかの森S・C', en:'Nagareyama Otakanomori S.C.', kana:'ながれやまおおたかのもりえすしー', alias:['おおたかの森SC','nagareyamaotakanomori'], st:[['流山おおたかの森',1]] },
  { ja:'イオンモール船橋', en:'Aeon Mall Funabashi', kana:'いおんもーるふなばし', alias:['aeonmallfunabashi'], st:[['新船橋',3]] },
  { ja:'イオンモール八千代緑が丘', en:'Aeon Mall Yachiyo Midorigaoka', kana:'いおんもーるやちよみどりがおか', alias:['aeonmallyachiyomidorigaoka'], st:[['八千代緑が丘',2]] },
  { ja:'イオンモール千葉ニュータウン', en:'Aeon Mall Chiba New Town', kana:'いおんもーるちばにゅーたうん', alias:['aeonmallchibanewtown'], st:[['千葉ニュータウン中央',2]] },
  { ja:'ビビット南船橋', en:'Vivit Minami-Funabashi', kana:'びびっとみなみふなばし', alias:['vivitminamifunabashi'], st:[['南船橋',2]] },
  { ja:'IKEA Tokyo-Bay', en:'IKEA Tokyo-Bay', kana:'いけあとうきょうべい', alias:['イケア船橋','ikeatokyobay'], st:[['南船橋',5]] },
  { ja:'ニッケコルトンプラザ', en:'Nikke Colton Plaza', kana:'にっけこるとんぷらざ', alias:['コルトンプラザ','nikkecoltonplaza'], st:[['本八幡',10]] },
  { ja:'アリオ蘇我', en:'Ario Soga', kana:'ありおそが', alias:['ariosoga'], st:[['蘇我',8]] },
  { ja:'イクスピアリ', en:'Ikspiari', kana:'いくすぴあり', alias:['ikspiari'], st:[['舞浜',3]] },
  { ja:'シャポー本八幡', en:'Shapo Motoyawata', kana:'しゃぽーもとやわた', alias:['shapomotoyawata'], st:[['本八幡',1]] },
  { ja:'菊田神社', en:'Kikuta Shrine', kana:'きくたじんじゃ', alias:['kikutajinja'], st:[['京成津田沼',5]] },
  { ja:'稲毛浅間神社', en:'Inage Sengen Shrine', kana:'いなげせんげんじんじゃ', alias:['inagesengenjinja'], st:[['京成稲毛',8]] },
  { ja:'千葉寺', en:'Senyoji Temple', kana:'せんようじ', alias:['senyoji'], st:[['千葉寺',5]] },
  { ja:'玉前神社', en:'Tamasaki Shrine', kana:'たまさきじんじゃ', alias:['tamasakijinja'], st:[['上総一ノ宮',5]] },
  { ja:'宗吾霊堂', en:'Sogo Reido', kana:'そうごれいどう', alias:['東勝寺','sogoreido'], st:[['宗吾参道',5]] },
  { ja:'東漸寺', en:'Tozenji Temple', kana:'とうぜんじ', alias:['tozenji'], st:[['北小金',5]] },
  { ja:'松戸神社', en:'Matsudo Shrine', kana:'まつどじんじゃ', alias:['matsudojinja'], st:[['松戸',8]] },
  { ja:'真間山弘法寺', en:'Mamasan Guhōji Temple', kana:'ままさんぐほうじ', alias:['mamasanguhoji','guhoji'], st:[['市川真間',5]] },
  { ja:'櫻木神社', en:'Sakuragi Shrine', kana:'さくらぎじんじゃ', alias:['sakuragijinja'], st:[['野田市',15]] },
  { ja:'鎌ケ谷大仏', en:'Kamagaya Daibutsu', kana:'かまがやだいぶつ', alias:['kamagayadaibutsu'], st:[['鎌ヶ谷大仏',1]] },
  { ja:'飯香岡八幡宮', en:'Iigaoka Hachimangu', kana:'いいがおかはちまんぐう', alias:['iigaokahachimangu'], st:[['八幡宿',8]] },
  { ja:'八剱八幡神社', en:'Yatsurugi Hachiman Shrine', kana:'やつるぎはちまんじんじゃ', alias:['yatsurugihachiman'], st:[['木更津',10]] },
  { ja:'飯沼観音圓福寺', en:'Iinuma Kannon Enpukuji', kana:'いいぬまかんのんえんぷくじ', alias:['飯沼観音','iinumakannon'], st:[['銚子',10]] },
  { ja:'遠見岬神社', en:'Tomisaki Shrine', kana:'とみさきじんじゃ', alias:['tomisakijinja'], st:[['勝浦',10]] },
  { ja:'那古寺', en:'Nagoji Temple', kana:'なごじ', alias:['nagoji'], st:[['那古船形',12]] },
  { ja:'京成ローザ10', en:'Keisei Rosa 10', kana:'けいせいろーざてん', alias:['京成ローザ','keiseirosa10'], st:[['千葉中央',2]] },
  { ja:'ユナイテッド・シネマ幕張', en:'United Cinemas Makuhari', kana:'ゆないてっどしねままくはり', alias:['unitedcinemasmakuhari'], st:[['海浜幕張',3]] },
  { ja:'TOHOシネマズ流山おおたかの森', en:'Toho Cinemas Nagareyama Otakanomori', kana:'とうほうしねまずながれやまおおたかのもり', alias:['tohocinemasotakanomori'], st:[['流山おおたかの森',2]] },
  { ja:'シネマサンシャインユーカリが丘', en:'Cinema Sunshine Yukarigaoka', kana:'しねまさんしゃいんゆーかりがおか', alias:['cinemasunshineyukarigaoka'], st:[['ユーカリが丘',4]] },
  { ja:'キネマ旬報シアター', en:'Kinema Junpo Theater', kana:'きねまじゅんぽうしあたー', alias:['kinemajunpotheater'], st:[['柏',3]] },
  { ja:'千葉市中央図書館', en:'Chiba City Central Library', kana:'ちばしちゅうおうとしょかん', alias:['chibacitycentrallibrary'], st:[['千葉公園',7]] },
  { ja:'船橋市中央図書館', en:'Funabashi City Central Library', kana:'ふなばししちゅうおうとしょかん', alias:['funabashicentrallibrary'], st:[['船橋',7]] },
  { ja:'柏市立図書館', en:'Kashiwa City Library', kana:'かしわしりつとしょかん', alias:['kashiwacitylibrary'], st:[['柏',8]] },
  { ja:'アミュゼ柏', en:'Amuser Kashiwa', kana:'あみゅぜかしわ', alias:['amuserkashiwa'], st:[['柏',3]] },
  { ja:'森のホール21', en:'Mori no Hall 21', kana:'もりのほーるにじゅういち', alias:['松戸市文化会館','morinohall21'], st:[['新八柱',15]] },
  { ja:'佐倉市立美術館', en:'Sakura City Museum of Art', kana:'さくらしりつびじゅつかん', alias:['sakuracitymuseumofart'], st:[['京成佐倉',8]] },
  { ja:'伊能忠敬記念館', en:'Inoh Tadataka Museum', kana:'いのうただたかきねんかん', alias:['inohtadatakamuseum'], st:[['佐原',10]] },
  { ja:'LaLa arena TOKYO-BAY', en:'LaLa arena TOKYO-BAY', kana:'ららありーなとうきょうべい', alias:['ららアリーナ','lalaarenatokyobay'], st:[['南船橋',6]] },
  { ja:'船橋アリーナ', en:'Funabashi Arena', kana:'ふなばしありーな', alias:['funabashiarena'], st:[['船橋日大前',8]] },
  { ja:'三協フロンテア柏スタジアム', en:'Sankyo Frontier Kashiwa Stadium', kana:'さんきょうふろんてあかしわすたじあむ', alias:['日立台','sankyofrontierkashiwa'], st:[['増尾',20]] },
  { ja:'千葉県総合スポーツセンター', en:'Chiba Prefectural Sports Center', kana:'ちばけんそうごうすぽーつせんたー', alias:['chibaprefecturalsportscenter'], st:[['スポーツセンター',3]] },
  { ja:'キッコーマンアリーナ', en:'Kikkoman Arena', kana:'きっこーまんありーな', alias:['流山市民総合体育館','kikkomanarena'], st:[['南流山',10]] },
  { ja:'柏の葉公園総合競技場', en:'Kashiwanoha Park Athletics Stadium', kana:'かしわのはこうえんそうごうきょうぎじょう', alias:['kashiwanohaathleticsstadium'], st:[['柏の葉キャンパス',15]] },
  { ja:'ホテルニューオータニ幕張', en:'Hotel New Otani Makuhari', kana:'ほてるにゅーおーたにまくはり', alias:['hotelnewotanimakuhari'], st:[['海浜幕張',3]] },
  { ja:'京成ホテルミラマーレ', en:'Keisei Hotel Miramare', kana:'けいせいほてるみらまーれ', alias:['keiseihotelmiramare'], st:[['千葉中央',2]] },
  { ja:'浦安ブライトンホテル東京ベイ', en:'Urayasu Brighton Hotel Tokyo Bay', kana:'うらやすぶらいとんほてるとうきょうべい', alias:['urayasubrightonhotel'], st:[['新浦安',2]] },
  { ja:'マロウドインターナショナルホテル成田', en:'Marroad International Hotel Narita', kana:'まろうどいんたーなしょなるほてるなりた', alias:['marroadnarita'], st:[['成田',3]] },
  { ja:'鴨川グランドホテル', en:'Kamogawa Grand Hotel', kana:'かもがわぐらんどほてる', alias:['kamogawagrandhotel'], st:[['安房鴨川',15]] },
  { ja:'幕張温泉湯楽の里', en:'Makuhari Onsen Yura no Sato', kana:'まくはりおんせんゆらのさと', alias:['湯楽の里幕張','makuharionsenyuranosato'], st:[['海浜幕張',25]] },
  { ja:'スパメッツァおおたか竜泉寺の湯', en:'Spa Metsa Otaka Ryusenji no Yu', kana:'すぱめっつぁおおたかりゅうせんじのゆ', alias:['竜泉寺の湯おおたか','spametzaotaka'], st:[['流山おおたかの森',12]] },
  { ja:'ユーカリが丘天然温泉アクア・ユーカリ', en:'Yukarigaoka Onsen Aqua Yukari', kana:'ゆーかりがおかてんねんおんせんあくあゆーかり', alias:['アクアユーカリ','aquayukari'], st:[['ユーカリが丘',8]] },
  { ja:'南柏天然温泉すみれ', en:'Minami-Kashiwa Onsen Sumire', kana:'みなみかしわてんねんおんせんすみれ', alias:['すみれ南柏','minamikashiwaonsensumire'], st:[['南柏',12]] },
  { ja:'千葉公園', en:'Chiba Park', kana:'ちばこうえん', alias:['chibakoen'], st:[['千葉公園',2]] },
  { ja:'青葉の森公園', en:'Aoba no Mori Park', kana:'あおばのもりこうえん', alias:['aobanomoripark'], st:[['千葉寺',12]] },
  { ja:'ふなばしアンデルセン公園', en:'Funabashi Andersen Park', kana:'ふなばしあんでるせんこうえん', alias:['アンデルセン公園','funabashiandersenpark'], st:[['三咲',35]] },
  { ja:'ふなばし三番瀬海浜公園', en:'Funabashi Sanbanze Seaside Park', kana:'ふなばしさんばんぜかいひんこうえん', alias:['三番瀬海浜公園','funabashisanbanze'], st:[['船橋競馬場',25]] },
  { ja:'里見公園', en:'Satomi Park', kana:'さとみこうえん', alias:['satomikoenichikawa'], st:[['国府台',12]] },
  { ja:'21世紀の森と広場', en:'21st Century Forest and Plaza', kana:'にじゅういっせいきのもりとひろば', alias:['21世紀の森','nijuseikinomori'], st:[['新八柱',15]] },
  { ja:'手賀沼公園', en:'Teganuma Park', kana:'てがぬまこうえん', alias:['teganumakoen'], st:[['我孫子',10]] },
  { ja:'清水公園（野田）', en:'Shimizu Park Noda', kana:'しみずこうえんのだ', alias:['清水公園','shimizukoennoda'], st:[['清水公園',5]] },
  { ja:'谷津干潟', en:'Yatsu Tidal Flat', kana:'やつひがた', alias:['yatsuhigata'], st:[['谷津',18]] },
  { ja:'茂原公園', en:'Mobara Park', kana:'もばらこうえん', alias:['mobarapark'], st:[['茂原',15]] },
  { ja:'千葉工業大学新習志野キャンパス', en:'Chiba Institute of Technology Shin-Narashino Campus', kana:'ちばこうぎょうだいがくしんならしのきゃんぱす', alias:['citshinnarashino'], st:[['新習志野',7]] },
  { ja:'日本大学理工学部船橋キャンパス', en:'Nihon University Funabashi Campus', kana:'にほんだいがくりこうがくぶふなばしきゃんぱす', alias:['日本大学船橋キャンパス','nihonuniversityfunabashi'], st:[['船橋日大前',5]] },
  { ja:'神田外語大学', en:'Kanda University of International Studies', kana:'かんだがいごだいがく', alias:['神田外語','kuis'], st:[['海浜幕張',15]] },
  { ja:'聖徳大学', en:'Seitoku University', kana:'せいとくだいがく', alias:['seitokuuniversity'], st:[['松戸',5]] },
  { ja:'和洋女子大学', en:'Wayo Womens University', kana:'わようじょしだいがく', alias:['wayowomensuniversity'], st:[['市川真間',8]] },
  { ja:'東京大学柏キャンパス', en:'University of Tokyo Kashiwa Campus', kana:'とうきょうだいがくかしわきゃんぱす', alias:['utokyokashiwa'], st:[['柏の葉キャンパス',20]] },
  { ja:'千葉大学松戸キャンパス', en:'Chiba University Matsudo Campus', kana:'ちばだいがくまつどきゃんぱす', alias:['chibauniversitymatsudo'], st:[['松戸',20]] },
  { ja:'渋谷教育学園幕張中学校・高等学校', en:'Shibuya Makuhari Junior and Senior High School', kana:'しぶやきょういくがくえんまくはりちゅうがっこうこうとうがっこう', alias:['渋谷教育学園幕張','shibumaku'], st:[['海浜幕張',13]] },
  { ja:'千葉県がんセンター', en:'Chiba Cancer Center', kana:'ちばけんがんせんたー', alias:['chibacancercenter'], st:[['本千葉',15]] },
  { ja:'船橋市立医療センター', en:'Funabashi Municipal Medical Center', kana:'ふなばししりついりょうせんたー', alias:['funabashimedicalcenter'], st:[['東船橋',15]] },
  { ja:'松戸市立総合医療センター', en:'Matsudo City General Medical Center', kana:'まつどしりつそうごういりょうせんたー', alias:['matsudomedicalcenter'], st:[['北松戸',18]] },
  { ja:'東京女子医科大学八千代医療センター', en:'Tokyo Womens Medical University Yachiyo Medical Center', kana:'とうきょうじょしいかだいがくやちよいりょうせんたー', alias:['twmuyachiyo'], st:[['八千代緑が丘',12]] },
  { ja:'日本医科大学千葉北総病院', en:'Nippon Medical School Chiba Hokusoh Hospital', kana:'にっぽんいかだいがくちばほくそうびょういん', alias:['日医大北総','nmschibahokuso'], st:[['印旛日本医大',5]] },
  { ja:'成田赤十字病院', en:'Narita Red Cross Hospital', kana:'なりたせきじゅうじびょういん', alias:['naritaredcross'], st:[['成田',15]] },
  { ja:'総合病院国保旭中央病院', en:'Asahi General Hospital', kana:'そうごうびょういんこくほあさひちゅうおうびょういん', alias:['旭中央病院','asahigeneralhospital'], st:[['旭',15]] },
  { ja:'柏市役所', en:'Kashiwa City Hall', kana:'かしわしやくしょ', alias:['kashiwacityhall'], st:[['柏',10]] },
  { ja:'浦安市役所', en:'Urayasu City Hall', kana:'うらやすしやくしょ', alias:['urayasucityhall'], st:[['浦安',10]] },
  { ja:'習志野市役所', en:'Narashino City Hall', kana:'ならしのしやくしょ', alias:['narashinocityhall'], st:[['京成津田沼',10]] },
  { ja:'佐倉市役所', en:'Sakura City Hall', kana:'さくらしやくしょ', alias:['sakuracityhall'], st:[['京成佐倉',10]] },
  { ja:'成田市役所', en:'Narita City Hall', kana:'なりたしやくしょ', alias:['naritacityhall'], st:[['京成成田',10]] },
  { ja:'印西市役所', en:'Inzai City Hall', kana:'いんざいしやくしょ', alias:['inzaicityhall'], st:[['千葉ニュータウン中央',10]] },
  { ja:'銚子市役所', en:'Choshi City Hall', kana:'ちょうししやくしょ', alias:['choshicityhall'], st:[['銚子',10]] },
  { ja:'市原市役所', en:'Ichihara City Hall', kana:'いちはらしやくしょ', alias:['ichiharacityhall'], st:[['五井',15]] },
  { ja:'筑波大学', en:'University of Tsukuba', kana:'つくばだいがく', alias:['筑波大','tsukubauniversity'], st:[['つくば',45]] },
  { ja:'筑波大学附属病院', en:'University of Tsukuba Hospital', kana:'つくばだいがくふぞくびょういん', alias:['筑波大病院','tsukubahospital'], st:[['つくば',25]] },
  { ja:'JAXA筑波宇宙センター', en:'JAXA Tsukuba Space Center', kana:'じゃくさつくばうちゅうせんたー', alias:['筑波宇宙センター','jaxatsukuba'], st:[['つくば',30]] },
  { ja:'つくば国際会議場', en:'Tsukuba International Congress Center', kana:'つくばこくさいかいぎじょう', alias:['エポカルつくば','epochaltsukuba'], st:[['つくば',10]] },
  { ja:'ノバホール', en:'Nova Hall Tsukuba', kana:'のばほーる', alias:['つくばノバホール','novahall'], st:[['つくば',5]] },
  { ja:'つくばカピオ', en:'Tsukuba Capio', kana:'つくばかぴお', alias:['カピオつくば','tsukubacapio'], st:[['つくば',7]] },
  { ja:'BiViつくば', en:'BiVi Tsukuba', kana:'びびつくば', alias:['ビビつくば','bivitsukuba'], st:[['つくば',1]] },
  { ja:'洞峰公園', en:'Doho Park', kana:'どうほうこうえん', alias:['洞峰公園つくば','dohopark'], st:[['つくば',25]] },
  { ja:'筑波技術大学', en:'Tsukuba University of Technology', kana:'つくばぎじゅつだいがく', alias:['筑波技術大','ntut'], st:[['つくば',15]] },
  { ja:'産業技術総合研究所つくばセンター', en:'AIST Tsukuba Center', kana:'さんぎょうぎじゅつそうごうけんきゅうしょつくばせんたー', alias:['産総研つくば','aisttsukuba'], st:[['つくば',30]] },
  { ja:'物質・材料研究機構', en:'National Institute for Materials Science', kana:'ぶっしつざいりょうけんきゅうきこう', alias:['物材機構','nims'], st:[['つくば',25]] },
  { ja:'つくば市立中央図書館', en:'Tsukuba City Central Library', kana:'つくばしりつちゅうおうとしょかん', alias:['つくば中央図書館','tsukubalibrary'], st:[['つくば',5]] },
  { ja:'ホテル日航つくば', en:'Hotel Nikko Tsukuba', kana:'ほてるにっこうつくば', alias:['日航つくば','hotelnikkotsukuba'], st:[['つくば',3]] },
  { ja:'MOVIXつくば', en:'MOVIX Tsukuba', kana:'むーびっくすつくば', alias:['ムービックスつくば','movixtsukuba'], st:[['研究学園',5]] },
  { ja:'コストコつくば倉庫店', en:'Costco Tsukuba Warehouse', kana:'こすとこつくばそうこてん', alias:['コストコつくば','costcotsukuba'], st:[['研究学園',25]] },
  { ja:'イオンタウン守谷', en:'AEON Town Moriya', kana:'いおんたうんもりや', alias:['イオン守谷','aeontownmoriya'], st:[['守谷',15]] },
  { ja:'守谷市中央図書館', en:'Moriya City Central Library', kana:'もりやしちゅうおうとしょかん', alias:['守谷中央図書館','moriyalibrary'], st:[['守谷',20]] },
  { ja:'アクロスモール守谷', en:'Across Mall Moriya', kana:'あくろすもーるもりや', alias:['アクロス守谷','acrossmallmoriya'], st:[['守谷',20]] },
  { ja:'つくばみらい市役所', en:'Tsukubamirai City Hall', kana:'つくばみらいしやくしょ', alias:['つくばみらい市庁舎','tsukubamiraicityhall'], st:[['みらい平',20]] },
  { ja:'アトレ取手', en:'Atre Toride', kana:'あとれとりで', alias:['取手駅ビル','atretoride'], st:[['取手',1]] },
  { ja:'取手市役所', en:'Toride City Hall', kana:'とりでしやくしょ', alias:['取手市庁舎','toridecityhall'], st:[['取手',20]] },
  { ja:'古河市役所', en:'Koga City Hall', kana:'こがしやくしょ', alias:['古河市庁舎','kogacityhall'], st:[['古河',12]] },
  { ja:'イオン古河店', en:'AEON Koga Store', kana:'いおんこがてん', alias:['イオン古河','aeonkoga'], st:[['古河',10]] },
  { ja:'鹿嶋市役所', en:'Kashima City Hall', kana:'かしましやくしょ', alias:['鹿嶋市庁舎','kashimacityhall'], st:[['鹿島神宮',20]] },
  { ja:'鹿島セントラルホテル', en:'Kashima Central Hotel', kana:'かしませんとらるほてる', alias:['セントラルホテル鹿島','kashimacentralhotel'], st:[['鹿島神宮',25]] },
  { ja:'潮来市役所', en:'Itako City Hall', kana:'いたこしやくしょ', alias:['潮来市庁舎','itakocityhall'], st:[['潮来',15]] },
  { ja:'宇都宮駅ビルパセオ', en:'Utsunomiya Station Building Paseo', kana:'うつのみやえきびるぱせお', alias:['パセオ宇都宮','paseoutsunomiya'], st:[['宇都宮',1]] },
  { ja:'トナリエ宇都宮', en:'Tonalie Utsunomiya', kana:'となありえうつのみや', alias:['トナリエ宇都宮駅前','tonalieutsunomiya'], st:[['東武宇都宮',2]] },
  { ja:'宇都宮東武ホテルグランデ', en:'Utsunomiya Tobu Hotel Grande', kana:'うつのみやとうぶほてるぐらんで', alias:['東武ホテルグランデ','tobuhotelgrande'], st:[['東武宇都宮',5]] },
  { ja:'栃木県総合文化センター', en:'Tochigi Prefectural Cultural Center', kana:'とちぎけんそうごうぶんかせんたー', alias:['栃木県文化センター','tochigiculturalcenter'], st:[['東武宇都宮',10]] },
  { ja:'栃木県立図書館', en:'Tochigi Prefectural Library', kana:'とちぎけんりつとしょかん', alias:['栃木県図書館','tochigilibrary'], st:[['東武宇都宮',12]] },
  { ja:'宇都宮市立中央図書館', en:'Utsunomiya City Central Library', kana:'うつのみやしりつちゅうおうとしょかん', alias:['宇都宮中央図書館','utsunomiyalibrary'], st:[['東武宇都宮',18]] },
  { ja:'栃木県立博物館', en:'Tochigi Prefectural Museum', kana:'とちぎけんりつはくぶつかん', alias:['栃木県博物館','tochigimuseum'], st:[['東武宇都宮',25]] },
  { ja:'宇都宮餃子通り', en:'Utsunomiya Gyoza Street', kana:'うつのみやぎょうざどおり', alias:['餃子通り','gyozastreet'], st:[['東武宇都宮',8]] },
  { ja:'ベルモール', en:'Bell Mall Utsunomiya', kana:'べるもーる', alias:['ベルモール宇都宮','bellmall'], st:[['宇都宮',40]] },
  { ja:'ブレックスアリーナ宇都宮', en:'Brex Arena Utsunomiya', kana:'ぶれっくすありーなうつのみや', alias:['宇都宮市体育館','brexarena'], st:[['宇都宮',20]] },
  { ja:'八幡山公園', en:'Hachimanyama Park', kana:'はちまんやまこうえん', alias:['八幡山公園宇都宮','hachimanyamapark'], st:[['東武宇都宮',15]] },
  { ja:'宇都宮競輪場', en:'Utsunomiya Velodrome', kana:'うつのみやけいりんじょう', alias:['宇都宮競輪','utsunomiyavelodrome'], st:[['宇都宮',30]] },
  { ja:'小山駅ビルVAL小山', en:'VAL Oyama Station Building', kana:'おやまえきびるばるおやま', alias:['VAL小山','valoyama'], st:[['小山',1]] },
  { ja:'イオンモール小山', en:'AEON Mall Oyama', kana:'いおんもーるおやま', alias:['イオン小山','aeonmalloyama'], st:[['小山',35]] },
  { ja:'おやまゆうえんハーヴェストウォーク', en:'Oyama Yuen Harvest Walk', kana:'おやまゆうえんはーゔぇすとうぉーく', alias:['ハーヴェストウォーク','harvestwalk'], st:[['小山',25]] },
  { ja:'小山市立中央図書館', en:'Oyama City Central Library', kana:'おやましりつちゅうおうとしょかん', alias:['小山中央図書館','oyamalibrary'], st:[['小山',15]] },
  { ja:'小山市文化センター', en:'Oyama City Cultural Center', kana:'おやましぶんかせんたー', alias:['小山文化センター','oyamaculturalcenter'], st:[['小山',10]] },
  { ja:'小山グランドホテル', en:'Oyama Grand Hotel', kana:'おやまぐらんどほてる', alias:['グランドホテル小山','oyamagrandhotel'], st:[['小山',15]] },
  { ja:'新小山市民病院', en:'Shin-Oyama City Hospital', kana:'しんおやましみんびょういん', alias:['小山市民病院','oyamahospital'], st:[['小山',35]] },
  { ja:'栃木市立美術館', en:'Tochigi City Museum of Art', kana:'とちぎしりつびじゅつかん', alias:['栃木市美術館','tochigicitymuseum'], st:[['栃木',15]] },
  { ja:'栃木市立文学館', en:'Tochigi City Literature Museum', kana:'とちぎしりつぶんがくかん', alias:['栃木市文学館','tochigiliteral'], st:[['栃木',15]] },
  { ja:'とちぎ山車会館', en:'Tochigi Float Museum', kana:'とちぎだしかいかん', alias:['山車会館','tochigidashi'], st:[['栃木',12]] },
  { ja:'イオン栃木店', en:'AEON Tochigi Store', kana:'いおんとちぎてん', alias:['イオン栃木','aeontochigi'], st:[['新栃木',20]] },
  { ja:'國學院大學栃木短期大学', en:'Kokugakuin Tochigi Junior College', kana:'こくがくいんだいがくとちぎたんきだいがく', alias:['國學院栃木短大','kokugakuintochigi'], st:[['栃木',25]] },
  { ja:'佐野プレミアム・アウトレット', en:'Sano Premium Outlets', kana:'さのぷれみあむあうとれっと', alias:['佐野アウトレット','sanopremiumoutlets'], st:[['佐野',45]] },
  { ja:'イオンモール佐野新都市', en:'AEON Mall Sano Shintoshi', kana:'いおんもーるさのしんとし', alias:['イオン佐野新都市','aeonmallsano'], st:[['佐野',50]] },
  { ja:'佐野市立図書館', en:'Sano City Library', kana:'さのしりつとしょかん', alias:['佐野図書館','sanolibrary'], st:[['佐野',15]] },
  { ja:'佐野市文化会館', en:'Sano City Cultural Hall', kana:'さのしぶんかかいかん', alias:['佐野文化会館','sanoculturalhall'], st:[['佐野市',10]] },
  { ja:'佐野厚生総合病院', en:'Sano Kosei General Hospital', kana:'さのこうせいそうごうびょういん', alias:['佐野厚生病院','sanokoseihospital'], st:[['佐野',20]] },
  { ja:'日光金谷ホテル', en:'Nikko Kanaya Hotel', kana:'にっこうかなやほてる', alias:['金谷ホテル','kanayahotel'], st:[['東武日光',15]] },
  { ja:'田母沢御用邸記念公園', en:'Tamozawa Imperial Villa Memorial Park', kana:'たもざわごようていきねんこうえん', alias:['田母沢御用邸','tamozawavilla'], st:[['東武日光',25]] },
  { ja:'日光市役所', en:'Nikko City Hall', kana:'にっこうしやくしょ', alias:['日光市庁舎','nikkocityhall'], st:[['下今市',15]] },
  { ja:'道の駅日光', en:'Michi-no-Eki Nikko', kana:'みちのえきにっこう', alias:['日光街道ニコニコ本陣','michinoekinikko'], st:[['下今市',15]] },
  { ja:'鬼怒川温泉ロープウェイ', en:'Kinugawa Onsen Ropeway', kana:'きぬがわおんせんろーぷうぇい', alias:['鬼怒川ロープウェイ','kinugawaropeway'], st:[['鬼怒川公園',20]] },
  { ja:'鹿沼市役所', en:'Kanuma City Hall', kana:'かぬましやくしょ', alias:['鹿沼市庁舎','kanumacityhall'], st:[['新鹿沼',15]] },
  { ja:'那須塩原市役所', en:'Nasushiobara City Hall', kana:'なすしおばらしやくしょ', alias:['那須塩原市庁舎','nasushiobaracityhall'], st:[['黒磯',5]] },
  { ja:'那須塩原市黒磯文化会館', en:'Nasushiobara Kuroiso Cultural Hall', kana:'なすしおばらしくろいそぶんかかいかん', alias:['黒磯文化会館','kuroisoculturalhall'], st:[['黒磯',20]] },
  { ja:'国際医療福祉大学病院', en:'International University of Health and Welfare Hospital', kana:'こくさいいりょうふくしだいがくびょういん', alias:['国際医療福祉大病院','iuhwhospital'], st:[['西那須野',25]] },
  { ja:'矢板市役所', en:'Yaita City Hall', kana:'やいたしやくしょ', alias:['矢板市庁舎','yaitacityhall'], st:[['矢板',10]] },
  { ja:'さくら市役所', en:'Sakura City Hall Tochigi', kana:'さくらしやくしょ', alias:['さくら市庁舎','sakuracityhalltochigi'], st:[['氏家',15]] },
  { ja:'高崎駅ビルモントレー', en:'Takasaki Station Building Montrey', kana:'たかさきえきびるもんとれー', alias:['モントレー高崎','montreytakasaki'], st:[['高崎',1]] },
  { ja:'高崎オーパ', en:'Takasaki OPA', kana:'たかさきおーぱ', alias:['OPA高崎','takasakiopa'], st:[['高崎',3]] },
  { ja:'高崎高島屋', en:'Takasaki Takashimaya', kana:'たかさきたかしまや', alias:['高島屋高崎','takasakitakashimaya'], st:[['高崎',5]] },
  { ja:'スズラン高崎店', en:'Suzuran Takasaki Store', kana:'すずらんたかさきてん', alias:['スズラン高崎','suzurantakasaki'], st:[['高崎',10]] },
  { ja:'ホテルメトロポリタン高崎', en:'Hotel Metropolitan Takasaki', kana:'ほてるめとろぽりたんたかさき', alias:['メトロポリタン高崎','hotelmetropolitantakasaki'], st:[['高崎',2]] },
  { ja:'高崎市立中央図書館', en:'Takasaki City Central Library', kana:'たかさきしりつちゅうおうとしょかん', alias:['高崎中央図書館','takasakilibrary'], st:[['高崎',15]] },
  { ja:'群馬県立高崎高等学校', en:'Gunma Prefectural Takasaki High School', kana:'ぐんまけんりつたかさきこうとうがっこう', alias:['高崎高校','takasakihighschool'], st:[['高崎',25]] },
  { ja:'高崎経済大学', en:'Takasaki City University of Economics', kana:'たかさきけいざいだいがく', alias:['高崎経済大','tcue'], st:[['高崎',35]] },
  { ja:'高崎白衣大観音', en:'Takasaki Byakue Daikannon', kana:'たかさきびゃくえだいかんのん', alias:['白衣大観音','takasakikannon'], st:[['高崎',50]] },
  { ja:'109シネマズ高崎', en:'109 Cinemas Takasaki', kana:'いちまるきゅうしねまずたかさき', alias:['109高崎','109cinemastakasaki'], st:[['高崎',5]] },
  { ja:'藤岡市役所', en:'Fujioka City Hall Gunma', kana:'ふじおかしやくしょ', alias:['藤岡市庁舎','fujiokacityhall'], st:[['群馬藤岡',15]] },
  { ja:'ららん藤岡', en:'Raran Fujioka Roadside Station', kana:'ららんふじおか', alias:['道の駅ららん藤岡','raranfujioka'], st:[['群馬藤岡',30]] },
  { ja:'倉賀野神社', en:'Kuragano Shrine', kana:'くらがのじんじゃ', alias:['倉賀野神社高崎','kuraganojinja'], st:[['倉賀野',10]] },
  { ja:'イオンモール太田', en:'AEON Mall Ota', kana:'いおんもーるおおた', alias:['イオン太田','aeonmallota'], st:[['太田',30]] },
  { ja:'OPEN HOUSE ARENA OTA', en:'Open House Arena Ota', kana:'おーぷんはうすありーなおおた', alias:['太田市総合体育館','openhousearenaota'], st:[['太田',15]] },
  { ja:'太田市民会館', en:'Ota Civic Hall', kana:'おおたしみんかいかん', alias:['太田市民会館群馬','otacivichall'], st:[['太田',25]] },
  { ja:'大光院', en:'Daikoin Temple Ota', kana:'だいこういん', alias:['呑龍様','daikoinota'], st:[['太田',20]] },
  { ja:'ジャパンスネークセンター', en:'Japan Snake Center', kana:'じゃぱんすねーくせんたー', alias:['スネークセンター','japansnakecenter'], st:[['藪塚',20]] },
  { ja:'館林市役所', en:'Tatebayashi City Hall', kana:'たてばやししやくしょ', alias:['館林市庁舎','tatebayashicityhall'], st:[['館林',15]] },
  { ja:'館林市立図書館', en:'Tatebayashi City Library', kana:'たてばやししりつとしょかん', alias:['館林図書館','tatebayashilibrary'], st:[['館林',10]] },
  { ja:'茂林寺', en:'Morinji Temple Tatebayashi', kana:'もりんじ', alias:['茂林寺館林','morinjitatebayashi'], st:[['館林',40]] },
  { ja:'東洋大学板倉キャンパス', en:'Toyo University Itakura Campus', kana:'とうようだいがくいたくらきゃんぱす', alias:['東洋大板倉','toyouniversityitakura'], st:[['板倉東洋大前',10]] },
  { ja:'桐生が岡動物園', en:'Kiryugaoka Zoo', kana:'きりゅうがおかどうぶつえん', alias:['桐生動物園','kiryugaokazoo'], st:[['新桐生',45]] },
  { ja:'群馬大学桐生キャンパス', en:'Gunma University Kiryu Campus', kana:'ぐんまだいがくきりゅうきゃんぱす', alias:['群馬大桐生','gunmauniversitykiryu'], st:[['新桐生',35]] },
  { ja:'桐生天満宮', en:'Kiryu Tenmangu Shrine', kana:'きりゅうてんまんぐう', alias:['桐生天神','kiryutenmangu'], st:[['新桐生',30]] },
  { ja:'高津戸峡', en:'Takatsudo Gorge', kana:'たかつどきょう', alias:['高津戸峡みどり','takatsudogorge'], st:[['赤城',20]] },
  { ja:'ルミネ大宮', en:'LUMINE Omiya', kana:'るみねおおみや', alias:['大宮ルミネ','lumineomiya'], st:[['大宮',2]] },
  { ja:'そごう大宮店', en:'Sogo Omiya', kana:'そごうおおみやてん', alias:['大宮そごう','sogoomiya'], st:[['大宮',1]] },
  { ja:'パレスホテル大宮', en:'Palace Hotel Omiya', kana:'ぱれすほてるおおみや', alias:['大宮パレスホテル','palacehotelomiya'], st:[['大宮',3]] },
  { ja:'さいたま市立大宮図書館', en:'Saitama City Omiya Library', kana:'さいたましりつおおみやとしょかん', alias:['大宮図書館','omiyalibrary'], st:[['大宮',3]] },
  { ja:'大宮盆栽美術館', en:'Omiya Bonsai Art Museum', kana:'おおみやぼんさいびじゅつかん', alias:['盆栽美術館','omiyabonsaimuseum'], st:[['土呂',10]] },
  { ja:'さいたま市立博物館', en:'Saitama City Museum', kana:'さいたましりつはくぶつかん', alias:['さいたま市博物館','saitamacitymuseum'], st:[['大宮公園',7]] },
  { ja:'南銀座商店街（大宮）', en:'Minami Ginza Shopping Street, Omiya', kana:'みなみぎんざしょうてんがい', alias:['大宮南銀座','minamiginzaomiya'], st:[['大宮',3]] },
  { ja:'浦和パルコ', en:'Urawa Parco', kana:'うらわぱるこ', alias:['パルコ浦和','urawaparco'], st:[['浦和',1]] },
  { ja:'伊勢丹浦和店', en:'Isetan Urawa', kana:'いせたんうらわてん', alias:['浦和伊勢丹','isetanurawa'], st:[['浦和',1]] },
  { ja:'埼玉会館', en:'Saitama Kaikan', kana:'さいたまかいかん', alias:['浦和埼玉会館','saitamakaikan'], st:[['浦和',8]] },
  { ja:'ロイヤルパインズホテル浦和', en:'Royal Pines Hotel Urawa', kana:'ろいやるぱいんずほてるうらわ', alias:['ロイヤルパインズ浦和','royalpinesurawa'], st:[['浦和',5]] },
  { ja:'玉蔵院', en:'Gyokuzoin Temple', kana:'ぎょくぞういん', alias:['浦和玉蔵院','gyokuzoin'], st:[['浦和',10]] },
  { ja:'浦和ナルシス', en:'Urawa Narciss', kana:'うらわなるしす', alias:['ナルシス浦和','urawanarciss'], st:[['浦和',10]] },
  { ja:'埼玉県立浦和高等学校', en:'Saitama Prefectural Urawa High School', kana:'さいたまけんりつうらわこうとうがっこう', alias:['浦和高','urawahighschool'], st:[['北浦和',10]] },
  { ja:'イオンモール浦和美園', en:'AEON Mall Urawa Misono', kana:'いおんもーるうらわみその', alias:['イオンモール美園','aeonmallurawamisono'], st:[['浦和美園',4]] },
  { ja:'さいたま市文化センター', en:'Saitama City Cultural Center', kana:'さいたましぶんかせんたー', alias:['さいたま文化センター','saitamabunkacenter'], st:[['南浦和',15]] },
  { ja:'けやきひろば', en:'Keyaki Hiroba', kana:'けやきひろば', alias:['新都心けやきひろば','keyakihiroba'], st:[['さいたま新都心',2]] },
  { ja:'ホテルメトロポリタンさいたま新都心', en:'Hotel Metropolitan Saitama-Shintoshin', kana:'ほてるめとろぽりたんさいたましんとしん', alias:['メトロポリタンさいたま新都心','hotelmetropolitansaitamashintoshin'], st:[['さいたま新都心',1]] },
  { ja:'MOVIXさいたま', en:'MOVIX Saitama', kana:'もびっくすさいたま', alias:['MOVIX新都心','movixsaitama'], st:[['さいたま新都心',5]] },
  { ja:'さいたま市岩槻人形博物館', en:'Saitama City Iwatsuki Ningyo Museum', kana:'さいたましいわつきにんぎょうはくぶつかん', alias:['岩槻人形博物館','iwatsukiningyomuseum'], st:[['岩槻',10]] },
  { ja:'岩槻城址公園', en:'Iwatsuki Castle Ruins Park', kana:'いわつきじょうしこうえん', alias:['岩槻城跡公園','iwatsukicastlepark'], st:[['岩槻',20]] },
  { ja:'ららテラス川口', en:'LaLa Terrace Kawaguchi', kana:'ららてらすかわぐち', alias:['川口ららテラス','lalaterracekawaguchi'], st:[['川口',1]] },
  { ja:'キュポ・ラ', en:'Cupo-la Kawaguchi', kana:'きゅぽら', alias:['川口キュポラ','cupolakawaguchi'], st:[['川口',1]] },
  { ja:'アリオ川口', en:'Ario Kawaguchi', kana:'ありおかわぐち', alias:['川口アリオ','ariokawaguchi'], st:[['川口',15]] },
  { ja:'川口市立グリーンセンター', en:'Kawaguchi Green Center', kana:'かわぐちしりつぐりーんせんたー', alias:['川口グリーンセンター','kawaguchigreencenter'], st:[['新井宿',10]] },
  { ja:'密蔵院', en:'Mitsuzoin Temple', kana:'みつぞういん', alias:['安行密蔵院','mitsuzoin'], st:[['新井宿',15]] },
  { ja:'済生会川口総合病院', en:'Saiseikai Kawaguchi General Hospital', kana:'さいせいかいかわぐちそうごうびょういん', alias:['済生会川口病院','saiseikaikawaguchi'], st:[['西川口',10]] },
  { ja:'蕨市役所', en:'Warabi City Hall', kana:'わらびしやくしょ', alias:['蕨市庁舎','warabicityhall'], st:[['蕨',15]] },
  { ja:'戸田市役所', en:'Toda City Hall', kana:'とだしやくしょ', alias:['戸田市庁舎','todacityhall'], st:[['戸田公園',10]] },
  { ja:'戸田市文化会館', en:'Toda City Cultural Hall', kana:'とだしぶんかかいかん', alias:['戸田文化会館','todabunkakaikan'], st:[['戸田公園',10]] },
  { ja:'和光市役所', en:'Wako City Hall', kana:'わこうしやくしょ', alias:['和光市庁舎','wakocityhall'], st:[['和光市',15]] },
  { ja:'理化学研究所和光地区', en:'RIKEN Wako Campus', kana:'りかがくけんきゅうしょわこうちく', alias:['理研和光','rikenwako'], st:[['和光市',15]] },
  { ja:'りっくんランド', en:'JGSDF Public Information Center', kana:'りっくんらんど', alias:['陸上自衛隊広報センター','rikkunland'], st:[['和光市',15]] },
  { ja:'朝霞市役所', en:'Asaka City Hall', kana:'あさかしやくしょ', alias:['朝霞市庁舎','asakacityhall'], st:[['朝霞',10]] },
  { ja:'マルイファミリー志木', en:'Marui Family Shiki', kana:'まるいふぁみりーしき', alias:['志木マルイ','maruifamilyshiki'], st:[['志木',1]] },
  { ja:'立教大学新座キャンパス', en:'Rikkyo University Niiza Campus', kana:'りっきょうだいがくにいざきゃんぱす', alias:['立教新座','rikkyoniiza'], st:[['志木',15]] },
  { ja:'慶應義塾志木高等学校', en:'Keio Shiki Senior High School', kana:'けいおうぎじゅくしきこうとうがっこう', alias:['慶應志木','keioshiki'], st:[['志木',7]] },
  { ja:'十文字学園女子大学', en:'Jumonji University', kana:'じゅうもんじがくえんじょしだいがく', alias:['十文字学園女子大','jumonjiuniversity'], st:[['新座',8]] },
  { ja:'東洋大学朝霞キャンパス', en:'Toyo University Asaka Campus', kana:'とうようだいがくあさかきゃんぱす', alias:['東洋大朝霞','toyouniversityasaka'], st:[['朝霞台',10]] },
  { ja:'グランエミオ所沢', en:'Grand Emio Tokorozawa', kana:'ぐらんえみおところざわ', alias:['所沢グランエミオ','grandemiotokorozawa'], st:[['所沢',1]] },
  { ja:'エミテラス所沢', en:'Emi Terrace Tokorozawa', kana:'えみてらすところざわ', alias:['所沢エミテラス','emiterrasutokorozawa'], st:[['所沢',5]] },
  { ja:'所沢市民文化センターミューズ', en:'Tokorozawa Civic Cultural Centre Muse', kana:'ところざわしみんぶんかせんたーみゅーず', alias:['所沢ミューズ','tokorozawamuse'], st:[['航空公園',10]] },
  { ja:'狭山市役所', en:'Sayama City Hall', kana:'さやましやくしょ', alias:['狭山市庁舎','sayamacityhall'], st:[['狭山市',5]] },
  { ja:'狭山稲荷山公園', en:'Sayama Inariyama Park', kana:'さやまいなりやまこうえん', alias:['稲荷山公園狭山','sayamainariyamapark'], st:[['稲荷山公園',3]] },
  { ja:'入間市役所', en:'Iruma City Hall', kana:'いるましやくしょ', alias:['入間市庁舎','irumacityhall'], st:[['入間市',10]] },
  { ja:'ジョンソンタウン', en:'Johnson Town', kana:'じょんそんたうん', alias:['入間ジョンソンタウン','johnsontowniruma'], st:[['入間市',15]] },
  { ja:'飯能市役所', en:'Hanno City Hall', kana:'はんのうしやくしょ', alias:['飯能市庁舎','hannocityhall'], st:[['東飯能',5]] },
  { ja:'天覧山', en:'Mount Tenran', kana:'てんらんざん', alias:['飯能天覧山','tenranzan'], st:[['飯能',20]] },
  { ja:'能仁寺', en:'Noninji Temple', kana:'のうにんじ', alias:['飯能能仁寺','noninji'], st:[['飯能',15]] },
  { ja:'アトレ川越', en:'Atre Kawagoe', kana:'あとれかわごえ', alias:['川越アトレ','atrekawagoe'], st:[['川越',1]] },
  { ja:'ウニクス川越', en:'U_PLACE Kawagoe', kana:'うにくすかわごえ', alias:['川越ウニクス','unicuskawagoe'], st:[['川越',5]] },
  { ja:'ウェスタ川越', en:'Westa Kawagoe', kana:'うぇすたかわごえ', alias:['川越ウェスタ','westakawagoe'], st:[['川越',5]] },
  { ja:'丸広百貨店川越店', en:'Maruhiro Department Store Kawagoe', kana:'まるひろひゃっかてんかわごえてん', alias:['丸広川越','maruhirokawagoe'], st:[['本川越',10]] },
  { ja:'川越プリンスホテル', en:'Kawagoe Prince Hotel', kana:'かわごえぷりんすほてる', alias:['プリンスホテル川越','kawagoeprincehotel'], st:[['本川越',1]] },
  { ja:'川越八幡宮', en:'Kawagoe Hachimangu Shrine', kana:'かわごえはちまんぐう', alias:['川越八幡','kawagoehachimangu'], st:[['川越',10]] },
  { ja:'蓮馨寺', en:'Renkeiji Temple', kana:'れんけいじ', alias:['川越蓮馨寺','renkeiji'], st:[['本川越',10]] },
  { ja:'クレアモール商店街', en:'Claire Mall Shopping Street', kana:'くれあもーるしょうてんがい', alias:['川越クレアモール','clairemallkawagoe'], st:[['川越',3]] },
  { ja:'大正浪漫夢通り', en:'Taisho Roman Yume Dori Street', kana:'たいしょうろまんゆめどおり', alias:['川越大正浪漫夢通り','taishoromanyumedori'], st:[['本川越',10]] },
  { ja:'川越市立中央図書館', en:'Kawagoe City Central Library', kana:'かわごえしりつちゅうおうとしょかん', alias:['川越中央図書館','kawagoecentrallibrary'], st:[['本川越',10]] },
  { ja:'ふじみ野市役所', en:'Fujimino City Hall', kana:'ふじみのしやくしょ', alias:['ふじみ野市庁舎','fujiminocityhall'], st:[['上福岡',15]] },
  { ja:'富士見市民文化会館キラリ☆ふじみ', en:'Fujimi Civic Cultural Hall Kirari Fujimi', kana:'ふじみしみんぶんかかいかんきらりふじみ', alias:['キラリふじみ','kirarifujimi'], st:[['鶴瀬',10]] },
  { ja:'ワカバウォーク', en:'Wakaba Walk', kana:'わかばうぉーく', alias:['若葉ワカバウォーク','wakabawalk'], st:[['若葉',1]] },
  { ja:'東松山市役所', en:'Higashimatsuyama City Hall', kana:'ひがしまつやましやくしょ', alias:['東松山市庁舎','higashimatsuyamacityhall'], st:[['東松山',10]] },
  { ja:'箭弓稲荷神社', en:'Yakyu Inari Shrine', kana:'やきゅういなりじんじゃ', alias:['箭弓神社','yakyuinarishrine'], st:[['東松山',4]] },
  { ja:'埼玉医科大学病院', en:'Saitama Medical University Hospital', kana:'さいたまいかだいがくびょういん', alias:['埼玉医大病院','saitamamedicaluniversityhospital'], st:[['毛呂',5]] },
  { ja:'八木橋百貨店', en:'Yagihashi Department Store', kana:'やぎはしひゃっかてん', alias:['熊谷八木橋','yagihashi'], st:[['熊谷',10]] },
  { ja:'深谷市役所', en:'Fukaya City Hall', kana:'ふかやしやくしょ', alias:['深谷市庁舎','fukayacityhall'], st:[['深谷',7]] },
  { ja:'久喜総合文化会館', en:'Kuki General Cultural Hall', kana:'くきそうごうぶんかかいかん', alias:['久喜文化会館','kukibunkakaikan'], st:[['久喜',15]] },
  { ja:'幸手市役所', en:'Satte City Hall', kana:'さってしやくしょ', alias:['幸手市庁舎','sattecityhall'], st:[['幸手',15]] },
  { ja:'百観音温泉', en:'Hyakkanon Onsen', kana:'ひゃっかんのんおんせん', alias:['鷲宮百観音温泉','hyakkanononsen'], st:[['東鷲宮',15]] },
  { ja:'久喜市役所', en:'Kuki City Hall', kana:'くきしやくしょ', alias:['久喜市庁舎','kukicityhall'], st:[['久喜',15]] },
  { ja:'桶川市役所', en:'Okegawa City Hall', kana:'おけがわしやくしょ', alias:['桶川市庁舎','okegawacityhall'], st:[['桶川',10]] },
  { ja:'エルミこうのす', en:'Elumi Konosu', kana:'えるみこうのす', alias:['鴻巣エルミ','elumikonosu'], st:[['鴻巣',1]] },
  { ja:'鴻神社', en:'Ko Shrine', kana:'こうじんじゃ', alias:['鴻巣鴻神社','kojinja'], st:[['鴻巣',4]] },
  { ja:'上尾市役所', en:'Ageo City Hall', kana:'あげおしやくしょ', alias:['上尾市庁舎','ageocityhall'], st:[['上尾',10]] },
  { ja:'アリオ上尾', en:'Ario Ageo', kana:'ありおあげお', alias:['上尾アリオ','arioageo'], st:[['北上尾',18]] },
  { ja:'春日部市役所', en:'Kasukabe City Hall', kana:'かすかべしやくしょ', alias:['春日部市庁舎','kasukabecityhall'], st:[['春日部',5]] },
  { ja:'ララガーデン春日部', en:'LaLa Garden Kasukabe', kana:'ららがーでんかすかべ', alias:['春日部ララガーデン','lalagardenkasukabe'], st:[['春日部',10]] },
  { ja:'サンシティ越谷市民ホール', en:'Sun City Koshigaya Civic Hall', kana:'さんしてぃこしがやしみんほーる', alias:['越谷サンシティ','suncitykoshigaya'], st:[['新越谷',3]] },
  { ja:'越谷香取神社', en:'Koshigaya Katori Shrine', kana:'こしがやかとりじんじゃ', alias:['香取神社越谷','koshigayakatorijinja'], st:[['北越谷',10]] },
  { ja:'文教大学越谷キャンパス', en:'Bunkyo University Koshigaya Campus', kana:'ぶんきょうだいがくこしがやきゃんぱす', alias:['文教大越谷','bunkyouniversitykoshigaya'], st:[['北越谷',10]] },
  { ja:'草加市役所', en:'Soka City Hall', kana:'そうかしやくしょ', alias:['草加市庁舎','sokacityhall'], st:[['草加',5]] },
  { ja:'アコス', en:'Akosu Soka', kana:'あこす', alias:['草加アコス','akosu'], st:[['草加',1]] },
  { ja:'草加市文化会館', en:'Soka City Cultural Hall', kana:'そうかしぶんかかいかん', alias:['草加文化会館','sokabunkakaikan'], st:[['獨協大学前<草加松原>',5]] },
  { ja:'竜泉寺の湯草加谷塚店', en:'Ryusenji no Yu Soka Yatsuka', kana:'りゅうせんじのゆそうかやつかてん', alias:['竜泉寺の湯草加','ryusenjinoyusoka'], st:[['谷塚',15]] },
  { ja:'フレスポ八潮', en:'Frespo Yashio', kana:'ふれすぽやしお', alias:['八潮フレスポ','frespoyashio'], st:[['八潮',5]] },
  { ja:'IKEA新三郷', en:'IKEA Shin-Misato', kana:'いけあしんみさと', alias:['イケア新三郷','ikeashinmisato'], st:[['新三郷',5]] },
  { ja:'吉川市役所', en:'Yoshikawa City Hall', kana:'よしかわしやくしょ', alias:['吉川市庁舎','yoshikawacityhall'], st:[['吉川',10]] },
  { ja:'秩父市役所', en:'Chichibu City Hall', kana:'ちちぶしやくしょ', alias:['秩父市庁舎','chichibucityhall'], st:[['西武秩父',15]] },
  { ja:'秩父まつり会館', en:'Chichibu Festival Hall', kana:'ちちぶまつりかいかん', alias:['まつり会館秩父','chichibumatsurikaikan'], st:[['西武秩父',15]] },
  { ja:'ウニクス秩父', en:'Unicus Chichibu', kana:'うにくすちちぶ', alias:['秩父ウニクス','unicuschichibu'], st:[['西武秩父',5]] },
  { ja:'横瀬町役場', en:'Yokoze Town Hall', kana:'よこぜまちやくば', alias:['横瀬町庁舎','yokozetownhall'], st:[['横瀬',10]] },
  { ja:'寄居町役場', en:'Yorii Town Hall', kana:'よりいまちやくば', alias:['寄居町庁舎','yoriitownhall'], st:[['寄居',10]] },
  { ja:'鉢形城跡', en:'Hachigata Castle Ruins', kana:'はちがたじょうあと', alias:['鉢形城公園','hachigatacastle'], st:[['鉢形',10]] },
  { ja:'ルミネ立川', en:'LUMINE Tachikawa', kana:'るみねたちかわ', alias:['立川ルミネ','luminetachikawa'], st:[['立川',2]] },
  { ja:'伊勢丹立川店', en:'Isetan Tachikawa', kana:'いせたんたちかわてん', alias:['立川伊勢丹','isetantachikawa'], st:[['立川',4]] },
  { ja:'セレオ八王子', en:'CELEO Hachioji', kana:'せれおはちおうじ', alias:['八王子セレオ','celeohachioji'], st:[['八王子',1]] },
  { ja:'小田急百貨店町田店', en:'Odakyu Department Store Machida', kana:'おだきゅうひゃっかてんまちだてん', alias:['小田急町田','odakyumachida'], st:[['町田',1]] },
  { ja:'町田東急ツインズ', en:'Machida Tokyu Twins', kana:'まちだとうきゅうついんず', alias:['東急ツインズ町田','machidatokyutwins'], st:[['町田',3]] },
  { ja:'三井アウトレットパーク多摩南大沢', en:'Mitsui Outlet Park Tama Minami-Osawa', kana:'みついあうとれっとぱーくたまみなみおおさわ', alias:['南大沢アウトレット','minamiosawaoutlet'], st:[['南大沢',2]] },
  { ja:'調布パルコ', en:'Chofu PARCO', kana:'ちょうふぱるこ', alias:['パルコ調布','chofuparco'], st:[['調布',1]] },
  { ja:'ミッテン府中', en:'mitten Fuchu', kana:'みってんふちゅう', alias:['府中ミッテン','mittenfuchu'], st:[['府中',1]] },
  { ja:'アトレ吉祥寺', en:'atre Kichijoji', kana:'あとれきちじょうじ', alias:['吉祥寺アトレ','atrekichijoji'], st:[['吉祥寺',1]] },
  { ja:'東急百貨店吉祥寺店', en:'Tokyu Department Store Kichijoji', kana:'とうきゅうひゃっかてんきちじょうじてん', alias:['吉祥寺東急','tokyukichijoji'], st:[['吉祥寺',3]] },
  { ja:'ココリア多摩センター', en:'Cocolia Tama Center', kana:'ここりあたませんたー', alias:['多摩センターココリア','cocoliatamacenter'], st:[['多摩センター',2]] },
  { ja:'京王聖蹟桜ヶ丘ショッピングセンター', en:'Keio Seiseki-Sakuragaoka Shopping Center', kana:'けいおうせいせきさくらがおかしょっぴんぐせんたー', alias:['せいせき','seiseki'], st:[['聖蹟桜ヶ丘',1]] },
  { ja:'キラリナ京王吉祥寺', en:'Kirarina Keio Kichijoji', kana:'きらりなけいおうきちじょうじ', alias:['キラリナ吉祥寺','kirarinakichijoji'], st:[['吉祥寺',1]] },
  { ja:'ソコラ武蔵小金井クロス', en:'SOCOLA Musashi-Koganei Cross', kana:'そこらむさしこがねいくろす', alias:['ソコラ武蔵小金井','socolamusashikoganei'], st:[['武蔵小金井',3]] },
  { ja:'シネマシティ立川', en:'Cinema City Tachikawa', kana:'しねましていたちかわ', alias:['立川シネマシティ','cinemacitytachikawa'], st:[['立川',5]] },
  { ja:'TOHOシネマズ府中', en:'TOHO Cinemas Fuchu', kana:'とうほうしねまずふちゅう', alias:['府中TOHOシネマズ','tohocinemasfuchu'], st:[['府中',1]] },
  { ja:'TOHOシネマズ南大沢', en:'TOHO Cinemas Minami-Osawa', kana:'とうほうしねまずみなみおおさわ', alias:['南大沢TOHOシネマズ','tohocinemasminamiosawa'], st:[['南大沢',3]] },
  { ja:'イオンシネマ多摩センター', en:'AEON Cinema Tama Center', kana:'いおんしねまたませんたー', alias:['多摩センターイオンシネマ','aeoncinematamacenter'], st:[['多摩センター',5]] },
  { ja:'深大寺', en:'Jindaiji Temple', kana:'じんだいじ', alias:['深大寺そば','jindaiji'], st:[['つつじヶ丘',20]] },
  { ja:'武蔵国分寺', en:'Musashi Kokubunji Temple', kana:'むさしこくぶんじ', alias:['国分寺薬師堂','musashikokubunji'], st:[['西国分寺',10]] },
  { ja:'子安神社（八王子）', en:'Koyasu Shrine Hachioji', kana:'こやすじんじゃはちおうじ', alias:['八王子子安神社','koyasujinjahachioji'], st:[['八王子',5]] },
  { ja:'日野八坂神社', en:'Hino Yasaka Shrine', kana:'ひのやさかじんじゃ', alias:['八坂神社日野','hinoyasakajinja'], st:[['日野',5]] },
  { ja:'小野神社（多摩）', en:'Ono Shrine Tama', kana:'おのじんじゃたま', alias:['多摩小野神社','onojinjatama'], st:[['聖蹟桜ヶ丘',10]] },
  { ja:'穴澤天神社', en:'Anazawa Tenjin Shrine', kana:'あなざわてんじんしゃ', alias:['穴沢天神社','anazawatenjin'], st:[['京王よみうりランド',10]] },
  { ja:'エスフォルタアリーナ八王子', en:'Esforta Arena Hachioji', kana:'えすふぉるたありーなはちおうじ', alias:['八王子アリーナ','esfortaarenahachioji'], st:[['狭間',5]] },
  { ja:'アリーナ立川立飛', en:'Arena Tachikawa Tachihi', kana:'ありーなたちかわたちひ', alias:['立川立飛アリーナ','arenatachikawatachihi'], st:[['立飛',3]] },
  { ja:'武蔵野総合体育館', en:'Musashino General Gymnasium', kana:'むさしのそうごうたいいくかん', alias:['武蔵野体育館','musashinogymnasium'], st:[['三鷹',15]] },
  { ja:'立川市中央図書館', en:'Tachikawa City Central Library', kana:'たちかわしちゅうおうとしょかん', alias:['立川中央図書館','tachikawacentrallibrary'], st:[['立川',3]] },
  { ja:'たましんRISURUホール', en:'Tamashin RISURU Hall', kana:'たましんりするほーる', alias:['立川市市民会館','risuruhall'], st:[['西国立',5]] },
  { ja:'府中の森芸術劇場', en:'Fuchu-no-Mori Arts Theatre', kana:'ふちゅうのもりげいじゅつげきじょう', alias:['府中芸術劇場','fuchunomori'], st:[['東府中',10]] },
  { ja:'調布市グリーンホール', en:'Chofu City Green Hall', kana:'ちょうふしぐりーんほーる', alias:['調布グリーンホール','chofugreenhall'], st:[['調布',3]] },
  { ja:'町田市民ホール', en:'Machida Civic Hall', kana:'まちだしみんほーる', alias:['町田ホール','machidacivichall'], st:[['町田',7]] },
  { ja:'小金井宮地楽器ホール', en:'Koganei Miyajigakki Hall', kana:'こがねいみやじがっきほーる', alias:['宮地楽器ホール','miyajigakkihall'], st:[['武蔵小金井',1]] },
  { ja:'ホテル日航立川 東京', en:'Hotel Nikko Tachikawa Tokyo', kana:'ほてるにっこうたちかわとうきょう', alias:['日航立川','hotelnikkotachikawa'], st:[['立川',5]] },
  { ja:'京王プラザホテル八王子', en:'Keio Plaza Hotel Hachioji', kana:'けいおうぷらざほてるはちおうじ', alias:['八王子京王プラザ','keioplazahachioji'], st:[['八王子',3]] },
  { ja:'レンブラントホテル東京町田', en:'Rembrandt Hotel Tokyo Machida', kana:'れんぶらんとほてるとうきょうまちだ', alias:['町田レンブラントホテル','rembrandthotelmachida'], st:[['町田',10]] },
  { ja:'奥多摩温泉もえぎの湯', en:'Okutama Onsen Moegi-no-Yu', kana:'おくたまおんせんもえぎのゆ', alias:['もえぎの湯','moeginoyu'], st:[['奥多摩',10]] },
  { ja:'河辺温泉梅の湯', en:'Kabe Onsen Ume-no-Yu', kana:'かべおんせんうめのゆ', alias:['梅の湯河辺','umenoyu'], st:[['河辺',5]] },
  { ja:'芹ヶ谷公園', en:'Serigaya Park', kana:'せりがやこうえん', alias:['町田芹ヶ谷公園','serigayapark'], st:[['町田',10]] },
  { ja:'長池公園（八王子）', en:'Nagaike Park Hachioji', kana:'ながいけこうえんはちおうじ', alias:['八王子長池公園','nagaikepark'], st:[['南大沢',15]] },
  { ja:'釜の淵公園', en:'Kamanofuchi Park', kana:'かまのふちこうえん', alias:['青梅釜の淵公園','kamanofuchipark'], st:[['青梅',10]] },
  { ja:'多摩中央公園', en:'Tama Central Park', kana:'たまちゅうおうこうえん', alias:['多摩センター中央公園','tamacentralpark'], st:[['多摩センター',5]] },
  { ja:'東京学芸大学', en:'Tokyo Gakugei University', kana:'とうきょうがくげいだいがく', alias:['学芸大','gakugeiuniversity'], st:[['武蔵小金井',15]] },
  { ja:'東京農工大学府中キャンパス', en:'Tokyo University of Agriculture and Technology Fuchu Campus', kana:'とうきょうのうこうだいがくふちゅうきゃんぱす', alias:['農工大府中','tuatfuchu'], st:[['府中本町',10]] },
  { ja:'津田塾大学', en:'Tsuda University', kana:'つだじゅくだいがく', alias:['津田塾','tsudauniversity'], st:[['鷹の台',10]] },
  { ja:'亜細亜大学', en:'Asia University', kana:'あじあだいがく', alias:['亜大','asiauniversity'], st:[['武蔵境',15]] },
  { ja:'白百合女子大学', en:'Shirayuri University', kana:'しらゆりじょしだいがく', alias:['白百合女子大','shirayuriuniversity'], st:[['仙川',10]] },
  { ja:'桐朋学園大学', en:'Toho Gakuen School of Music', kana:'とうほうがくえんだいがく', alias:['桐朋学園','tohogakuen'], st:[['仙川',5]] },
  { ja:'東京都立多摩総合医療センター', en:'Tokyo Metropolitan Tama Medical Center', kana:'とうきょうとりつたまそうごういりょうせんたー', alias:['多摩総合医療センター','tamamedicalcenter'], st:[['西国分寺',10]] },
  { ja:'町田市民病院', en:'Machida Municipal Hospital', kana:'まちだしみんびょういん', alias:['町田病院','machidahospital'], st:[['町田',10]] },
  { ja:'青梅市立総合病院', en:'Ome Municipal General Hospital', kana:'おうめしりつそうごうびょういん', alias:['青梅総合病院','omehospital'], st:[['東青梅',5]] },
  { ja:'立川市役所', en:'Tachikawa City Hall', kana:'たちかわしやくしょ', alias:['立川役所','tachikawacityhall'], st:[['立川',15]] },
  { ja:'八王子市役所', en:'Hachioji City Hall', kana:'はちおうじしやくしょ', alias:['八王子役所','hachiojicityhall'], st:[['八王子',20]] },
  { ja:'三鷹市役所', en:'Mitaka City Hall', kana:'みたかしやくしょ', alias:['三鷹役所','mitakacityhall'], st:[['三鷹',15]] },
  { ja:'調布市役所', en:'Chofu City Hall', kana:'ちょうふしやくしょ', alias:['調布役所','chofucityhall'], st:[['調布',5]] },
  { ja:'西東京市役所', en:'Nishitokyo City Hall', kana:'にしとうきょうしやくしょ', alias:['西東京役所','nishitokyocityhall'], st:[['田無',10]] },
  { ja:'横浜髙島屋', en:'Yokohama Takashimaya', kana:'よこはまたかしまや', alias:['横浜高島屋','yokohamatakashimaya'], st:[['横浜',1]] },
  { ja:'そごう横浜店', en:'Sogo Yokohama', kana:'そごうよこはまてん', alias:['横浜そごう','sogoyokohama'], st:[['横浜',3]] },
  { ja:'横浜ベイクォーター', en:'Yokohama Bay Quarter', kana:'よこはまべいくぉーたー', alias:['ベイクォーター','bayquarter'], st:[['横浜',5]] },
  { ja:'MARK IS みなとみらい', en:'MARK IS Minatomirai', kana:'まーくいずみなとみらい', alias:['マークイズみなとみらい','markisminatomirai'], st:[['みなとみらい',1]] },
  { ja:'たまプラーザ テラス', en:'Tama Plaza Terrace', kana:'たまぷらーざてらす', alias:['たまプラーザテラス','tamaplazaterrace'], st:[['たまプラーザ',1]] },
  { ja:'ららぽーと横浜', en:'LaLaport Yokohama', kana:'ららぽーとよこはま', alias:['横浜ららぽーと','lalaportyokohama'], st:[['鴨居',7]] },
  { ja:'新百合ヶ丘エルミロード', en:'Shin-Yurigaoka L-MYLORD', kana:'しんゆりがおかえるみろーど', alias:['エルミロード','lmylord'], st:[['新百合ヶ丘',1]] },
  { ja:'川崎アゼリア', en:'Kawasaki Azalea', kana:'かわさきあぜりあ', alias:['アゼリア川崎','kawasakiazalea'], st:[['川崎',1]] },
  { ja:'ラ チッタデッラ', en:'La Cittadella', kana:'らちったでっら', alias:['チッタデッラ','lacittadella'], st:[['川崎',5]] },
  { ja:'アリオ橋本', en:'Ario Hashimoto', kana:'ありおはしもと', alias:['橋本アリオ','ariohashimoto'], st:[['橋本',5]] },
  { ja:'ビナウォーク', en:'ViNAWALK', kana:'びなうぉーく', alias:['海老名ビナウォーク','vinawalk'], st:[['海老名',3]] },
  { ja:'ミナカ小田原', en:'Minaka Odawara', kana:'みなかおだわら', alias:['小田原ミナカ','minakaodawara'], st:[['小田原',1]] },
  { ja:'京急百貨店', en:'Keikyu Department Store', kana:'けいきゅうひゃっかてん', alias:['上大岡京急百貨店','keikyudepartmentstore'], st:[['上大岡',1]] },
  { ja:'大船ルミネウィング', en:'Ofuna LUMINE Wing', kana:'おおふなるみねうぃんぐ', alias:['ルミネ大船','ofunalumine'], st:[['大船',1]] },
  { ja:'Kアリーナ横浜', en:'K Arena Yokohama', kana:'けーありーなよこはま', alias:['Kアリーナ','karenayokohama'], st:[['新高島',5],['横浜',10]] },
  { ja:'ぴあアリーナMM', en:'Pia Arena MM', kana:'ぴあありーなえむえむ', alias:['ぴあアリーナ','piaarenamm'], st:[['みなとみらい',7]] },
  { ja:'横浜BUNTAI', en:'Yokohama BUNTAI', kana:'よこはまぶんたい', alias:['BUNTAI','yokohamabuntai'], st:[['関内',5]] },
  { ja:'クラブチッタ', en:'CLUB CITTA', kana:'くらぶちった', alias:['川崎クラブチッタ','clubcitta'], st:[['川崎',5]] },
  { ja:'横浜ブルク13', en:'Yokohama Burg 13', kana:'よこはまぶるくじゅうさん', alias:['ブルク13','yokohamaburg13'], st:[['桜木町',2]] },
  { ja:'109シネマズ湘南', en:'109 Cinemas Shonan', kana:'いちまるきゅうしねまずしょうなん', alias:['湘南109シネマズ','109cinemasshonan'], st:[['辻堂',5]] },
  { ja:'瀬戸神社', en:'Seto Shrine', kana:'せとじんじゃ', alias:['金沢八景瀬戸神社','setojinja'], st:[['金沢八景',3]] },
  { ja:'稲毛神社', en:'Inage Shrine', kana:'いなげじんじゃ', alias:['川崎稲毛神社','inagejinja'], st:[['川崎',10]] },
  { ja:'浄智寺', en:'Jochiji Temple', kana:'じょうちじ', alias:['北鎌倉浄智寺','jochiji'], st:[['北鎌倉',10]] },
  { ja:'東慶寺', en:'Tokeiji Temple', kana:'とうけいじ', alias:['北鎌倉東慶寺','tokeiji'], st:[['北鎌倉',5]] },
  { ja:'本覚寺', en:'Hongakuji Temple', kana:'ほんがくじ', alias:['鎌倉本覚寺','hongakuji'], st:[['鎌倉',3]] },
  { ja:'遊行寺', en:'Yugyoji Temple', kana:'ゆぎょうじ', alias:['藤沢遊行寺','yugyoji'], st:[['藤沢',15]] },
  { ja:'平塚八幡宮', en:'Hiratsuka Hachimangu Shrine', kana:'ひらつかはちまんぐう', alias:['平塚八幡','hiratsukahachimangu'], st:[['平塚',10]] },
  { ja:'横浜国際プール', en:'Yokohama International Pool', kana:'よこはまこくさいぷーる', alias:['国際プール横浜','yokohamainternationalpool'], st:[['北山田',5]] },
  { ja:'川崎市とどろきアリーナ', en:'Kawasaki Todoroki Arena', kana:'かわさきしとどろきありーな', alias:['とどろきアリーナ','todorokiarena'], st:[['武蔵小杉',10]] },
  { ja:'横浜武道館', en:'Yokohama Budokan', kana:'よこはまぶどうかん', alias:['関内横浜武道館','yokohamabudokan'], st:[['関内',5]] },
  { ja:'横浜みなとみらいホール', en:'Yokohama Minato Mirai Hall', kana:'よこはまみなとみらいほーる', alias:['みなとみらいホール','minatomiraihall'], st:[['みなとみらい',3]] },
  { ja:'横浜市中央図書館', en:'Yokohama City Central Library', kana:'よこはましちゅうおうとしょかん', alias:['横浜中央図書館','yokohamacentrallibrary'], st:[['日ノ出町',5]] },
  { ja:'大和市文化創造拠点シリウス', en:'Yamato Sirius', kana:'やまとしぶんかそうぞうきょてんしりうす', alias:['シリウス大和','yamatosirius'], st:[['大和',3]] },
  { ja:'海老名市立中央図書館', en:'Ebina City Central Library', kana:'えびなしりつちゅうおうとしょかん', alias:['海老名中央図書館','ebinacentrallibrary'], st:[['海老名',5]] },
  { ja:'横浜ベイホテル東急', en:'Yokohama Bay Hotel Tokyu', kana:'よこはまべいほてるとうきゅう', alias:['ベイホテル東急','bayhoteltokyu'], st:[['みなとみらい',2]] },
  { ja:'ホテルニューグランド', en:'Hotel New Grand', kana:'ほてるにゅーぐらんど', alias:['ニューグランド横浜','hotelnewgrand'], st:[['元町・中華街',3]] },
  { ja:'新横浜プリンスホテル', en:'Shin Yokohama Prince Hotel', kana:'しんよこはまぷりんすほてる', alias:['新横浜プリンス','shinyokohamaprincehotel'], st:[['新横浜',2]] },
  { ja:'綱島源泉湯けむりの庄', en:'Tsunashima Yukemuri-no-Sho', kana:'つなしまげんせんゆけむりのしょう', alias:['綱島湯けむりの庄','tsunashimayukemuri'], st:[['綱島',5]] },
  { ja:'江の島アイランドスパ', en:'Enoshima Island Spa', kana:'えのしまあいらんどすぱ', alias:['アイランドスパ江の島','enoshimaislandspa'], st:[['片瀬江ノ島',5]] },
  { ja:'小田原お堀端万葉の湯', en:'Odawara Manyo-no-Yu', kana:'おだわらおほりばたまんようのゆ', alias:['万葉の湯小田原','manyonoyuodawara'], st:[['小田原',5]] },
  { ja:'野毛山公園', en:'Nogeyama Park', kana:'のげやまこうえん', alias:['横浜野毛山公園','nogeyamapark'], st:[['桜木町',10]] },
  { ja:'新横浜公園', en:'Shin-Yokohama Park', kana:'しんよこはまこうえん', alias:['鶴見川多目的遊水地','shinyokohamapark'], st:[['小机',10]] },
  { ja:'横浜市こどもの国', en:'Kodomo-no-Kuni Yokohama', kana:'よこはましこどものくに', alias:['こどもの国横浜','kodomonokuni'], st:[['こどもの国',5]] },
  { ja:'海の公園', en:'Umi-no-Koen Park', kana:'うみのこうえん', alias:['横浜海の公園','uminokoen'], st:[['海の公園柴口',2]] },
  { ja:'慶應義塾大学日吉キャンパス', en:'Keio University Hiyoshi Campus', kana:'けいおうぎじゅくだいがくひよしきゃんぱす', alias:['慶應日吉','keiohiyoshi'], st:[['日吉',3]] },
  { ja:'フェリス女学院大学', en:'Ferris University', kana:'ふぇりすじょがくいんだいがく', alias:['フェリス女学院','ferrisuniversity'], st:[['緑園都市',5]] },
  { ja:'麻布大学', en:'Azabu University', kana:'あざぶだいがく', alias:['麻布大','azabuuniversity'], st:[['矢部',5]] },
  { ja:'日本大学生物資源科学部', en:'Nihon University College of Bioresource Sciences', kana:'にほんだいがくせいぶつしげんかがくぶ', alias:['日大生物資源','nihonbioresource'], st:[['六会日大前',5]] },
  { ja:'横浜市立市民病院', en:'Yokohama Municipal Citizen Hospital', kana:'よこはましりつしみんびょういん', alias:['横浜市民病院','yokohamacitizenhospital'], st:[['三ツ沢上町',5]] },
  { ja:'昭和大学藤が丘病院', en:'Showa University Fujigaoka Hospital', kana:'しょうわだいがくふじがおかびょういん', alias:['藤が丘病院','fujigaokahospital'], st:[['藤が丘',5]] },
  { ja:'藤沢市民病院', en:'Fujisawa City Hospital', kana:'ふじさわしみんびょういん', alias:['藤沢病院','fujisawahospital'], st:[['藤沢本町',10]] },
  { ja:'海老名総合病院', en:'Ebina General Hospital', kana:'えびなそうごうびょういん', alias:['海老名病院','ebinahospital'], st:[['海老名',10]] },
  { ja:'横須賀市役所', en:'Yokosuka City Hall', kana:'よこすかしやくしょ', alias:['横須賀役所','yokosukacityhall'], st:[['横須賀中央',5]] },
  { ja:'平塚市役所', en:'Hiratsuka City Hall', kana:'ひらつかしやくしょ', alias:['平塚役所','hiratsukacityhall'], st:[['平塚',10]] },
  { ja:'大和市役所', en:'Yamato City Hall', kana:'やまとしやくしょ', alias:['大和役所','yamatocityhall'], st:[['大和',10]] },
  { ja:'逗子市役所', en:'Zushi City Hall', kana:'ずししやくしょ', alias:['逗子役所','zushicityhall'], st:[['逗子',5]] },
  { ja:'千代田区役所', en:'Chiyoda Ward Office', kana:'ちよだくやくしょ', alias:['千代田区本庁舎','chiyodawardoffice'], st:[['九段下',5]] },
  { ja:'中央区役所', en:'Chuo Ward Office', kana:'ちゅうおうくやくしょ', alias:['中央区本庁舎','chuowardoffice'], st:[['新富町',5]] },
  { ja:'新宿区役所', en:'Shinjuku Ward Office', kana:'しんじゅくくやくしょ', alias:['新宿区本庁舎','shinjukuwardoffice'], st:[['新宿',6]] },
  { ja:'台東区役所', en:'Taito Ward Office', kana:'たいとうくやくしょ', alias:['台東区本庁舎','taitowardoffice'], st:[['上野',6]] },
  { ja:'墨田区役所', en:'Sumida Ward Office', kana:'すみだくやくしょ', alias:['墨田区本庁舎','sumidawardoffice'], st:[['本所吾妻橋',5]] },
  { ja:'品川区役所', en:'Shinagawa Ward Office', kana:'しながわくやくしょ', alias:['品川区本庁舎','shinagawawardoffice'], st:[['大井町',8]] },
  { ja:'目黒区役所', en:'Meguro Ward Office', kana:'めぐろくやくしょ', alias:['目黒区本庁舎','megurowardoffice'], st:[['中目黒',5]] },
  { ja:'中野区役所', en:'Nakano Ward Office', kana:'なかのくやくしょ', alias:['中野区本庁舎','nakanowardoffice'], st:[['中野',6]] },
  { ja:'北区役所', en:'Kita Ward Office', kana:'きたくやくしょ', alias:['北区本庁舎','kitawardoffice'], st:[['王子',5]] },
  { ja:'荒川区役所', en:'Arakawa Ward Office', kana:'あらかわくやくしょ', alias:['荒川区本庁舎','arakawawardoffice'], st:[['荒川区役所前',2]] },
  { ja:'練馬区役所', en:'Nerima Ward Office', kana:'ねりまくやくしょ', alias:['練馬区本庁舎','nerimawardoffice'], st:[['練馬',7]] },
  { ja:'足立区役所', en:'Adachi Ward Office', kana:'あだちくやくしょ', alias:['足立区本庁舎','adachiwardoffice'], st:[['梅島',12]] },
  { ja:'葛飾区役所', en:'Katsushika Ward Office', kana:'かつしかくやくしょ', alias:['葛飾区本庁舎','katsushikawardoffice'], st:[['京成立石',8]] },
  { ja:'江戸川区役所', en:'Edogawa Ward Office', kana:'えどがわくやくしょ', alias:['江戸川区本庁舎','edogawawardoffice'], st:[['新小岩',15]] },
  { ja:'GINZA SIX', en:'GINZA SIX', kana:'ぎんざしっくす', alias:['ギンザシックス','ginzasix'], st:[['銀座',3]] },
  { ja:'表参道ヒルズ', en:'Omotesando Hills', kana:'おもてさんどうひるず', alias:['ヒルズ表参道','omotesandohills'], st:[['表参道',2]] },
  { ja:'ラフォーレ原宿', en:'Laforet Harajuku', kana:'らふぉーれはらじゅく', alias:['ラフォーレ','laforetharajuku'], st:[['原宿',5]] },
  { ja:'東急プラザ表参道原宿', en:'Tokyu Plaza Omotesando Harakado', kana:'とうきゅうぷらざおもてさんどうはらじゅく', alias:['ハラカド','harakado'], st:[['明治神宮前〈原宿〉',2]] },
  { ja:'渋谷109', en:'SHIBUYA109', kana:'しぶやいちまるきゅう', alias:['109','shibuya109'], st:[['渋谷',3]] },
  { ja:'渋谷パルコ', en:'Shibuya PARCO', kana:'しぶやぱるこ', alias:['パルコ','shibuyaparco'], st:[['渋谷',5]] },
  { ja:'渋谷ヒカリエ', en:'Shibuya Hikarie', kana:'しぶやひかりえ', alias:['ヒカリエ','shibuyahikarie'], st:[['渋谷',2]] },
  { ja:'ルミネ新宿', en:'LUMINE Shinjuku', kana:'るみねしんじゅく', alias:['新宿ルミネ','lumineshinjuku'], st:[['新宿',2]] },
  { ja:'タカシマヤタイムズスクエア', en:'Takashimaya Times Square', kana:'たかしまやたいむずすくえあ', alias:['新宿高島屋','takashimayatimesquare'], st:[['新宿',5]] },
  { ja:'西武池袋本店', en:'Seibu Ikebukuro Main Store', kana:'せいぶいけぶくろほんてん', alias:['池袋西武','seibuikebukuro'], st:[['池袋',2]] },
  { ja:'松坂屋上野店', en:'Matsuzakaya Ueno Store', kana:'まつざかやうえのてん', alias:['上野松坂屋','matsuzakayaueno'], st:[['上野広小路',2]] },
  { ja:'東京ソラマチ', en:'Tokyo Solamachi', kana:'とうきょうそらまち', alias:['ソラマチ','tokyosolamachi'], st:[['押上〈スカイツリー前〉',2]] },
  { ja:'オリナス錦糸町', en:'OLINAS Kinshicho', kana:'おりなすきんしちょう', alias:['オリナス','olinas'], st:[['錦糸町',3]] },
  { ja:'ららぽーと豊洲', en:'LaLaport Toyosu', kana:'ららぽーととよす', alias:['アーバンドックららぽーと豊洲','lalaporttoyosu'], st:[['豊洲',3]] },
  { ja:'アクアシティお台場', en:'AQUA CiTY Odaiba', kana:'あくあしてぃおだいば', alias:['アクアシティ','aquacityodaiba'], st:[['台場',2]] },
  { ja:'KITTE丸の内', en:'KITTE Marunouchi', kana:'きってまるのうち', alias:['KITTE','kittemarunouchi'], st:[['東京',2]] },
  { ja:'コレド室町', en:'COREDO Muromachi', kana:'これどむろまち', alias:['コレド','coredomuromachi'], st:[['三越前',2]] },
  { ja:'日本橋髙島屋S.C.', en:'Nihombashi Takashimaya S.C.', kana:'にほんばしたかしまや', alias:['日本橋高島屋','nihombashitakashimaya'], st:[['日本橋',2]] },
  { ja:'アリオ亀有', en:'Ario Kameari', kana:'ありおかめあり', alias:['亀有アリオ','ariokameari'], st:[['亀有',5]] },
  { ja:'グランデュオ蒲田', en:'Granduo Kamata', kana:'ぐらんでゅおかまた', alias:['グランデュオ','granduokamata'], st:[['蒲田',1]] },
  { ja:'ルミネ北千住', en:'LUMINE Kitasenju', kana:'るみねきたせんじゅ', alias:['北千住ルミネ','luminekitasenju'], st:[['北千住',1]] },
  { ja:'玉川高島屋S・C', en:'Tamagawa Takashimaya S.C.', kana:'たまがわたかしまや', alias:['玉川高島屋','tamagawatakashimaya'], st:[['二子玉川',2]] },
  { ja:'ヨドバシAkiba', en:'Yodobashi Akiba', kana:'よどばしあきば', alias:['ヨドバシカメラAkiba','yodobashiakiba'], st:[['秋葉原',1]] },
  { ja:'光が丘IMA', en:'Hikarigaoka IMA', kana:'ひかりがおかいま', alias:['IMA','hikarigaokaima'], st:[['光が丘',3]] },
  { ja:'成城コルティ', en:'Seijo Corty', kana:'せいじょうこるてぃ', alias:['コルティ成城','seijocorty'], st:[['成城学園前',1]] },
  { ja:'経堂コルティ', en:'Kyodo Corty', kana:'きょうどうこるてぃ', alias:['コルティ経堂','kyodocorty'], st:[['経堂',1]] },
  { ja:'代々木八幡宮', en:'Yoyogi Hachimangu Shrine', kana:'よよぎはちまんぐう', alias:['代々木八幡','yoyogihachimangu'], st:[['代々木八幡',5]] },
  { ja:'赤坂氷川神社', en:'Akasaka Hikawa Shrine', kana:'あかさかひかわじんじゃ', alias:['赤坂氷川','akasakahikawajinja'], st:[['赤坂',8]] },
  { ja:'乃木神社', en:'Nogi Shrine', kana:'のぎじんじゃ', alias:['乃木坂乃木神社','nogijinja'], st:[['乃木坂',1]] },
  { ja:'芝大神宮', en:'Shiba Daijingu Shrine', kana:'しばだいじんぐう', alias:['芝神明','shibadaijingu'], st:[['大門',5]] },
  { ja:'烏森神社', en:'Karasumori Shrine', kana:'からすもりじんじゃ', alias:['新橋烏森神社','karasumorijinja'], st:[['新橋',3]] },
  { ja:'上野東照宮', en:'Ueno Toshogu Shrine', kana:'うえのとうしょうぐう', alias:['上野公園東照宮','uenotoshogu'], st:[['上野',10]] },
  { ja:'浅草神社', en:'Asakusa Shrine', kana:'あさくさじんじゃ', alias:['三社様','asakusajinja'], st:[['浅草',7]] },
  { ja:'深川不動堂', en:'Fukagawa Fudodo Temple', kana:'ふかがわふどうどう', alias:['深川不動','fukagawafudodo'], st:[['門前仲町',2]] },
  { ja:'泉岳寺', en:'Sengakuji Temple', kana:'せんがくじ', alias:['赤穂義士墓所','sengakuji'], st:[['泉岳寺',2]] },
  { ja:'品川神社', en:'Shinagawa Shrine', kana:'しながわじんじゃ', alias:['品川大明神','shinagawajinja'], st:[['新馬場',1]] },
  { ja:'目黒不動尊（瀧泉寺）', en:'Meguro Fudo Ryusenji Temple', kana:'めぐろふどうそんりゅうせんじ', alias:['目黒不動','megurofudo'], st:[['不動前',6]] },
  { ja:'大宮八幡宮', en:'Omiya Hachimangu Shrine', kana:'おおみやはちまんぐう', alias:['杉並大宮八幡','omiyahachimangu'], st:[['西永福',7]] },
  { ja:'王子神社', en:'Oji Shrine', kana:'おうじじんじゃ', alias:['王子権現','ojijinja'], st:[['王子',4]] },
  { ja:'原宿竹下通り', en:'Harajuku Takeshita Street', kana:'はらじゅくたけしたどおり', alias:['竹下通り','takeshitadori'], st:[['原宿',1]] },
  { ja:'渋谷センター街', en:'Shibuya Center Gai', kana:'しぶやせんたーがい', alias:['センター街','shibuyacentergai'], st:[['渋谷',2]] },
  { ja:'麻布十番商店街', en:'Azabu-Juban Shopping Street', kana:'あざぶじゅうばんしょうてんがい', alias:['麻布十番商店会','azabujubanshotengai'], st:[['麻布十番',2]] },
  { ja:'武蔵小山パルム商店街', en:'Musashi-Koyama Palm Shopping Street', kana:'むさしこやまぱるむしょうてんがい', alias:['パルム商店街','musashikoyamapalm'], st:[['武蔵小山',1]] },
  { ja:'十条銀座商店街', en:'Jujo Ginza Shopping Street', kana:'じゅうじょうぎんざしょうてんがい', alias:['十条銀座','jujoginzashotengai'], st:[['十条',2]] },
  { ja:'月島もんじゃストリート', en:'Tsukishima Monja Street', kana:'つきしまもんじゃすとりーと', alias:['もんじゃストリート','tsukishimamonja'], st:[['月島',4]] },
  { ja:'TOHOシネマズ新宿', en:'TOHO Cinemas Shinjuku', kana:'とうほうしねまずしんじゅく', alias:['新宿TOHOシネマズ','tohocinemasshinjuku'], st:[['新宿',5]] },
  { ja:'TOHOシネマズ日比谷', en:'TOHO Cinemas Hibiya', kana:'とうほうしねまずひびや', alias:['日比谷TOHOシネマズ','tohocinemashibiya'], st:[['日比谷',2]] },
  { ja:'グランドシネマサンシャイン池袋', en:'Grand Cinema Sunshine Ikebukuro', kana:'ぐらんどしねまさんしゃいんいけぶくろ', alias:['グランドシネマサンシャイン','grandcinemasunshine'], st:[['池袋',8]] },
  { ja:'新宿バルト9', en:'Shinjuku Wald 9', kana:'しんじゅくばるときゅう', alias:['バルト9','shinjukuwald9'], st:[['新宿三丁目',2]] },
  { ja:'109シネマズ二子玉川', en:'109 Cinemas Futako-Tamagawa', kana:'いちまるきゅうしねまずふたこたまがわ', alias:['109シネマズ','109cinemasfutakotamagawa'], st:[['二子玉川',2]] },
  { ja:'Zepp Haneda（TOKYO）', en:'Zepp Haneda Tokyo', kana:'ぜっぷはねだ', alias:['Zepp羽田','zepphaneda'], st:[['天空橋',5]] },
  { ja:'豊洲PIT', en:'Toyosu PIT', kana:'とよすぴっと', alias:['豊洲ピット','toyosupit'], st:[['新豊洲',3]] },
  { ja:'東京ガーデンシアター', en:'Tokyo Garden Theater', kana:'とうきょうがーでんしあたー', alias:['ガーデンシアター有明','tokyogardentheater'], st:[['有明',4]] },
  { ja:'LIQUIDROOM', en:'LIQUIDROOM Ebisu', kana:'りきっどるーむ', alias:['恵比寿リキッドルーム','liquidroom'], st:[['恵比寿',3]] },
  { ja:'後楽園ホール', en:'Korakuen Hall', kana:'こうらくえんほーる', alias:['格闘技の聖地','korakuenhall'], st:[['水道橋',2]] },
  { ja:'有明コロシアム', en:'Ariake Colosseum', kana:'ありあけころしあむ', alias:['有明テニスコロシアム','ariakecolosseum'], st:[['有明テニスの森',8]] },
  { ja:'東京アクアティクスセンター', en:'Tokyo Aquatics Centre', kana:'とうきょうあくあてぃくすせんたー', alias:['アクアティクスセンター','tokyoaquaticscentre'], st:[['辰巳',10]] },
  { ja:'東京武道館', en:'Tokyo Budokan', kana:'とうきょうぶどうかん', alias:['綾瀬武道館','tokyobudokan'], st:[['綾瀬',5]] },
  { ja:'ボートレース江戸川', en:'Boat Race Edogawa', kana:'ぼーとれーすえどがわ', alias:['江戸川競艇場','boatraceedogawa'], st:[['船堀',15]] },
  { ja:'夢の島競技場', en:'Yumenoshima Stadium', kana:'ゆめのしまきょうぎじょう', alias:['江東区夢の島競技場','yumenoshimastadium'], st:[['新木場',10]] },
  { ja:'国立国会図書館', en:'National Diet Library', kana:'こくりつこっかいとしょかん', alias:['国会図書館','ndl'], st:[['永田町',5]] },
  { ja:'東京都立中央図書館', en:'Tokyo Metropolitan Central Library', kana:'とうきょうとりつちゅうおうとしょかん', alias:['都立中央図書館','metropolitanlibrary'], st:[['広尾',8]] },
  { ja:'国際子ども図書館', en:'International Library of Childrens Literature', kana:'こくさいこどもとしょかん', alias:['子ども図書館','internationalchildrenslibrary'], st:[['上野',10]] },
  { ja:'日比谷図書文化館', en:'Hibiya Library and Museum', kana:'ひびやとしょぶんかかん', alias:['日比谷図書館','hibiyalibrary'], st:[['日比谷',4]] },
  { ja:'ゆいの森あらかわ', en:'Yui no Mori Arakawa', kana:'ゆいのもりあらかわ', alias:['荒川区立中央図書館','yuinomori'], st:[['荒川二丁目',2]] },
  { ja:'世田谷文学館', en:'Setagaya Literary Museum', kana:'せたがやぶんがくかん', alias:['世田谷区立文学館','setagayaliteraturemuseum'], st:[['芦花公園',5]] },
  { ja:'渋谷区立松濤美術館', en:'Shoto Museum of Art', kana:'しぶやくりつしょうとうびじゅつかん', alias:['松濤美術館','shotomuseum'], st:[['神泉',5]] },
  { ja:'根津美術館', en:'Nezu Museum', kana:'ねづびじゅつかん', alias:['南青山根津美術館','nezumuseum'], st:[['表参道',8]] },
  { ja:'深川江戸資料館', en:'Fukagawa Edo Museum', kana:'ふかがわえどしりょうかん', alias:['深川資料館','fukagawaedomuseum'], st:[['清澄白河',3]] },
  { ja:'帝国ホテル東京', en:'Imperial Hotel Tokyo', kana:'ていこくほてるとうきょう', alias:['帝国ホテル','imperialhoteltokyo'], st:[['日比谷',3]] },
  { ja:'ホテルニューオータニ東京', en:'Hotel New Otani Tokyo', kana:'ほてるにゅーおーたにとうきょう', alias:['ニューオータニ','hotelnewotani'], st:[['赤坂見附',3]] },
  { ja:'ホテルオークラ東京', en:'The Okura Tokyo', kana:'ほてるおーくらとうきょう', alias:['オークラ東京','hotelokuratokyo'], st:[['虎ノ門ヒルズ',5]] },
  { ja:'京王プラザホテル', en:'Keio Plaza Hotel Tokyo', kana:'けいおうぷらざほてる', alias:['京王プラザ','keioplazahotel'], st:[['新宿',5]] },
  { ja:'品川プリンスホテル', en:'Shinagawa Prince Hotel', kana:'しながわぷりんすほてる', alias:['品プリ','shinagawaprincehotel'], st:[['品川',2]] },
  { ja:'東京ドームホテル', en:'Tokyo Dome Hotel', kana:'とうきょうどーむほてる', alias:['ドームホテル','tokyodomehotel'], st:[['水道橋',2]] },
  { ja:'グランドニッコー東京台場', en:'Grand Nikko Tokyo Daiba', kana:'ぐらんどにっこーとうきょうだいば', alias:['グランドニッコー台場','grandnikkotokyodaiba'], st:[['台場',1]] },
  { ja:'隅田公園', en:'Sumida Park', kana:'すみだこうえん', alias:['墨田区立隅田公園','sumidapark'], st:[['浅草',5]] },
  { ja:'錦糸公園', en:'Kinshi Park', kana:'きんしこうえん', alias:['墨田区立錦糸公園','kinshipark'], st:[['錦糸町',4]] },
  { ja:'猿江恩賜公園', en:'Sarue Onshi Park', kana:'さるえおんしこうえん', alias:['猿江公園','sarueonshipark'], st:[['住吉',2]] },
  { ja:'夢の島公園', en:'Yumenoshima Park', kana:'ゆめのしまこうえん', alias:['都立夢の島公園','yumenoshimapark'], st:[['新木場',7]] },
  { ja:'羽根木公園', en:'Hanegi Park', kana:'はねぎこうえん', alias:['世田谷区立羽根木公園','hanegipark'], st:[['梅ヶ丘',5]] },
  { ja:'戸山公園', en:'Toyama Park', kana:'とやまこうえん', alias:['都立戸山公園','toyamapark'], st:[['西早稲田',7]] },
  { ja:'洗足池公園', en:'Senzokuike Park', kana:'せんぞくいけこうえん', alias:['大田区立洗足池公園','senzokuikepark'], st:[['洗足池',2]] },
  { ja:'日本大学（駿河台キャンパス）', en:'Nihon University Surugadai Campus', kana:'にほんだいがくするがだいきゃんぱす', alias:['日大','nihonuniversity'], st:[['御茶ノ水',3]] },
  { ja:'芝浦工業大学（豊洲キャンパス）', en:'Shibaura Institute of Technology Toyosu Campus', kana:'しばうらこうぎょうだいがくとよすきゃんぱす', alias:['芝浦工業大学','shibaurainstitute'], st:[['豊洲',7]] },
  { ja:'東京藝術大学（上野キャンパス）', en:'Tokyo University of the Arts Ueno Campus', kana:'とうきょうげいじゅつだいがくうえのきゃんぱす', alias:['藝大','tokyouniversityofthearts'], st:[['上野',10]] },
  { ja:'成城大学', en:'Seijo University', kana:'せいじょうだいがく', alias:['成城大','seijouniversity'], st:[['成城学園前',4]] },
  { ja:'昭和女子大学', en:'Showa Womens University', kana:'しょうわじょしだいがく', alias:['昭和女子大','showawomensuniversity'], st:[['三軒茶屋',7]] },
  { ja:'開成中学校・高等学校', en:'Kaisei Junior and Senior High School', kana:'かいせいちゅうがっこうこうとうがっこう', alias:['開成高校','kaiseihighschool'], st:[['西日暮里',2]] },
  { ja:'都立日比谷高等学校', en:'Hibiya High School', kana:'とりつひびやこうとうがっこう', alias:['日比谷高校','hibiyahighschool'], st:[['半蔵門',5]] },
  { ja:'東京都立駒込病院', en:'Tokyo Metropolitan Komagome Hospital', kana:'とうきょうとりつこまごめびょういん', alias:['駒込病院','komagomehospital'], st:[['駒込',8]] },
  { ja:'国立国際医療研究センター病院', en:'National Center for Global Health and Medicine Hospital', kana:'こくりつこくさいいりょうけんきゅうせんたーびょういん', alias:['国際医療研究センター','ncgmhospital'], st:[['若松河田',5]] },
  { ja:'国立成育医療研究センター', en:'National Center for Child Health and Development', kana:'こくりつせいいくいりょうけんきゅうせんたー', alias:['成育医療センター','ncchd'], st:[['祖師ヶ谷大蔵',10]] },
  { ja:'東京医療センター', en:'National Hospital Organization Tokyo Medical Center', kana:'とうきょういりょうせんたー', alias:['国立病院機構東京医療センター','tokyomedicalcenter'], st:[['駒沢大学',15]] },
  { ja:'日本大学病院', en:'Nihon University Hospital', kana:'にほんだいがくびょういん', alias:['日大病院','nihonuniversityhospital'], st:[['御茶ノ水',5]] },
  { ja:'順天堂大学医学部附属練馬病院', en:'Juntendo University Nerima Hospital', kana:'じゅんてんどうだいがくいがくぶふぞくねりまびょういん', alias:['順天堂練馬病院','juntendonerimahospital'], st:[['練馬高野台',3]] },
];
const lmName = lm => S.lang === 'ja' ? lm.ja : lm.en;
// 入力欄に入る表示名。最寄り駅を併記し、resolveStation() が代表駅に変える。
const lmLabel = lm => S.lang === 'ja' ? `${lm.ja}（${lm.st[0][0]}駅）` : `${lm.en} (${lm.st[0][0]})`;
function findLandmark(v) {
  const s = String(v || '').trim(); if (!s) return null;
  return LANDMARKS.find(lm => s === lm.ja || s === lm.en || s === lmLabel(lm)
    || s === `${lm.ja}（${lm.st[0][0]}駅）` || s === `${lm.en} (${lm.st[0][0]})`
    || (lm.alias || []).includes(s)) || null;
}
function landmarkSuggest(q, limit = 6) {
  q = String(q || '').trim(); if (!q) return [];
  const qh = toHira(q).replace(/[\s・]/g, ''), ql = q.toLowerCase().replace(/[\s・]/g, '');
  const scored = [];
  for (const lm of LANDMARKS) {
    // 代表駅が実データに無いランドマークは出さない
    if (S.net && !S.net.st.has(stNorm(lm.st[0][0]))) continue;
    const keys = [lm.ja, lm.kana, ...(lm.alias || [])].map(x => toHira(x).replace(/[\s・（）()]/g, ''));
    const en = lm.en.toLowerCase().replace(/[\s・]/g, '');
    let score = -1;
    if (keys.some(k => k.startsWith(qh)) || en.startsWith(ql)) score = 0;
    else if (keys.some(k => k.includes(qh)) || (ql.length >= 3 && en.includes(ql))) score = 1;
    if (score >= 0) scored.push([score, LANDMARKS.indexOf(lm), lm]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, limit).map(x => x[2]);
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
  const lm = findLandmark(s); if (lm) return lm.st[0][0];
  return stationEntries().find(e => e.spec && e.name === s)?.spec || s;
}
function stationSuggest(q, limit = 12) {
  q = String(q || '').normalize('NFKC').trim().replace(/駅$/, '');   // 半角数字入力(羽田空港第1…)も全角表記の駅名に当てる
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
  document.querySelectorAll('.stsug').forEach(b => { if (b !== box) b.hidden = true; });
  const lms = landmarkSuggest(input.value).map(lm => ({ kind: 'lm', name: lmLabel(lm), lm }));
  const sts = stationSuggest(input.value).map(e => ({ kind: 'st', ...e }));
  const items = [...lms, ...sts];
  if (!items.length) { closeSug(); return; }
  const row = (e, i) => e.kind === 'lm'
    ? `<button type="button" class="stsug-row lm${i === 0 ? ' on' : ''}" data-stsug="${esc(e.name)}" role="option" aria-selected="${i === 0}"><span class="stsug-name">${esc(lmName(e.lm))}</span><small>${esc(uf('nearestWalk', stName(e.lm.st[0][0]), e.lm.st[0][1]))}</small></button>`
    : `<button type="button" class="stsug-row${i === 0 ? ' on' : ''}" data-stsug="${esc(e.name)}" role="option" aria-selected="${i === 0}"><span class="stsug-name">${esc(stName(e.name))}</span><small>${esc(e.lineIds.slice(0, 3).map(id => LINE_BY_ID[id] ? lname(LINE_BY_ID[id]) : id).join('・'))}${e.lines.length > 3 ? ` ${esc(uf('moreLines', e.lines.length - 3))}` : ''}</small></button>`;
  box.innerHTML = (lms.length ? `<div class="stsug-head">${esc(u('landmark'))}</div>` + lms.map(row).join('') : '')
    + (sts.length ? `<div class="stsug-head">${esc(u('stationAirport'))}</div>` + sts.map((e, j) => row(e, lms.length + j)).join('') : '');
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  sugState = { input, box, items, active: 0 };
}
function pickSug(name) {
  if (!sugState) return;
  const input = sugState.input;
  input.value = name; closeSug(); input.focus();
  if (input.id === 'homeQ') { S.homeStation = name; paintHome(); document.querySelector('.stcard')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  else if (input.id === 'rtFrom') $('#rtTo')?.focus();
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
      <button class="ib rtswap" data-rswap="1" aria-label="${esc(u('swap'))}">${icon('swap')}</button>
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
// ODPT運賃データの既知の誤りの上書き(公式確認済み)。綾瀬⇔北千住は特定運賃
// きっぷ160/IC155(東京メトロ営業のご案内2026-03-14現在)だが、fares.jsonは150/146。
const FARE_OVERRIDE = { 'tm|北千住|綾瀬': [160, 155] };
const farePair = (co, a, b, stations = null) => { if (!a || !b || stNorm(a) === stNorm(b)) return null;
  const m = odptFare?.[co];
  if (m) { const key = [a, b].map(stNorm).sort().join('|');
    const v = FARE_OVERRIDE[`${co}|${key}`] || m.get(key);
    if (v) return { ticket: v[0], ic: v[1] ?? null }; }
  // ODPTに運賃が無い小規模事業者は公式運賃表から構築した自前表で引く(js/smallfares.js)
  return smallFare(co, a, b, stations); };
const fareStationsCache = new WeakMap(); // 運賃表Map -> 駅名Set(メトロ⇔都営の共通駅探索用)
function fareStations(co) { const m = odptFare?.[co]; if (!m) return smallFareStations(co);
  let set = fareStationsCache.get(m);
  if (!set) { set = new Set(); for (const k of m.keys()) k.split('|').forEach(x => set.add(x)); fareStationsCache.set(m, set); }
  return set; }
// 運賃計算の会社グループ。連続する同会社の区間は通し運賃で1つにまとめるが、
// 改札外徒歩連絡(walkBefore)を挟む場合は同じ会社に戻っても改札を出ているので
// グループを切り、初乗りから再計算する(例: JR→徒歩→JR)。
// 同一駅名の乗換・直通境界(walkBeforeなし)は従来どおりまとめる。
function fareGroups(r) {
  if (!r?.segs?.length) return null;
  const groups = [];
  for (const sg of r.segs) { const co = LINE_BY_ID[sg.line]?.co; if (!co) return null;
    const last = groups.at(-1);
    if (last && last.co === co && !sg.walkBefore) { for (const st of sg.stations || []) if (stNorm(last.stations.at(-1) || '') !== stNorm(st)) last.stations.push(st); }
    else groups.push({ co, stations: [...(sg.stations || [])] }); }
  return groups;
}
function fareInfo(r) { // 計算できる場合だけ {ticket, ic, parts, discount}。できなければ null
  const groups = fareGroups(r);
  if (!groups) return null;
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
  // 北総駅⇔印旛以東(成田湯川・空港第2ビル・成田空港)は単純合算でなく通し運賃。
  // 隣り合う北総+京成グループを1つの通し区間に置き換える。
  for (let i = 0; i + 1 < groups.length; i++) {
    const [g1, g2] = [groups[i], groups[i + 1]];
    const pair = [g1.co, g2.co].sort().join();
    if (pair !== 'hokuso,keisei') continue;
    const h = g1.co === 'hokuso' ? g1 : g2, k = g1.co === 'keisei' ? g1 : g2;
    const hEnd = [h.stations[0], h.stations.at(-1)].find(s => stNorm(s) !== '印旛日本医大');
    const kEnd = [k.stations[0], k.stations.at(-1)].find(s => ['成田湯川','空港第2ビル','成田空港'].includes(stNorm(s)));
    if (hEnd && kEnd) {
      const v = hokusoAirportFare(hEnd, kEnd);
      if (v) groups.splice(i, 2, { co: 'keisei', stations: [hEnd, kEnd], presetFare: v });
    }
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
      const v = g.presetFare || farePair(g.co, from, to, g.stations); if (!v) return null;
      parts.push({ co: g.co, from, to, ...v });
    }
  }
  // メトロと都営が隣り合う場合(3社以上でも)は連絡割引70円を1回引く
  let discount = parts.some((p, i) => i && [parts[i - 1].co, p.co].sort().join() === 'tm,toei') ? 70 : 0;
  // 北総・京成2線連絡割引: 新柴又⇔青砥・京成立石・お花茶屋・京成小岩・江戸川・柴又・京成金町は合計20円引き
  // 北総・京成・都営3線連絡割引: 京成押上〜高砂通過で合計30円引き、大町以遠発着は40円引き
  // (北総鉄道公式「乗り継ぎ割引運賃」2027-01-02確認)
  const cos = parts.map(p => p.co);
  const hokusoPart = parts.find(p => p.co === 'hokuso');
  if (hokusoPart && cos.includes('keisei')) {
    const keiseiPart = parts.find(p => p.co === 'keisei');
    const ends = [keiseiPart.from, keiseiPart.to].map(stNorm);
    const hEnds = [hokusoPart.from, hokusoPart.to].map(stNorm);
    if (hEnds.includes('新柴又') && ends.some(s => ['青砥','京成立石','お花茶屋','京成小岩','江戸川','柴又','京成金町'].includes(s)))
      discount += 20;
    else if (cos.includes('toei')) {
      const far = ['大町','新鎌ヶ谷','西白井','白井','小室','千葉ニュータウン中央','印西牧の原','印旛日本医大'];
      discount += hEnds.some(s => far.includes(s)) ? 40 : 30;
    }
  }
  return { ticket: parts.reduce((a, p) => a + p.ticket, 0) - discount,
    ic: parts.every(p => p.ic != null) ? parts.reduce((a, p) => a + p.ic, 0) - discount : null,
    special: parts.some(p => p.special), parts, discount };
}
const fareValue = r => { const v = fareInfo(r); return v ? (v.ic ?? v.ticket) : null; };
// 部分運賃表示用: 会社グループごとに計算できる分だけ返す(合計は出さない)。
// メトロ⇔都営の連絡割引は全体が計算できるときだけ fareInfo 側で引くため、
// 部分表示では割引を引かず、その旨は farePartialNote で断る。
function farePartialParts(r) {
  const groups = fareGroups(r); if (!groups) return null;
  const multi = groups.length > 1;
  return groups.map(g => {
    const from = g.stations[0], to = g.stations.at(-1);
    let v = null;
    if (g.stations.length >= 2) {
      if (g.co === 'jre') { const x = jrFare ? fare(jrFare, g.stations, multi ? null : odptFare) : null;
        v = x ? { ticket: x.ticket, ic: x.ic ?? null } : null; }
      else v = farePair(g.co, from, to, g.stations);
    }
    return { co: g.co, from, to, v };
  });
}
// 運行状態の順位ペナルティ。運休・一部見合わせ路線を使う候補は大きく下げ、
// 迂回候補が1位になるようにする。遅延は遅延分を加味する(料金モードでは円換算)。
// 全候補が影響ありなら相対順位のまま従来どおり出す。
// 運休・一部見合わせの区間(sectionOf)がこの区間と重なるか。
// 区間が特定できて重ならない場合は、乗れる経路として大きく下げない。
// 特定できない(全線・駅名が引けない)場合は安全側で重なるとみなす。
function sectionAffectsSeg(sg) {
  const sec = sectionOf(sg.line);
  if (!sec || sec === '全線') return true;
  const order = (S.net?.lines?.[sg.line] || []).map(stNorm);
  const idx = n => order.indexOf(stNorm(String(n).replace(/駅$/, '')));
  const [a, b] = sec.split('〜').map(idx);
  if (a < 0 || b < 0) return true;
  const segIdx = (sg.stations || []).map(idx).filter(i => i >= 0);
  if (!segIdx.length) return true;
  return Math.min(...segIdx) <= Math.max(a, b) && Math.min(a, b) <= Math.max(...segIdx);
}
// 一部運休(partial)は列車が走っているので、到着見込みに15分相当を足す程度に
// とどめる。50000のような絶対ペナルティにすると、約21分の最速候補が約74分の
// 迂回より下に沈む(2027-01-02 海浜幕張→本八幡)。運転見合わせ(suspended)は
// その区間を通れないので従来どおり大きく下げる。
function statusPenalty(r, mode) {
  const scale = mode === 'cheap' ? 20 : 1;
  const alias = { 'jr-keiyo-nishifuna': 'jr-keiyo', 'tm-marunouchi-branch': 'tm-marunouchi', 'tobu-isesaki-oshiage': 'tobu-isesaki', 'toei-oedo-branch': 'toei-oedo' };
  let pen = 0;
  for (const id of new Set(r.segs.map(x => x.line))) {
    const st = statusOf(id);
    if (st === 'suspended' || st === 'partial') {
      const affected = r.segs.some(sg => sg.line === id && sectionAffectsSeg(sg));
      pen += affected ? (st === 'suspended' ? 100000 : 15 * (mode === 'cheap' ? 5 : 1)) : 10 * scale;
    }
    else if (st === 'delay') pen += (S.data?.lines?.[id]?.mx || S.data?.lines?.[alias[id]]?.mx || 10) * scale;
    else if (st === 'through') pen += 10 * scale;
  }
  return pen;
}
const majorLine = id => { const g = LINE_BY_ID[id]?.grp;
  return g === 'jr' || g === 'tm' || g === 'toei' || (S.net?.net?.loops || []).includes(id); };
// 待ち時間+所要時間=到着見込みの早い順に並べ替える(best/fastは常時。
// 2027-01-02監査: 待ち30分以内のとき到着順でない並びが常態化していた)。
// 他モードは待ち30分超・接続なしがあるときだけ到着順に寄せる。
// 時刻表データが無い候補は待ち7分と仮置きして混ぜる(発時刻自体は捏造しない)。
// 推定でも大幅に速い候補(例: 約21分目安)が、発時刻のある約66〜74分候補より
// 下に沈まないための値。遅延分は statusPenalty 側で数えるので二重に足さない。
function rankByWaitTime(list, force = false, baseIn = null) {
  const base = baseIn != null ? baseIn : nowMinJst();
  const info = list.map((r, i) => {
    // 最初の区間だけでなく乗換接続まで確認した到着見込みで並べる。
    // 接続列車が無い候補は大きく下げ、時刻表が無い候補は待ち7分仮置きの推定で混ぜる。
    const plan = depPlan(r, base);
    const dep = plan.t0;
    return { r, i, wait: dep == null ? null : dep - base,
      connWait: Math.max(0, ...(plan.conn?.waits || []).filter(x => x != null)),
      noConn: !!plan.conn?.noConn?.length,
      arr: dep != null ? dep + (plan.mins ?? estMin(r)) + statusPenalty(r, 'fast')
        + (plan.conn?.noConn?.length ? 100000 : 0)
        : base + 7 + estMin(r) + statusPenalty(r, 'fast') };
  });
  // fast(最も到着が早い)は待ちの長さによらず常時、待ち+所要=到着順にする
  if (!force && !info.some(x => x.wait > 30 || x.connWait > 30 || x.noConn)) return list;
  return info.sort((a, b) => a.arr - b.arr || a.i - b.i).map(x => x.r);
}
// 到着指定の並び: 接続込みで希望到着に間に合う候補を先に。
// fastモードは間に合う中で到着が早い順、それ以外は出発が遅い(希望に近い)順。
// 間に合わない候補・列車が見つからない候補は後ろに回す(除外はしない)。
function rankForArrival(list, arrT) {
  const info = list.map((r, i) => {
    const plan = depPlan(r, arrT - estMin(r), '', undefined, 'back', arrT);
    const arr = plan.t0 != null ? plan.t0 + (plan.mins ?? estMin(r)) : null;
    return { r, i, plan, arr, ok: arr != null && arr <= arrT && !plan.conn?.noConn?.length };
  });
  const fast = S.rtOpt.mode === 'fast';
  return info.sort((a, b) => (b.ok - a.ok)
    || (a.ok && b.ok ? (fast ? a.arr - b.arr : (b.plan.t0 - a.plan.t0)) : 0)
    || ((a.arr ?? Infinity) - (b.arr ?? Infinity)) || a.i - b.i).map(x => x.r);
}
// 経路候補を複数生成: 選択モードの最適解を先頭に、乗換え重み違い・各路線回避・影響路線回避で代替を作り重複除去。
// rankByWait=false のとき(時刻指定あり・経由2区間目)は待ち時間で並びを変えない。
function routeCandidates(f, t, rankByWait = true, specBase = null, arrBase = null) {
  let { r: primary, note } = searchOpt(f, t);
  if (!primary) return { list: [], note };
  // 運休・一部見合わせ区間を使う経路を最適にしない: 候補生成の前に回避経路を探し、
  // あればそちらをprimaryにする(運休経路自体は候補として残し、順位ペナルティで下げる)。
  const badPrimary = [...new Set(primary.segs
    .filter(sg => ['suspended', 'partial'].includes(statusOf(sg.line)) && sectionAffectsSeg(sg))
    .map(sg => sg.line))];
  let suspendedPrimary = null;
  if (badPrimary.length) {
    const alt = searchOpt(f, t, new Set(badPrimary)).r;
    // 一部運休なら列車は走っている。迂回が大幅に遅い(約21分→約74分等)なら
    // primaryを迂回に差し替えない。差し替えると遠回り候補の上限まで緩む。
    const hardBad = badPrimary.some(id => statusOf(id) === 'suspended');
    if (alt && routeContinuity(alt, f, t, S.net).ok
      && (hardBad || estMin(alt) <= estMin(primary) * 1.6 + 10)) {
      suspendedPrimary = primary; primary = alt;
    }
  }
  const seen = new Map();
  // 重複判定は路線ID+区間+徒歩連絡の並びで行う。駅の並びだけが同じで路線が違う候補
  // (高崎線と宇都宮線で東京→大宮等)は、運行状況・種別が違うため別候補として残す。
  // 似た候補で上位5件が埋まる問題は、下の多様性ペナルティ付き選択で抑える。
  const add = r => { if (!r) return;
    // 始点・終点・区間連続性(区間内部の隣接含む)が壊れた候補は出さない
    if (!routeContinuity(r, f, t, S.net).ok) return;
    const k = r.segs.map(x => (x.walkBefore ? `歩${x.walkBefore.from}>` : '') + x.line + ':' + x.from + '>' + x.to).join('/')
      + (r.walkAfter ? `/歩>${r.walkAfter.to}` : '');
    if (!seen.has(k)) seen.set(k, r); };
  add(primary);
  if (suspendedPrimary) add(suspendedPrimary);
  for (const w of [2.3, 6, 15, 30, 60]) add(routeSearch(S.net, f, t, { transfer: w }));
  // 出発・到着駅から隣の駅へ歩く変種(例: 有楽町→東京まで歩いて京葉線)。
  // 電車で1駅乗る方が探索コストは安いため通常の候補生成では掘り出せないが、
  // 京葉線東京駅のようにホームが有楽町寄りにある場合は徒歩の方が自然なことがある。
  // 徒歩連絡が2つ続く場合は1つに連結する(分・距離は両方分かるときだけ合計、無ければ推定扱い)
  const chainWalk = (a, b) => !a ? b : !b ? a : {
    from: a.from, to: b.to,
    mins: a.mins != null && b.mins != null ? a.mins + b.mins : null,
    meters: a.meters != null && b.meters != null ? a.meters + b.meters : null,
    wcMins: a.wcMins != null && b.wcMins != null ? a.wcMins + b.wcMins : null };
  // 徒歩先の駅と目的駅が同じ路線で2駅以内なら、歩かずに乗る方が自然。
  // 例: 本八幡の1駅手前・下総中山で降りて約800m歩く候補を出さない。
  const sameLineNear = (a, b) => {
    const oa = S.net.st.get(stNorm(a)) || [], ob = S.net.st.get(stNorm(b)) || [];
    return oa.some(x => ob.some(y => y.line === x.line && Math.abs(y.i - x.i) <= 2));
  };
  const walkVar = (r, w, atStart) => {
    if (!r?.segs.length) return null;
    // 既に目的駅まで電車で着いている経路に徒歩を足して歩き戻す変種は作らない
    // (例: 本八幡着→京成八幡へ徒歩→本八幡へ徒歩、の二重徒歩)
    if (!atStart && (stNorm(r.segs.at(-1).to) === stNorm(t) || stNorm(r.walkAfter?.to || '') === stNorm(t))) return null;
    if (atStart && stNorm(r.segs[0].from) === stNorm(f)) return null;
    const segs = r.segs.map(x => ({ ...x, stations: [...x.stations] }));
    const info = { from: atStart ? stNorm(f) : w.to, to: atStart ? w.to : stNorm(t), mins: w.mins, meters: w.meters, wcMins: w.wcMins };
    if (atStart) segs[0].walkBefore = chainWalk(info, segs[0].walkBefore);
    return { segs, stops: r.stops, transfers: r.transfers, walks: [info, ...(r.walks || [])],
      walkAfter: atStart ? r.walkAfter : chainWalk(r.walkAfter, info), walkVariant: true };
  };
  for (const w of S.net.walk?.get(stNorm(f)) || [])
    if ((w.mins ?? 4) <= 15 && stNorm(w.to) !== stNorm(t) && !sameLineNear(w.to, f))
      add(walkVar(routeSearch(S.net, w.to, t, { transfer: 6 }), w, true));
  for (const w of S.net.walk?.get(stNorm(t)) || [])
    if ((w.mins ?? 4) <= 15 && stNorm(w.to) !== stNorm(f) && !sameLineNear(w.to, t))
      add(walkVar(routeSearch(S.net, f, w.to, { transfer: 6 }), w, false));
  // 最適経路の途中駅で別路線に乗り換える変種(例: 京葉線→南船橋で武蔵野線)。
  // 同じ路線の並びになる変種は、乗換えが一番遅いものだけ残して似た候補で埋まらないようにする。
  const variants = new Map();
  // 前半・後半の経路をつなぐ。前半の最後の徒歩連絡(walkAfter)は後半の
  // 最初の区間の walkBefore に引き継ぐ。これを捨てると徒歩なしで駅間を
  // 飛ぶ候補になる(例: 京王八王子→八王子)。前半が徒歩だけ(segs空)でも同じ。
  const combine = (a, b) => {
    const A = Array.isArray(a) ? { segs: a } : a, B = Array.isArray(b) ? { segs: b } : b;
    const bSegs = B.segs.map(x => ({ ...x, stations: [...x.stations] }));
    let walkAfter = B.walkAfter || null;
    if (A.walkAfter) {
      if (bSegs.length) bSegs[0].walkBefore = chainWalk(A.walkAfter, bSegs[0].walkBefore);
      else walkAfter = chainWalk(A.walkAfter, walkAfter);
    }
    const segs = [];
    for (const x of [...A.segs.map(x => ({ ...x, stations: [...x.stations] })), ...bSegs]) {
      const last = segs.at(-1);
      // 同じ路線でも駅がつながっていない・徒歩連絡を挟む場合は別区間のままにする
      if (last && last.line === x.line && !x.walkBefore && stNorm(last.to) === stNorm(x.from)) {
        last.stations = [...last.stations, ...x.stations.slice(1)]; last.to = x.to; last.stops = last.stations.length - 1;
      } else segs.push(x);
    }
    const out = segs.filter(x => x.stops > 0);
    return { segs: out, stops: out.reduce((a2, x) => a2 + x.stops, 0),
      transfers: Math.max(0, out.length - 1), walkAfter };
  };
  primary.segs.forEach((seg, si) => {
    for (const s of seg.stations.slice(1)) {
      if (stNorm(s) === stNorm(t)) continue;
      // 途中駅が同名別駅(小川町など)でも、最適経路で通る方の駅(同じグループの路線)として扱う
      const occ = S.net.st.get(stNorm(s)) || [], g0 = occ.find(o => o.line === seg.line)?.g;
      const sSpec = `${stNorm(s)}@${[...new Set(occ.filter(o => o.g === g0).map(o => o.line))].join(',')}`;
      const leg1 = routeSearch(S.net, f, sSpec, { avoid: new Set([seg.line]), transfer: 6 });
      // 前半が徒歩だけ(segs空)の場合も変種になる。segs.at(-1) を無条件に触ると例外になる
      if (leg1 && leg1.segs.at(-1)?.line !== seg.line) {
        const leg2 = routeSearch(S.net, sSpec, t, { transfer: 6 });
        if (leg2) {
          const r = combine(leg1, leg2);
          if (r.segs.length) {
            const sig = r.segs.map(x => x.line).join('/'), cur = variants.get(sig);
            if (!cur || r.segs[0].stops > cur.segs[0].stops) variants.set(sig, r);
          }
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
        if (leg2) add(combine(prefix, leg2));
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
  const bad = [...new Set(primary.segs.map(x => x.line))].filter(id => ['suspended', 'partial', 'delay'].includes(statusOf(id)));
  const detour = bad.length ? routeSearch(S.net, f, t, { avoid: new Set(bad), transfer: 6 }) : null;
  if (detour) add(detour);
  // 遠回り候補は原則出さない。基準はprimaryではなく最速候補の所要時間。
  // primaryが迂回(約74分)だと約137分の大回りまで残ってしまうため
  // (2027-01-02 海浜幕張→本八幡)。例外は見合わせ回避の迂回と、
  // 最速の3倍以内の最安候補(料金比較のため)。
  const primaryFare = fareValue(primary);
  const minEst = Math.min(...[...seen.values()].map(r => estMin(r)));
  // 次の電車が数時間後(時刻表の拾い漏れ含む)候補は、すぐ乗れる候補が
  // あるときは5件に入れない(例: 渋谷→横浜で東横線「翌00:01発」)。
  const waitOf = r => { if (!tt || (!rankByWait && specBase == null)) return null;
    const plan = depPlan(r, specBase); return plan.t0 == null ? null : plan.t0 - (specBase ?? nowMinJst()); };
  const waits = [...seen.values()].map(waitOf);
  const hasSoon = waits.some(w => w != null && w <= 60);
  const rest = [...seen.values()].slice(1).filter((r, i) => {
    if (hasSoon && waits[i + 1] != null && waits[i + 1] > 240) return false;
    return estMin(r) <= minEst * 2 + 30
      || (detour && r.segs.map(x => x.line + ':' + x.from + '>' + x.to).join('/') === detour.segs.map(x => x.line + ':' + x.from + '>' + x.to).join('/'))
      || (primaryFare != null && fareValue(r) != null && fareValue(r) < primaryFare && estMin(r) <= minEst * 3);
  });
  const mode = S.rtOpt.mode;
  // 乗換回数は直通境界を除いた実効値(effTransfers)で数える(simple含む全モード)
  const baseScore = r => (mode === 'cheap' ? (fareValue(r) ?? 1e9) + estMin(r) / 1000
    : mode === 'walk' ? walkMetersOf(r) / 10 + effTransfers(r) * 20 + estMin(r) / 10
    : mode === 'wheelchair' ? effTransfers(r) * 40 + walkMinsOf(r) * 2 + estMin(r)
    : mode === 'transfers' || mode === 'slow' ? effTransfers(r) * 40 + estMin(r)
    // わかりやすい: 乗換え最少を最優先し、主要路線(JR・地下鉄・環状線)以外を通る区間を避ける
    : mode === 'simple' ? effTransfers(r) * 200 + r.segs.filter((x, i) => i && x.line !== r.segs[i - 1].line).length * 30
      + r.segs.filter(x => !majorLine(x.line)).length * 50 + walkMinsOf(r) * 5 + estMin(r)
    : mode === 'fast' ? estMin(r) + delayMin(r) + effTransfers(r)
    : estMin(r) + effTransfers(r) * 2) + statusPenalty(r, mode);
  rest.sort((a, b) => baseScore(a) - baseScore(b));
  // 上位5件は、既に選んだ候補と路線・駅が重なるものにペナルティを足して選ぶ。
  // 似た経路(大宮経由の微妙な違い等)で埋まらず、有楽町線・武蔵野線のような
  // 別経路も入るようにするため。料金モードでは安さ優先を崩さない。
  // primary自体が数時間待ち(直通の次発が夕方等)なら、すぐ乗れる候補が
  // あるときは5件に固定しない。
  const primaryFar = hasSoon && waitOf(primary) != null && waitOf(primary) > 240;
  let list = primaryFar ? [] : [primary]; const pool = [...rest];
  const linesOf = r => new Set(r.segs.map(x => x.line));
  const stationsOf = r => new Set(r.segs.flatMap(x => x.stations.map(stNorm)));
  while (list.length < 5 && pool.length) {
    let bi = 0, bs = Infinity;
    pool.forEach((r, i) => {
      let shared = 0;
      if (mode !== 'cheap') {
        const usedLines = new Set(list.flatMap(p => [...linesOf(p)])), rs = stationsOf(r);
        shared = [...linesOf(r)].filter(x => usedLines.has(x)).length
          + (list.length ? Math.max(...list.map(p => [...rs].filter(x => stationsOf(p).has(x)).length / Math.max(1, rs.size) * 2)) : 0);
      }
      const s = baseScore(r) + 8 * shared - (r.walkVariant ? 12 : 0); // 徒歩変種は提案として残しやすくする
      if (s < bs) { bs = s; bi = i; }
    });
    list.push(pool.splice(bi, 1)[0]);
  }
  // 候補5件の多様性: 最速・最少乗換・最少徒歩・最安が落ちていたら末尾側と入れ替える
  const all = [primary, ...rest];
  const priced = all.map(r => [fareValue(r), r]).filter(([v]) => v != null).sort((a, b) => a[0] - b[0]);
  // 時刻表ベースで最も早く着く候補も必須にする。候補選択の多様性ペナルティは
  // 駅集合が同じ変種(例: 海浜幕張→本八幡で武蔵野線直通と南船橋乗換え)を
  // 押し出すため、直通の次発が数時間後でも乗換え変種が5件に入らないことが
  // あった(2027-01-02)。到着順の並び替え(rankByWaitTime)は選ばれた5件の
  // 中でしか効かないので、選択段階で最速到着を残す。
  let earliestArr = null;
  if (tt && (rankByWait || specBase != null)) {
    let bestArr = Infinity;
    for (const r of all) {
      const plan = depPlan(r, specBase);
      if (plan.t0 == null) continue;
      const arr = plan.t0 + (plan.mins ?? estMin(r)) + statusPenalty(r, 'fast')
        + (plan.conn?.noConn?.length ? 100000 : 0);
      if (arr < bestArr) { bestArr = arr; earliestArr = r; }
    }
  }
  // 数時間待ち候補は「最速所要」でも必須にしない(すぐ乗れる候補がある場合)
  const must = [...new Set([
    earliestArr,
    [...all].sort((a, b) => estMin(a) - estMin(b))[0],
    [...all].sort((a, b) => effTransfers(a) - effTransfers(b) || estMin(a) - estMin(b))[0],
    [...all].sort((a, b) => walkMetersOf(a) - walkMetersOf(b) || estMin(a) - estMin(b))[0],
    priced[0]?.[1],
  ].filter(Boolean))].filter(r => !(hasSoon && waitOf(r) != null && waitOf(r) > 240));
  for (const m of must) {
    if (list.includes(m) || list.length < 5) { if (!list.includes(m)) list.push(m); continue; }
    // primaryと既に入れた必須候補以外で、スコアが最も悪いものを置き換える
    let wi = -1, ws = -Infinity;
    list.forEach((r, i) => { if (i && !must.includes(r) && baseScore(r) > ws) { ws = baseScore(r); wi = i; } });
    if (wi > 0) list[wi] = m;
  }
  // 探索コスト順ではなく、時刻表ベースの所要時間を含むモード別スコア順に並べる
  // (例: 東京→坂戸で大宮経由より池袋経由が速ければそちらを先頭に)。
  list.sort((a, b) => baseScore(a) - baseScore(b));
  if (arrBase != null) list = rankForArrival(list, arrBase);
  else if (rankByWait || specBase != null) list = rankByWaitTime(list, mode === 'fast' || mode === 'best', specBase);
  return { list, note };
}
// 経路の徒歩連絡合計(区間の walkBefore + 最後の walkAfter)。データが無い徒歩は推定値で数える。
const walksOf = r => [...r.segs.map(x => x.walkBefore).filter(Boolean), ...(r.walkAfter ? [r.walkAfter] : [])];
const walkMetersOf = r => walksOf(r).reduce((a, w) => a + (w.meters ?? 300), 0);
const walkMinsOf = r => walksOf(r).reduce((a, w) => a + (S.rtOpt.mode === 'wheelchair' ? (w.wcMins ?? (w.mins != null ? w.mins * 1.6 : 7)) : (w.mins ?? 4)), 0);
const delayLinesOf = r => [...new Set(r.segs.filter(sg => { const st = statusOf(sg.line);
  return st === 'delay' || st === 'through'
    || ((st === 'partial' || st === 'suspended') && sectionAffectsSeg(sg)); }).map(sg => sg.line))];
// 遅延見込みは路線ごとの最大遅延の合計ではなく最大値で見る。区間ごとに足すと
// 同じ遅れを何度も数え、乗換えの多い最速候補が不当に沈む(2027-01-02監査)。
const delayMin = r => Math.max(0, ...[...new Set(r.segs.map(x => x.line))]
  .map(id => statusOf(id) === 'delay' ? (S.data?.lines?.[id]?.mx || 0) : 0));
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
const longWaitHtml = plan => (plan?.kind === 'next' || plan?.kind === 'spec') && plan.wait > 30
  ? `<span class="rtcand-warn">⚠ ${esc(uf('longWait', hm(plan.t0), waitText(plan.wait)))}</span>` : '';
// viaInfo があるときは「この区間の候補+滞在+もう一方の選択中区間」の全体を表示する。
// 目的地を通り過ぎた先の経由駅に寄って戻る検索でも、全体の所要・発着が一目で分かるようにするため。
// 時刻表・運賃データが欠ける主要私鉄: 欠損を隠さず、標準時間+推定である旨と公式時刻表への導線を出す
// (小田急=時刻表なし/運賃なし、京成=運賃なし・時刻表一部、相鉄=時刻表一部。公式URLは各社公式ページで確認済み)
const GAP_CO = {
  odakyu: 'https://www.odakyu.jp/station/timetables-download.html',
  keisei: 'https://www.keisei.co.jp/keisei/tetudou/accessj/',
  sotetsu: 'https://www.sotetsu.co.jp/train/stations/',
};
const gapCosOf = routes => [...new Set(routes.flatMap(r => r.segs.map(sg => LINE_BY_ID[sg.line]?.co)))].filter(co => GAP_CO[co]);
const gapHtml = routes => gapCosOf(routes).map(co => {
  const l = LINES.find(x => x.co === co);
  return `<p class="rtgap"><span>${esc(uf('gapNote', coName(l)))}</span><a class="btn tonal rtgap-link" href="${GAP_CO[co]}" target="_blank" rel="noopener noreferrer">${esc(u('gapLink'))}</a></p>`;
}).join('');
function candCard(r, li, i, plan, minFare, sel, viaInfo = null, fareUnknown = false) {
  const m = viaInfo ? viaInfo.totalMins : (plan?.mins ?? estMin(r)), dm = viaInfo ? viaInfo.dm : delayMin(r);
  const fi = viaInfo ? viaInfo.fare : fareInfo(r), fv = fi ? (fi.ic ?? fi.ticket) : null;
  const fareTxt = fi ? `${fi.ic != null ? uf('icFare', fi.ic) : uf('ticketFare', fi.ticket)}${fi.ic != null && fi.ticket != null ? ` ・ ${uf('ticketFare', fi.ticket)}` : ''}` : u('fareNoData');
  const dep = viaInfo ? viaInfo.dep : plan.t0;
  const transfers = viaInfo ? viaInfo.transfers : effTransfers(r);
  const xferTotal = viaInfo ? viaInfo.routes.reduce((a, x) => a + transferMins(x), 0) : transferMins(r, plan);
  const bad = viaInfo ? viaInfo.bad : delayLinesOf(r);
  const warn = bad.length ? `<span class="rtcand-warn">⚠ ${bad.map(id => statusOf(id) === 'suspended' ? `${esc(lname(LINE_BY_ID[id]))}: ${esc(u('suspended'))}` : statusOf(id) === 'partial' ? `${esc(lname(LINE_BY_ID[id]))}: ${esc(u('partialSusp'))}` : statusOf(id) === 'through' ? `${esc(lname(LINE_BY_ID[id]))}: ${esc(stNameLabel(S.lang, 'through'))}` : esc(uf('delayMaybeLine', lname(LINE_BY_ID[id])))).join(' / ')}</span>` : '';
  const viaHtml = viaInfo ? `<span class="rtcand-via">${esc(uf('viaBreak', viaInfo.legMins[0], stName(viaInfo.via), Math.max(0, viaInfo.stayUsed), viaInfo.legMins[1]))}${viaInfo.legStarts[0] != null && viaInfo.legStarts[1] != null ? `<br>${esc(uf('viaLegTimes', hm(viaInfo.legStarts[0]), hm(viaInfo.legStarts[0] + viaInfo.legMins[0]), hm(viaInfo.legStarts[1]), hm(viaInfo.legStarts[1] + viaInfo.legMins[1])))} (${esc(u('arrEstShort'))})` : ''}</span>
    <span class="rtcand-chips">${chipsOf(viaInfo.routes[0])}</span>
    <span class="rtcand-staychip"><span aria-hidden="true">🍚</span> ${esc(uf('stayAt', stName(viaInfo.via), Math.max(0, viaInfo.stayUsed)))}</span>
    <span class="rtcand-chips">${chipsOf(viaInfo.routes[1])}</span>` : `<span class="rtcand-chips">${chipsOf(r)}</span>`;
  const est = dep == null; // 発時刻が無い候補は「目安」+バッジで時刻確定ルートと見分けられるようにする
  const planNote = viaInfo?.note || (!viaInfo ? plan?.note : null);
  const unknownLines = [...new Set((viaInfo ? viaInfo.routes : [r]).flatMap(x => x.segs.map(sg => sg.line)))]
    .filter(id => statusOf(id) === 'unknown');
  const unknownHtml = unknownLines.length
    ? `<span class="rtcand-unknown">${esc(uf('infoUnknownLines', unknownLines.map(id => lname(LINE_BY_ID[id])).join('・')))}</span>` : '';
  return `<button class="rtcand${sel ? ' on' : ''}${est ? ' rtcand-est' : ''}" data-cand="${li}:${i}" aria-pressed="${sel}">
    <span class="rtcand-top"><span class="rtcand-min">${esc(u('about'))}${m}<small>${esc(u('min'))}</small>${est ? `<small class="rtcand-estlabel">${esc(u('estLabel'))}</small>` : ''}${viaInfo ? `<small class="rtcand-total-note">${esc(u('viaTotal'))}</small>` : ''}</span>
    <span class="rtcand-fare">${minFare != null && fv === minFare ? `<span class="rtcand-cheap">${esc(u(fareUnknown ? 'cheapestKnown' : 'cheapest'))}</span>` : ''}${esc(fareTxt)}</span></span>
    <span class="rtcand-times">${dep != null ? `${hm(dep)}${esc(u('depSuffix'))} - ${hm(dep + m + dm)}${esc(u('arrSuffix'))}<small class="rtcand-arrest">(${esc(u('arrEstShort'))})</small>` : esc(u('noDepData'))} ・ ${esc(transfers ? uf('transfersN', transfers) : u('direct'))}${transfers ? ` ・ ${esc(uf('transferTotal', Math.round(xferTotal)))}` : ''}${dm ? ` ・ ${esc(uf('delayIncl', m + dm))}` : ''}</span>
    ${est && plan?.kind !== 'ended' && !planNote ? `<span class="rtcand-estbadge">${esc(u('estBadge'))}</span>` : ''}${planNote ? `<span class="rtcand-warn">⚠ ${esc(planNote)}</span>` : ''}${!viaInfo && plan?.conn?.estConn && effTransfers(r) ? `<span class="rtcand-unknown">${esc(u('connEst'))}</span>` : ''}${li === 0 ? longWaitHtml(plan) : ''}${!viaInfo && walksOf(r).length ? `<span class="rtcand-walk">${walkIconSvg}<span>${esc(uf('walkInfo', Math.round(walkMinsOf(r)), walkMetersOf(r)))}</span></span>` : ''}${viaHtml}${warn}${unknownHtml}</button>`;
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
    const score = r => effTransfers(r) * 1000 + r.segs.filter(x => !majorLine(x.line)).length * 100 + r.stops;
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
const walkIconSvg = icon('walk', 'walk-ic');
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
  // 相鉄・JR直通(西谷・羽沢横浜国大)。上野東京ラインは東京で高崎線・宇都宮線と
  // 東海道線が直通する形で表す(仮想路線 jr-ueno-tokyo は使わない)
  ['sotetsu-main', 'sotetsu-shinyokohama', '西谷'], ['sotetsu-shinyokohama', 'jr-saikyo', '羽沢横浜国大'],
  ['jr-takasaki', 'jr-tokaido', '東京'], ['jr-utsunomiya', 'jr-tokaido', '東京'],
  ['toei-asakusa', 'keikyu-main', '泉岳寺'], ['keikyu-main', 'keikyu-airport', '京急蒲田'],
  ['jr-yokosuka', 'jr-sobu-rapid', '東京'],
  // 千葉方面: 総武快速⇔総武本線・成田線、京葉線⇔内房/外房、成田線支線・鹿島線・東金線
  ['jr-sobu-rapid', 'jr-sobu-main', '千葉'], ['jr-sobu-rapid', 'jr-narita', '佐倉'],
  ['jr-keiyo', 'jr-uchibo', '蘇我'], ['jr-keiyo', 'jr-sotobo', '蘇我'],
  ['jr-sobu-main', 'jr-narita', '佐倉'], ['jr-narita', 'jr-narita-abiko', '成田'],
  ['jr-narita', 'jr-narita-airport', '成田'], ['jr-narita', 'jr-kashima', '香取'],
  ['jr-sotobo', 'jr-togane', '大網'], ['jr-sobu-main', 'jr-togane', '成東'],
  // 支線境界: 方南町支線は中野坂上、押上–曳舟は半蔵門線・東武本線と直通、大江戸線は新宿で直通
  ['tm-marunouchi', 'tm-marunouchi-branch', '中野坂上'],
  ['tm-hanzomon', 'tobu-isesaki-oshiage', '押上'], ['tobu-isesaki-oshiage', 'tobu-isesaki', '曳舟'],
  ['toei-oedo', 'toei-oedo-branch', '新宿'],
];
function throughAt(r, i) {
  if (!i || r.segs[i]?.walkBefore) return false;
  const a = r.segs[i - 1], b = r.segs[i];
  // 直通運転中止の発表がある路線は、その境界も通常乗換として扱う
  // (どの境界の直通が止まっているか特定できないため安全側。乗換時間・回数・表示に反映)
  if (statusOf(a.line) === 'through' || statusOf(b.line) === 'through') return false;
  if (stNorm(a.to) !== stNorm(b.from)) return false;
  const hit = THROUGH.find(([x, y, st]) => stNorm(st) === stNorm(b.from)
    && ((x === a.line && y === b.line) || (x === b.line && y === a.line)));
  if (!hit) return false;
  const deny = hit[3], ty = segInfo(a)?.type || segInfo(b)?.type;
  return !(deny && ty && deny.test(ty));
}
const effTransfers = r => Math.max(0, r.transfers - r.segs.filter((_, i) => throughAt(r, i)).length);
function transferInfo(r, i, plan = null) {
  if (throughAt(r, i)) return { walk: 0, wait: 0, total: 0, through: true };
  const wb = r.segs[i]?.walkBefore;
  const walk = wb ? walkMinsFor(wb)
    : (i && stNorm(r.segs[i - 1].to) !== stNorm(r.segs[i].from) ? (S.rtOpt.mode === 'wheelchair' ? 7 : 4) : 0);
  // 実列車接続を確認したプランでは、待ち時間を実測(接続列車までの分)に置き換える
  const wait = i ? (plan?.conn?.waits?.[i] ?? rtWait()) : 0;
  return { walk, wait, total: walk + wait };
}
const transferLabel = info => info.through ? u('throughTrain') : info.walk
  ? uf('transferBreak', info.total, info.walk, info.wait)
  : uf('transferMins', info.total);
// 経路表示: ジョルダン風・縦1本ライン。途中駅は折りたたみ、乗換駅は大きくグレー表示。
function verticalHtml(r, t0, dm = 0, plan = null) {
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
  const rideDiff = ((plan?.mins ?? estMin(r)) - transferMins(r, plan) - edgeWalk) - segMins.reduce((a, b) => a + b, 0);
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
      : (() => { const ti = transferInfo(r, i, plan);
          // 到着駅の行に乗り換え合計(徒歩+待ち)を出し、徒歩連絡があれば徒歩行→乗車駅の行とつなぐ。
          // 到着時刻 + 乗り換え合計 = 次の路線の発時刻(下の路線行)になる。
          return wb
            ? `<div class="rtv-row rtv-head">${time(cum)}<span class="rtv-rail xfer-rail"><i class="rtv-node xfer"></i></span><span class="rtv-st big xfer-name">${esc(stName(wb.from))}</span><span class="rtxfer">${esc(u('transfer'))}</span><span class="rtv-wait">${esc(transferLabel(ti))}</span></div>${walkRowHtml(wb, wbMins)}<div class="rtv-row rtv-head">${time(cum + wbMins)}<span class="rtv-rail"><i class="rtv-node xfer"></i></span><span class="rtv-st big xfer-name">${esc(stName(sg.from))}</span></div>`
            : `<div class="rtv-row rtv-head">${time(cum)}<span class="rtv-rail xfer-rail"><i class="rtv-node xfer"></i></span><span class="rtv-st big xfer-name">${esc(stName(sg.from))}</span><span class="rtxfer">${esc(ti.through ? u('throughTrain') : u('transfer'))}</span>${ti.through ? '' : `<span class="rtv-wait">${esc(transferLabel(ti))}</span>`}</div>`;
        })();
    cum += i ? waitAt(r, i, plan) : wbMins;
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
// 24時を超える時刻は「翌00:39」のように日付のずれを明示する(負は前日)
const hm = m => `${m >= 1440 ? u('nextDay') : m < 0 ? u('prevDay') : ''}${String(((Math.floor(m / 60) % 24) + 24) % 24).padStart(2, '0')}:${String(((Math.round(m) % 60) + 60) % 60).padStart(2, '0')}`;
// 所要時間: 時刻表の実測時間(segment-times.json / 駅時刻表マッチング)を優先し、
// 無い区間は駅間距離、最後に駅数×路線種別の目安で推定する(js/duration.js)。
// データが揃うまでは従来の駅数推定で表示し、読み込み後に再描画される。
let durModel = null, segTimesData = null, jrKmData = null, durCal = null, durBand = null;
// 通勤系種別を代表にする時間帯(朝夕)かどうか。帯が変わったら所要モデルを作り直す
const commuterBand = () => { const h = S.rtOpt.timeMode !== 'arr' && S.rtDep ? +S.rtDep.slice(0, 2) : Math.floor(nowMinJst() / 60); return (h >= 6 && h < 10) || (h >= 17 && h < 21); };
function refreshDuration() {
  durCal = diaCal();
  durBand = commuterBand();
  const hour = S.rtOpt.timeMode !== 'arr' && S.rtDep ? +S.rtDep.slice(0, 2) : Math.floor(nowMinJst() / 60);
  durModel = createDuration({ net: S.net, tt, segTimes: segTimesData, jrKm: jrKmData, cal: durCal, hour });
}
const segInfo = sg => durModel ? durModel.segMinutes(sg) : null;
const segMinutes = sg => durModel ? durModel.segMinutes(sg).mins : sg.stops * minPerStop(sg.line);
// 乗換え待ち。徒歩連絡(北朝霞⇔朝霞台など駅名が変わる乗換え)は歩行分を上乗せする。
// 表示する乗り換え合計(transferInfo)と時刻計算を一致させるため、徒歩分は丸めて数える。
const waitAt = (r, i, plan = null) => transferInfo(r, i, plan).total;
const transferMins = (r, plan = null) => r.segs.reduce((a, sg, i) => a + (i ? waitAt(r, i, plan) : 0), 0);
const estMin = r => durModel ? durModel.routeMinutes(r, (rr, i) => throughAt(rr, i) ? 0 : rtWait(), { wheelchair: S.rtOpt.mode === 'wheelchair' }).mins
  : Math.round(r.segs.reduce((a, sg) => a + sg.stops * minPerStop(sg.line), 0) + transferMins(r));
function delayNote(r) {
  const ds = r.segs.map(s => ({ id: s.line, st: statusOf(s.line), d: S.data?.lines?.[s.line] })).filter(x => x.st === 'delay' || x.st === 'partial' || x.st === 'suspended' || x.st === 'through');
  if (!ds.length) return '';
  return `<p class="rtwarn s-${ds.some(x => x.st === 'suspended') ? 'suspended' : ds.some(x => x.st === 'partial') ? 'partial' : ds.some(x => x.st === 'delay') ? 'delay' : 'through'}"><span class="rtwarn-ic" aria-hidden="true">!</span><span>${ds.map(x => `${esc(lname(LINE_BY_ID[x.id]))}: ${x.st === 'suspended' ? u('suspended') : x.st === 'partial' ? u('partialSusp') : x.st === 'through' ? stNameLabel(S.lang, 'through') : x.d?.u ? u('delayMaybe') : (x.d?.mx ? uf('delayMax', x.d.mx) : u('delayUnknown'))}`).join('<br>')}</span></p>`;
}
// 候補ごとの発時刻プラン。kind: spec=指定時刻に寄せた実列車, next=時刻表の次の電車,
// est=滞在後の目安(時刻表データなし), ended=列車が見つからず運行終了の可能性,
// none=発時刻データなし(指定時刻そのままを発時刻として捏造しない)
// dir='fwd': 指定時刻以降の最初の実列車。dir='back': 逆算時刻以前の最後の実列車(到着指定)。
// 乗換接続の実列車確認: 最初の区間の発時刻(trainDep)から、各乗換区間で
// 到着推定+徒歩+最低乗換時間以降の次発列車を時刻表で確認し、待ち時間を
// 実測に置き換える。時刻表が無い区間は推定(estConn)、接続列車が無い区間は
// noConn として明示する(固定5分待ちで接続できる前提にしない)。
// 戻り値 {mins(全体所要), waits[区間index]=待ち分, noConn[駅名], estConn, depAdj(最初の徒歩分)}
function connPlan(r, trainDep) {
  const waits = [], noConn = [];
  let estConn = false;
  const firstWalk = r.segs[0]?.walkBefore ? walkMinsFor(r.segs[0].walkBefore) : 0;
  let t = trainDep; // 現在区間の発時刻(推定)
  r.segs.forEach((sg, i) => {
    if (i) {
      if (throughAt(r, i)) { waits[i] = 0; }
      else {
        const walk = sg.walkBefore ? walkMinsFor(sg.walkBefore)
          : (stNorm(r.segs[i - 1].to) !== stNorm(sg.from) ? (S.rtOpt.mode === 'wheelchair' ? 7 : 4) : 0);
        const minBuf = S.rtOpt.mode === 'slow' ? 10 : S.rtOpt.mode === 'wheelchair' ? 5 : 3;
        const earliest = t + walk + minBuf;
        let dep = null;
        if (hasTtData(r, i)) {
          const nx = trainList(r, earliest, 'fwd', i);
          const dayTime = ((earliest % 1440) + 1440) % 1440;
          if (nx?.list.length) {
            dep = nx.list[0][0];
            // 昼間に40分超の待ちは、旧形式時刻表の行先未解決で列車が拾えていない
            // 可能性が高い(例: 浅草線新橋→押上)。実測として断定せず推定に戻す。
            if (dep - t - walk > 40 && dayTime >= 360 && dayTime < 1260) { dep = null; estConn = true; }
          }
          // 昼間に接続列車が見つからないのも同様にデータ不足の可能性が高い。
          // 終電後として明示するのは夜間(21時以降・深夜)だけにする。
          else if (dayTime >= 1260 || dayTime < 180) noConn.push(sg.from);
          else estConn = true;
        } else estConn = true;
        if (dep == null) dep = t + walk + rtWait(); // 推定待ち(接続不明・データなし)
        waits[i] = Math.max(0, Math.round(dep - t - walk));
        t = dep;
      }
    }
    t += segMinutes(sg);
  });
  if (r.walkAfter) t += walkMinsFor(r.walkAfter);
  return { mins: Math.max(1, Math.round(t - (trainDep - firstWalk))), waits, noConn, estConn, depAdj: firstWalk };
}
// プランに接続確認結果を付ける。t0 は最初の徒歩を引いた「出発時刻」にする。
function withConn(r, plan, trainDep) {
  const conn = connPlan(r, trainDep);
  const note = conn.noConn.length ? uf('connNone', conn.noConn.map(stName).join('・')) : plan.note;
  return { ...plan, t0: trainDep - conn.depAdj, mins: conn.mins, conn, note };
}
function depPlan(r, t0, label = '', baseIfNone = undefined, dir = 'fwd', arrLimit = null) {
  if (t0 != null) {
    if (dir === 'back') {
      const cands = (prevTrainList(r, t0)?.list || []).filter(x => t0 - x[0] <= 120);
      // 終電〜始発の空白で数時間前の列車に寄せない(希望到着に大きく早着するため)
      if (cands.length) {
        // 接続込みの到着が希望を超える候補は、1本前の列車で試し直す
        let chosen = null;
        for (const c of [...cands].reverse()) {
          const p = withConn(r, { kind: 'spec', label: label || u('arrTrain'), wait: c[0] - t0, specT0: t0 }, c[0]);
          chosen = p;
          if (arrLimit == null || p.t0 + p.mins <= arrLimit) break;
        }
        if (arrLimit != null && chosen.t0 + chosen.mins > arrLimit)
          chosen = { ...chosen, note: chosen.note || u('arrLate'), arrLate: true };
        return chosen;
      }
      if (hasTtData(r)) return { t0: null, kind: 'ended', label: u('ended'), note: u('arrNoTrain'), specT0: t0 };
      return { t0: null, kind: 'none', label: u('noDepData'), specT0: t0 };
    }
    // 最初に改札外徒歩がある経路は、徒歩の後に乗れる列車を選ぶ。従来は
    // 指定時刻以降の列車から徒歩分を引いて出発時刻にしていたため、12:00指定で
    // 11:55発のような過去の出発時刻が出ていた(Claudeレビュー2027-01-01)。
    const firstWalk = r.segs[0]?.walkBefore ? walkMinsFor(r.segs[0].walkBefore) : 0;
    const nx = nextTrainList(r, t0 + firstWalk);
    if (nx?.list.length)
      return withConn(r, { kind: 'spec', label: label || u('specNext'), wait: nx.list[0][0] - firstWalk - t0, specT0: t0 }, nx.list[0][0]);
    if (hasTtData(r)) return { t0: null, kind: 'ended', label: u('ended'), note: u('endedNote'), specT0: t0 };
    return { t0: null, kind: 'none', label: u('noDepData'), specT0: t0 };
  }
  const base = baseIfNone !== undefined ? baseIfNone : nowMinJst();
  // 上と同じく、最初の徒歩の後に乗れる列車を選ぶ(出発時刻が現在より前にならない)
  const firstWalk = r.segs[0]?.walkBefore ? walkMinsFor(r.segs[0].walkBefore) : 0;
  const nx = nextTrainList(r, base + firstWalk);
  if (nx?.list.length) return withConn(r, { kind: 'next', label: u('nextTrain'), wait: nx.list[0][0] - firstWalk - base }, nx.list[0][0]);
  if (baseIfNone !== undefined) {
    // 経由2区間目: 時刻表があるのに列車が無ければ運行終了の可能性を明示する。
    // 時刻表データ自体が無い場合だけ、従来どおり滞在後の目安時刻を出す。
    if (hasTtData(r)) return { t0: null, kind: 'ended', label: u('ended'), note: u('endedNote') };
    return { t0: base, kind: 'est', label: u('stayEst') };
  }
  return { t0: null, kind: 'none', label: u('noDepData') };
}
const rtSummary = (r, m, dm, plan) => `
    <div class="rtsum">
      <div class="rtbig"><small>${esc(u('duration'))}</small>${esc(u('about'))}${m}<small>${esc(u('min'))}</small>${plan.t0 == null ? `<small class="rt-estlabel">${esc(u('estLabel'))}</small>` : ''}</div>
      <div class="rtsum-sub">
        ${plan.t0 != null ? `<div class="rttimes"><b>${hm(plan.t0)}</b>${esc(u('depSuffix'))}<span class="rtarrow" aria-hidden="true">→</span><b>${hm(plan.t0 + m + dm)}</b>${esc(u('arrSuffix'))}<small>(${esc(uf('arrEst', plan.label))})</small></div>`
          : `<div class="rttimes rttimes-none">${esc(u('noDepText'))}<small>${esc(u('durationOnly'))}</small></div>`}
        ${longWaitHtml(plan)}${plan.note ? `<div class="rtcand-warn">⚠ ${esc(plan.note)}</div>` : ''}${plan.conn?.estConn && effTransfers(r) ? `<div class="rtcand-unknown">${esc(u('connEst'))}</div>` : ''}
        <div class="rtmeta">${esc(uf('stopsTransfers', r.stops, effTransfers(r)))}${dm ? ` ・ <span class="rtdelay">${esc(uf('delayIncl', m + dm))}</span>` : ''}</div>
        ${fareHtml(r)}${nextTrains(r, plan.t0)}
      </div>
    </div>`;
const gmapsBar = (fromName, toName) => {
  const st = n => encodeURIComponent(/駅$/.test(n) ? n : n + '駅');
  const url = `https://www.google.com/maps/dir/?api=1&origin=${st(fromName)}&destination=${st(toName)}&travelmode=transit`;
  return `<div class="rtgbar rtgbar-top"><a class="btn tonal rtgmaps" href="${url}" target="_blank" rel="noopener">${icon('place')}${esc(u('gmaps'))}</a></div>`;
};
const routeCard = (r, title, cls = '', planIn = undefined) => {
  const dm = r.segs.reduce((a, s) => a + (statusOf(s.line) === 'delay' ? (S.data?.lines?.[s.line]?.mx || 0) : 0), 0);
  const plan = planIn && typeof planIn === 'object' ? planIn
    : depPlan(r, planIn !== undefined ? planIn : (S.rtOpt.timeMode !== 'arr' && S.rtDep ? specMin(S.rtDep, nowMinJst()).mins : null));
  const m = plan?.mins ?? estMin(r);
  const badge = plan.t0 != null
    ? `<span class="rtdep-badge">${esc(plan.kind === 'next' ? uf('badgeNext', hm(plan.t0)) : uf('badgeDep', hm(plan.t0)))}</span>`
    : `<span class="rtdep-badge none">${esc(plan.kind === 'ended' ? u('ended') : u('noDepData'))}</span>${plan.kind === 'ended' ? '' : `<span class="rtcand-estbadge">${esc(u('estBadge'))}</span>`}`;
  const note = plan.kind === 'none' || plan.kind === 'ended' ? u('noteNone') : u('notePlan');
  return `<div class="rcard ${cls}${plan.t0 == null ? ' rcard-est' : ''}"><div class="rthead"><h3>${esc(title)}</h3>${badge}</div>${rtSummary(r, m, dm, plan)}${gapHtml([r])}${delayNote(r)}${verticalHtml(r, plan.t0, dm, plan)}<p class="rtsmall">${note}</div>`;
};
const dataNoteHtml = () => {
  if (!S.fetchedOk || !S.data) return `<p class="rtwarn s-delay">⚠ ${esc(u('dataFail'))}</p>`;
  const age = dataAgeMin();
  return age != null && age > 15 ? `<p class="rtwarn s-delay">⚠ ${esc(uf('dataStale', age))}</p>` : '';
};
function renderRtOut() {
  const el = $('#rtOut'); if (!el) return;
  const { from, to } = S.rt; if (!from || !to) { el.innerHTML = ''; return; }
  if (!S.net) { el.innerHTML = `<p class="rtnote">${esc(S.netLoading ? u('loadingStations') : u('noStationData'))}</p>`; loadNet(); return; }
  if (durModel && (diaCal() !== durCal || commuterBand() !== durBand)) refreshDuration(); // 運行日・通勤時間帯が変わったら所要モデルも切替
  // 同じ駅→同じ駅は専用文言。同名別駅は路線名付きラベルで指定が分かれるため検索できる。
  if (resolveStation(from) === resolveStation(to)) { el.innerHTML = `<p class="rtnote">${esc(u('sameStation'))}</p>`; return; }
  const via = (S.rtOpt.via || '').trim(), stay = +S.rtOpt.stay || 60;
  const legs = via && resolveStation(via) !== resolveStation(from) && resolveStation(via) !== resolveStation(to) ? [[from, via], [via, to]] : [[from, to]];
  // 時刻指定の有無を先に判定する。指定があるときは待ち時間で候補の並びを変えない。
  const toMin0 = v => v ? +v.slice(0, 2) * 60 + +v.slice(3, 5) : null;
  // 時刻指定の解釈: 現在時刻より大きく前なら翌日(23時に01:00指定→翌01:00)
  const nowM = nowMinJst();
  const specOf = v => specMin(v, nowM);
  const timeSpecified = (S.rtOpt.timeMode === 'arr' ? toMin0(S.rtOpt.arr) : toMin0(S.rtDep)) != null
    || (legs.length > 1 && toMin0(S.rtOpt.viaDep) != null);
  const results = [];
  for (const [li, [f, t]] of legs.entries()) {
    // 経由2区間目は出発が滞在後になるので、今からの待ち時間では並べ替えない。
    // 同名別駅のラベルは路線付き指定に変えて検索する(表示はラベルのまま)。
    // fast+出発指定では、指定時刻以降の実列車の待ち+所要=到着順に並べる
    const specBase = li === 0 && S.rtOpt.mode === 'fast' && S.rtOpt.timeMode !== 'arr' ? (specOf(S.rtDep)?.mins ?? null) : null;
    const arrBase = li === 0 && legs.length === 1 && S.rtOpt.timeMode === 'arr' ? (specOf(S.rtOpt.arr)?.mins ?? null) : null;
    const { list, note } = routeCandidates(resolveStation(f), resolveStation(t), li === 0 && !timeSpecified, specBase, arrBase);
    if (!list.length) { const missing = [f, t].filter(n => !S.net.st.has(stNorm(n)));
      el.innerHTML = `<p class="rtnote">${esc(missing.length ? uf('notFound', missing.map(n => `「${n}」`).join('')) : u('noRoute'))}</p>`; return; }
    results.push({ f, t, list, r: list[0], note, mins: estMin(list[0]) });
  }
  const selKey = legs.map(([f, t]) => f + '>' + t).join('|') + '|' + S.rtOpt.mode;
  if (S.rtSel?.key !== selKey) S.rtSel = { key: selKey, idx: [0, 0] };
  const selIdx = () => results.map((res, li) => Math.min(S.rtSel.idx[li] || 0, res.list.length - 1));
  const selRoutes = () => selIdx().map((i, li) => results[li].list[i]);
  const selMins = () => selRoutes().map(estMin);
  // 時刻指定: 出発指定 / 到着希望から逆算 / 経由駅出発時刻の固定。いずれも所要時間の目安計算。
  // 経由ありは選択中の両区間+滞在で逆算する(目的地を通り過ぎて戻る場合も同じ)。
  const arrSpec = S.rtOpt.timeMode === 'arr' ? specOf(S.rtOpt.arr) : null;
  const depSpec = S.rtOpt.timeMode !== 'arr' ? specOf(S.rtDep) : null;
  const viaSpec = legs.length > 1 ? specOf(S.rtOpt.viaDep) : null;
  const arrT = arrSpec?.mins ?? null;
  const depT = depSpec?.mins ?? null;
  const viaDepT = viaSpec?.mins ?? null;
  const specNextDay = !!(arrSpec?.nextDay || depSpec?.nextDay || viaSpec?.nextDay);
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
  if (specNextDay) timeNote = u('specNextDay') + (timeNote ? ' ' + timeNote : '');
  const legLabel = li => li === 0
    ? (depT != null ? u('specDep') : arrT != null ? u('arrCalc') : viaDepT != null ? u('viaDepCalc') : '')
    : (viaDepT != null ? u('viaDepSpec') : u('stayEst'));
  // 実列車への寄せ方向: 到着希望・経由駅出発からの逆算は以前の列車、それ以外は以降の列車
  const legDir = [arrT != null || (viaDepT != null && depT == null) ? 'back' : 'fwd', 'fwd'];
  // 逆算は候補ごとの所要時間で行う(選択中候補の所要で固定すると他候補が希望到着を過ぎる)
  const candStart = (li, r) => {
    if (starts[li] == null) return null;
    if (li === 0 && arrT != null && viaDepT == null)
      return legs.length > 1 ? arrT - (estMin(r) + stay + selMins()[1]) : arrT - estMin(r);
    if (li === 0 && viaDepT != null && depT == null) return viaDepT - stay - estMin(r);
    return starts[li];
  };
  const candPlans = results.map((res, li) => res.list.map(r => depPlan(r, candStart(li, r), legLabel(li), undefined, legDir[li], li === 0 && legs.length === 1 ? arrT : null)));
  const plans = [candPlans[0][selIdx()[0]]];
  if (legs.length > 1) {
    if (starts[1] != null) plans[1] = candPlans[1][selIdx()[1]];
    else if (plans[0].t0 != null) {
      const base = plans[0].t0 + selMins()[0] + stay;
      candPlans[1] = results[1].list.map(r => depPlan(r, null, '', base));
      plans[1] = candPlans[1][selIdx()[1]];
      stayActual = plans[1].t0 != null ? plans[1].t0 - (plans[0].t0 + selMins()[0]) : stay;
    } else { candPlans[1] = results[1].list.map(() => ({ t0: null, kind: 'none', label: u('noDepData') })); plans[1] = candPlans[1][0]; }
  }
  // 経由あり候補の全体像: この区間の候補+滞在+もう一方の選択中区間。
  // 到着希望の逆算は候補ごとの全体所要で計算するので、候補を変えても到着希望に合う。
  const overallFor = (li, cand, candIdx) => {
    if (legs.length < 2) return null;
    const routes = li === 0 ? [cand, selRoutes()[1]] : [selRoutes()[0], cand];
    const legMins = routes.map(estMin);
    const p0 = li === 0 ? candPlans[0][candIdx] : candPlans[0][selIdx()[0]];
    const p1 = li === 1 ? candPlans[1][candIdx] : candPlans[1][selIdx()[1]];
    let stayUsed = stay, dep = null, legStarts = [null, null], note = null;
    if (viaDepT != null) {
      // 両区間とも実列車に寄せた発時刻を使う(経由駅出発は指定以降の列車)
      legStarts = [p0?.t0 ?? null, p1?.t0 ?? null];
      dep = legStarts[0];
      if (legStarts[0] != null && legStarts[1] != null) stayUsed = legStarts[1] - (legStarts[0] + legMins[0]);
      note = p0?.note || p1?.note || null;
    } else if (arrT != null || depT != null) {
      dep = p0?.t0 ?? null;
      note = p0?.note || null;
      if (dep != null) {
        // 2区間目は1区間目の実列車+滞在以降の実列車に寄せ直す
        const p2 = depPlan(routes[1], dep + legMins[0] + stay, '', undefined, 'fwd');
        legStarts = [dep, p2.t0];
        if (p2.t0 != null) stayUsed = p2.t0 - (dep + legMins[0]); else note = p2.note || note;
      }
    } else {
      dep = li === 0 ? candPlans[0][candIdx]?.t0 : plans[0].t0;
      note = (li === 0 ? candPlans[0][candIdx]?.note : plans[0].note) || null;
      if (dep != null) {
        // 選択中の組み合わせでは2区間目の「次の電車」に合わせ、滞在が伸びた分も全体に含める
        const leg2Plan = li === 1 ? candPlans[1][candIdx] : (candIdx === selIdx()[0] ? plans[1] : null);
        if (leg2Plan?.t0 != null) { legStarts = [dep, leg2Plan.t0]; stayUsed = leg2Plan.t0 - (dep + legMins[0]); }
        else if (leg2Plan?.note) { legStarts = [dep, null]; note = leg2Plan.note; }
        else legStarts = [dep, dep + legMins[0] + stay];
      }
    }
    return { via, routes, legMins, stayUsed, dep, legStarts, note,
      totalMins: legMins[0] + stayUsed + legMins[1],
      dm: routes.reduce((a, r) => a + delayMin(r), 0),
      transfers: routes.reduce((a, r) => a + effTransfers(r), 0),
      fare: fareInfoTotal(routes),
      bad: [...new Set(routes.flatMap(delayLinesOf))] };
  };
  const overallHtml = o => !o ? '' : `<p class="rtnote rtvia-total">${esc(o.dep != null
    ? uf('viaOverall', hm(o.dep), hm(o.dep + o.totalMins + o.dm), o.totalMins, o.legMins[0], Math.max(0, o.stayUsed), o.legMins[1]) + ` (${u('arrEstShort')})`
    : uf('viaOverallNoTime', o.totalMins, o.legMins[0], Math.max(0, o.stayUsed), o.legMins[1]))}</p>`
    + (o.note ? `<p class="rtnote rtcand-warn">⚠ ${esc(o.note)}</p>` : '');
  const syncPlansToOverall = () => {
    if (legs.length < 2) return null;
    const o = overallFor(0, selRoutes()[0], selIdx()[0]);
    plans[0] = { ...plans[0], t0: o.legStarts[0] };
    plans[1] = { ...plans[1], t0: o.legStarts[1],
      ...(o.legStarts[1] == null && o.note ? { kind: 'ended', label: u('ended'), note: o.note } : {}) };
    stayActual = o.stayUsed;
    if (viaDepT != null && o.stayUsed < 0 && !timeNote) timeNote = u('viaDepEarly');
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
    el.innerHTML = `<div class="rtdetail">` + gmapsBar(resolveStation(from), resolveStation(to)) + `<div class="rtdetail-head"><button class="btn tonal rtback" data-rtback="1"><span aria-hidden="true">‹</span>${esc(u('backList'))}</button><span class="rtdetail-route">${esc(stName(from))} → ${esc(stName(to))}</span></div>`
      + overallHtml(overallSel) + allNightNoteHtml([depT, arrT, viaDepT]) + dataNoteHtml()
      + (timeNote ? `<p class="rtnote rtoptnote">${esc(timeNote)}</p>` : '') + (res.note ? `<p class="rtnote rtoptnote">${esc(res.note)}</p>` : '')
      + routeCard(r, bad.length ? `${title}(${u('affected')})` : title, '', plans[li])
      + (legs.length > 1 ? `<p class="rtstay"><span aria-hidden="true">🍚</span> ${esc(uf('stayAt', stName(via), Math.max(0, stayActual)))}${plans[0].t0 != null && plans[1].t0 != null ? esc(uf('stayTimes', hm(plans[0].t0 + selMins()[0]), hm(plans[1].t0))) : ''}</p>` : '')
      + `<div class="rtsavebar"><button class="btn tonal rtsave" data-rsave="1"><span aria-hidden="true">★</span>${esc(u('saveMy'))}</button></div></div>`;
    return;
  }
  if (S.rtDetail) S.rtDetail = null;
  let html = gmapsBar(resolveStation(from), resolveStation(to)) + overallHtml(overallSel) + allNightNoteHtml([depT, arrT, viaDepT]) + dataNoteHtml() + gapHtml(results.flatMap(res => res.list)) + (timeNote ? `<p class="rtnote rtoptnote">${esc(timeNote)}</p>` : '');
  results.forEach(({ f, t, list, note }, li) => {
    const sel = selIdx()[li];
    if (note) html += `<p class="rtnote rtoptnote">${esc(note)}</p>`;
    const overalls = legs.length > 1 ? list.map((c, i) => overallFor(li, c, i)) : null;
    const fareVals = overalls ? overalls.map(o => o.fare ? (o.fare.ic ?? o.fare.ticket) : null) : list.map(fareValue);
    const fares = fareVals.filter(v => v != null);
    const fareUnknown = fareVals.some(v => v == null);
    const minFare = list.length > 1 && fares.length && (fares.length > 1 || fareUnknown) ? Math.min(...fares) : null;
    const head = legs.length > 1 ? `${uf('legTitle', li + 1, stName(f), stName(t))} ・ ${uf('candTitle', list.length)}` : uf('candTitle', list.length);
    html += `<h3 class="rtcand-head">${esc(head)}<small>${esc(u('candTap'))}</small></h3><div class="rtcands">${list.map((c, i) => candCard(c, li, i, candPlans[li][i], minFare, i === sel, overalls?.[i] || null, fareUnknown)).join('')}</div>`;
    const primaryBad = delayLinesOf(list[0]);
    if (primaryBad.length && !list.some(c => !delayLinesOf(c).length)) html += `<p class="rtnote">${esc(u('altNone'))}</p>`;
    if (li + 1 < legs.length) html += `<p class="rtstay"><span aria-hidden="true">🍚</span> ${esc(uf('stayAt', stName(via), Math.max(0, stayActual)))}${plans[0].t0 != null && plans[1].t0 != null ? esc(uf('stayTimes', hm(plans[0].t0 + selMins()[0]), hm(plans[1].t0))) : ''}</p>`;
  });
  html += `<div class="rtsavebar"><button class="btn tonal rtsave" data-rsave="1"><span aria-hidden="true">★</span>${esc(u('saveMy'))}</button></div>`;
  el.innerHTML = html;
}
const DATA_BASE = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/';
let odptFare = null, tt = null, extraTried = false;
const trainListCache = new Map(); // trainList結果のキャッシュ(tt読み込み時にクリア)
// 時刻表の新形式(行の6列目=路線ID、7列目=方向)が来ているか。旧形式では
// 他路線混入の絞り込みも手前止まり除外もしない(次発が「なし」になるため)。
let ttHasLineId = false;
const ttDirSigns = new Map(); // `${路線ID}|${方向}` -> 駅順の増える向き(+1/-1)
// 支線エイリアスと系統名の違いを吸収して、時刻表の路線IDが区間の路線と合うか見る
const TT_LINE_ALIAS = { 'tm-marunouchi-branch': 'tm-marunouchi', 'tobu-isesaki-oshiage': 'tobu-isesaki',
  'toei-oedo-branch': 'toei-oedo', 'jr-keiyo-nishifuna': 'jr-keiyo' };
function ttLineMatches(segLine, lid, sg = null) {
  if (!lid) return true; // 旧形式・不明は従来どおり通す
  if (lid === segLine || TT_LINE_ALIAS[segLine] === lid || TT_LINE_ALIAS[lid] === segLine) return true;
  // 武蔵野線の直通区間(西船橋〜南船橋〜海浜幕張)は経路探索用に武蔵野線へ
  // 延ばしてあるが、駅時刻表では京葉線(jr-keiyo)の行として載る。区間が
  // この延伸部の中だけなら京葉線IDの行も武蔵野線の列車として拾う。
  // これが無いと南船橋発府中本町行が「接続列車なし」になり、海浜幕張→
  // 本八幡で市川塩浜まで行って支線で戻る経路が先頭に来る(2027-01-02)。
  if (segLine === 'jr-musashino' && lid === 'jr-keiyo' && sg?.stations?.length
    && sg.stations.every(s => ['西船橋', '南船橋', '新習志野', '幕張豊砂', '海浜幕張'].includes(stNorm(s)))) return true;
  // 上野東京ラインの列車は駅時刻表では高崎線・宇都宮線・東海道線・常磐線として載る
  if (segLine === 'jr-ueno-tokyo')
    return ['jr-ueno-tokyo', 'jr-takasaki', 'jr-utsunomiya', 'jr-tokaido', 'jr-joban-rapid'].includes(lid);
  return false;
}
// 方向IDの意味(駅順のどちら向きか)を、行先が駅順にある行から多数決で学習する。
// 行先が駅順に無い直通列車(東横線の元町・中華街行等)の方向判定に使う。
function buildTtDirSigns() {
  ttDirSigns.clear();
  if (!tt || !S.net) return;
  const votes = new Map();
  for (const [key, rows] of tt) {
    const station = key.split('|')[1];
    for (const [dn, , , , , lid, dir] of rows) {
      if (!lid || !dir || !dn || S.net.net?.loops?.includes(lid)) continue;
      const order = (S.net.lines[lid] || []).map(stNorm);
      const i = order.indexOf(station), k = order.indexOf(stNorm(dn));
      if (i < 0 || k < 0 || k === i) continue;
      const kk = `${lid}|${dir}`, v = votes.get(kk) || [0, 0];
      v[k > i ? 0 : 1]++; votes.set(kk, v);
    }
  }
  for (const [kk, [plus, minus]] of votes) if (plus !== minus) ttDirSigns.set(kk, plus > minus ? 1 : -1);
}
async function loadExtra() {
  if (extraTried) return; extraTried = true;
  try {
    const [f, t, sg] = await Promise.all([fetch(DATA_BASE + 'fares.json').then(r => r.ok ? r.json() : null).catch(() => null), fetch(DATA_BASE + 'timetable.json').then(r => r.ok ? r.json() : null).catch(() => null), fetch(DATA_BASE + 'segment-times.json').then(r => r.ok ? r.json() : null).catch(() => null)]);
    if (f) { odptFare = {}; for (const [co, m] of Object.entries(f.fares)) { odptFare[co] = new Map(Object.entries(m).map(([k, v]) => [k.split('|').map(stNorm).sort().join('|'), v])); } }
    // ヶ/ケ表記ゆれ(霞ヶ関など)でキーが割れないよう正規化キーでマージする
    if (t) { tt = new Map(); for (const [k, v] of Object.entries(t.tt)) { const [co, n] = k.split('|'); const key = `${co}|${stNorm(n)}`; tt.set(key, [...(tt.get(key) || []), ...v]); }
      ttHasLineId = [...tt.values()].some(rows => rows.some(r => r.length > 5 && r[5]));
      trainListCache.clear();
      buildTtDirSigns(); }
    if (sg) segTimesData = sg;
    refreshDuration();
    if (S.view === 'route') renderRtOut(); if (S.view === 'home' && S.homeStation) paintHome();
  } catch (e) { console.warn('extra load failed', e); }
}
// この経路の出発駅・路線に時刻表データがあるか(「列車なし」と「データなし」の区別用)。
// 環状線は方向判定できないためデータなし扱い(nextTrainListと同じ)。
function hasTtData(r, segIdx = 0) {
  const sg = r?.segs?.[segIdx], co = LINE_BY_ID[sg?.line]?.co;
  if (!tt || !co || !(sg.stations?.length > 1)) return false;
  if (S.net?.net?.loops?.includes(sg.line)) return false;
  const rows = tt.get(`${co}|${stNorm(sg.stations[0])}`);
  if (!rows?.length) return false;
  return !ttHasLineId || rows.some(row => ttLineMatches(sg.line, row[5], sg));
}
// 出発駅の時刻表から、base(分)以降の次の電車(dir='fwd')/以前の直前の電車(dir='back')を最大3本。
// ダイヤ区分は base の運行日で引く。データが無ければ null(時刻を捏造しない)
function trainList(r, base, dir = 'fwd', segIdx = 0) {
  const sg = r.segs[segIdx]; if (!sg) return null;
  const cacheKey = `${sg.line}|${stNorm(sg.from)}>${stNorm(sg.to)}|${base}|${dir}`;
  if (trainListCache.has(cacheKey)) return trainListCache.get(cacheKey);
  const out0 = trainListInner(r, base, dir, segIdx);
  if (trainListCache.size > 500) trainListCache.clear();
  trainListCache.set(cacheKey, out0);
  return out0;
}
function trainListInner(r, base, dir = 'fwd', segIdx = 0) {
  const sg = r.segs[segIdx], co = LINE_BY_ID[sg.line]?.co; if (!tt || !(sg.stations?.length > 1)) return null;
  const rows = tt.get(`${co}|${stNorm(sg.stations[0])}`); if (!rows) return null;
  const order = (S.net?.lines?.[sg.line] || []).map(stNorm), i = order.indexOf(stNorm(sg.stations[0])), j = order.indexOf(stNorm(sg.stations[1]));
  // 環状線(山手線)は時刻表データに行先が空の列車が内回り・外回り混在で入っており、
  // 方向を判定できない。行先が付いた列車(大崎行等)もどちらの回りか分からない。
  // 誤った次発(平日昼の渋谷→品川で18:25発等)を出すより、発時刻なし(目安)にする。
  // 生成側で odpt:railDirection を保存するようになったが、実データで値の意味
  // (内回り/外回りの対応)を確認できるまでは方向判定に使わない。
  if (S.net?.net?.loops?.includes(sg.line)) return null;
  const cal = diaCal(dateAtBase(base), sg.line);
  const calOther = diaCal(dateAtBase(base + (dir === 'back' ? -1440 : 1440)), sg.line);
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
  const jt = order.indexOf(stNorm(sg.to)); // 区間の到着駅(手前止まり判定用)
  // 行先が駅順に無い直通列車の方向確認用: 到着駅での同行先・同種別の発時刻
  const destTimes = new Map();
  for (const [dn2, c2, enc2, ty2] of tt.get(`${co}|${stNorm(sg.to)}`) || []) {
    let m2 = 0; const arr = [];
    for (const d of enc2.split(',').map(Number)) { m2 += d; arr.push(m2); }
    destTimes.set(`${dn2}|${ty2 || ''}|${c2}`, arr);
  }
  const segEst = Math.max(2, (sg.stops || 1) * minPerStop(sg.line));
  for (const [dn, c, enc, ty0, paid, lid, dirId] of rows) {
    if ((c !== cal && c !== calOther) || paid) continue; // 有料ライナー・特急は通常候補の次の電車に入れない
    if (sg.line === 'jr-keiyo' && ty0 === '通勤快速') continue; // 2024-03-16廃止。古いデータに残っても出さない
    // 他路線の列車の混入を除く(例: 渋谷の埼京線次発に山手線大崎行が混ざる)。
    // 路線IDが無い旧データでは従来どおり通す。
    if (ttHasLineId && !ttLineMatches(sg.line, lid, sg)) continue;
    const ty = ty0 === '通勤特快' ? '通勤特別快速' : ty0; // JR公式の種別名
    if (!dn) continue; // 行先が空の列車は方向が判定できないので出さない
    const k = order.indexOf(stNorm(dn));
    // 武蔵野線延伸区間で京葉線IDの行を拾う場合、行先が武蔵野線の駅順に
    // 無い列車(東京行・蘇我行等)は京葉線本線の列車なので拾わない。
    // パターン判定で逆向き列車を拾う誤りもこれで防ぐ。
    if (sg.line === 'jr-musashino' && lid === 'jr-keiyo' && k < 0) continue;
    const dirSign = i >= 0 && j >= 0 ? Math.sign(j - i) : 0;
    let ok = k >= 0 && dirSign && Math.sign(k - i) === dirSign;
    // 手前止まり(例: 東京→高尾で八王子行)は除く。ただし路線ID・行先解決が
    // 揃った新データのときだけ。旧データで除くと東横線のように直通列車が
    // 落ちたまま次発が「なし」/大幅に遅い時刻になるため。
    if (ok && ttHasLineId && jt >= 0 && Math.abs(k - i) < Math.abs(jt - i)) ok = false;
    if (!ok && k < 0 && ttHasLineId && lid && dirSign) {
      // 行先がこの路線の駅順に無い直通列車(東横線の元町・中華街行、埼京線の海老名行)。
      // 方向IDの向きが合っていて、停車パターンが分かればそのパターンが
      // 出発駅・到着駅・行先をこの順に通るものだけ拾う(新横浜分岐の海老名行が
      // 横浜方面に混ざるような誤りを避ける)。
      const sign = ttDirSigns.get(`${lid}|${dirId}`);
      if (sign === dirSign) {
        ok = !pats?.length || pats.some(p => (!ty || !p.t || p.t === ty)
          && [sg.from, sg.to, dn].every(n => p.stops.map(stNorm).includes(stNorm(n))));
      }
    }
    let patternOk = false;
    if (!ok && k < 0 && pats?.length) {
      // 行先が駅順に無い直通列車(大宮発大船行、副都心線の元町・中華街行等。旧データでは
      // 行先がローマ字IDのこともある)。同種別の停車パターンが出発駅→到着駅の向きに
      // 両端を通り、到着駅で同行先の発時刻が所要分だけ後に実在する列車だけ拾う
      // (逆向き列車の混入を防ぐ)。これが無いと大宮→上野の次発が昼でも16:58になる。
      patternOk = pats.some(p => { if (ty && p.t && p.t !== ty) return false;
        const st = p.stops.map(stNorm), a = st.indexOf(stNorm(sg.from)), b = st.indexOf(stNorm(sg.to));
        return a >= 0 && b > a; });
      ok = patternOk;
    }
    if (!(ok || throughOk(dn))) continue;
    // 種別の停車パターンが分かっていて、この区間の両端に停まらない種別は除く
    // (例: 土休日の中央線快速は高円寺を通過するので高円寺発の候補に出さない)
    // ただしパターンデータが出発駅を全く含まない場合(土休日の埼京線等、生成側の欠け)は
    // データ不完全としてフィルタしない。全列車が落ちて「発時刻なし」になるため。
    if (ty && pats?.some(p => p.t === ty)
      && pats.some(p => p.stops.map(stNorm).includes(stNorm(sg.from)))
      && !pats.some(p => p.t === ty && p.stops.map(stNorm).includes(stNorm(sg.from)) && p.stops.map(stNorm).includes(stNorm(sg.to)))) continue;
    // 深夜0時台の終電は時刻表データで0:xxと符号化される。発生分の換算と
    // 運行日のダイヤ区分の照合は trainOcc が行う(昼以降は翌0時台として扱う等)。
    let m = 0; for (const d of enc.split(',').map(Number)) { m += d;
      const mm = trainOcc(m, base, c, cal, calOther, dir);
      if (mm == null) continue;
      if (patternOk) {
        const cand = destTimes.get(`${dn}|${ty0 || ''}|${c}`) || [];
        if (!cand.some(t2 => { const delta = ((t2 - m) % 1440 + 1440) % 1440; return delta >= 1 && delta <= segEst * 2 + 15; })) continue;
      }
      out.push([mm, dn, ty || '']); }
  }
  out.sort((a, b) => a[0] - b[0]);
  return out.length ? { list: dir === 'back' ? out.slice(-3) : out.slice(0, 3), cal, station: sg.stations[0] } : null;
}
const nextTrainList = (r, base) => trainList(r, base, 'fwd');
const prevTrainList = (r, base) => trainList(r, base, 'back');
function nextTrains(r, baseIn = null) {
  const base = baseIn != null ? baseIn : nowMinJst();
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
    // 部分運賃: 計算できる会社区間だけ示し、未対応区間と「合計は出せない」旨を明記する
    const parts = farePartialParts(r);
    if (parts?.some(x => x.v) && parts.some(x => !x.v)) {
      const lines = parts.map(x => x.v
        ? `${esc(coName({ co: x.co }))} ${esc(stName(x.from))}→${esc(stName(x.to))} ${esc(uf('ticketFare', x.v.ticket))}${x.v.ic != null ? ` / ${esc(uf('icFare', x.v.ic))}` : ''}`
        : esc(uf('fareUnknownPart', coName({ co: x.co }), stName(x.from), stName(x.to)))).join('<br>');
      return `<p class="rtinfo rtfare"><span class="rtinfo-label">${esc(u('farePartial'))}</span><small class="rtfare-break">${lines}<br>${esc(u('farePartialNote'))}</small></p>`;
    }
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
// iPad Safari等はwebkit接頭辞付きFullscreenのみのことがある(2027-01-02 閉じるボタンが効かない報告)。
// 標準/webkit両対応で取得・開始・終了する。終了は要素判定に頼らず両方試す(判定が外れると無反応になるため)。
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const fsRequest = el => { try { const p = (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el); p?.catch?.(() => {}); } catch {} };
const fsExit = () => { try { document.exitFullscreen?.()?.catch?.(() => {}); } catch {} try { document.webkitExitFullscreen?.(); } catch {} };
const fsSupported = el => !!(el?.requestFullscreen || el?.webkitRequestFullscreen);
const mqDark = () => { try { return matchMedia('(prefers-color-scheme: dark)'); } catch { return null; } };
const applyTheme = v => {
  const r = document.documentElement;
  const eff = v === 'auto' ? (mqDark()?.matches ? 'dark' : 'light') : v;
  r.setAttribute('data-theme', eff);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', eff === 'light' ? '#f2f4f7' : '#000000');
  try { localStorage.setItem('theme', v); } catch {}
};
applyTheme(THEME());
mqDark()?.addEventListener?.('change', () => { if (THEME() === 'auto') applyTheme('auto'); });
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
  const u = $('#upd'); if (u) { const m = dataAgeMin(); u.textContent = S.data?.updatedAt ? `${t('updated')} ${fmtTime(S.data.updatedAt)}${m != null && m >= 2 ? ` (${ageLabel()})` : ''}` : ''; u.classList.toggle('warn', m != null && m > 5); u.classList.toggle('strong', m != null && m > 15); }
  if (S.view === 'home') paintHome();
  else if (S.view === 'status') paintStatus();
  else if (S.view === 'board') paintBoard();
  else if (S.view === 'route' || S.view === 'myroute') { renderRtOut(); renderMy(); }
  else paintSettings();
}
function afterMount() { if (S.view === 'board') { startBoardTimer(); startHost(); } if (S.view === 'route' || S.view === 'home') loadNet(); }

// ---------- イベント ----------
document.addEventListener('change', e => {
  // 経路オプション(経由駅・滞在時間・経由駅出発)と時刻指定は変更したら即検索
  if (['rtVia', 'rtStay', 'rtViaDep', 'rtDep'].includes(e.target.id)) applyRtOpt();
});
document.addEventListener('click', async e => {
  const g = sel => e.target.closest(sel);
  let x;
  if ((x = g('[data-refresh]'))) { return manualRefresh(x); }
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
  if ((x = g('[data-wxcity]'))) { S.wxCity = x.dataset.wxcity; store.set('wxCity', S.wxCity); S.rain = null; refreshRain(); return mount(); }
  if ((x = g('[data-themeset]'))) { applyTheme(x.dataset.themeset); return mount(); }
  if ((x = g('[data-fsset]'))) { setFSMODE(x.dataset.fsset); return mount(); }
  if ((x = g('button[data-lang]'))) { S.lang = x.dataset.lang; store.set('lang', S.lang); return mount(); } // ボード要素自体のdata-lang(表示言語)を拾うと全画面の閉じるボタン等ボード内クリックが言語切替に化ける(2027-01-02)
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
  if ((x = g('[data-rgo]'))) { closeSug(); S.rtDetail = null; S.rt = { from: $('#rtFrom').value.trim(), to: $('#rtTo').value.trim() }; if (S.rtOpt.timeMode === 'arr') { S.rtOpt.arr = $('#rtDep')?.value || ''; saveRtOpt(); } else S.rtDep = $('#rtDep')?.value || ''; return renderRtOut(); }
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
  if ((x = g('[data-stgo]'))) { const n = x.dataset.stgo; if (x.dataset.dir === 'from') S.rt = { ...S.rt, from: n }; else S.rt = { ...S.rt, to: n }; S.rtDetail = null; S.view = 'route'; mount(); $(x.dataset.dir === 'from' ? '#rtTo' : '#rtFrom')?.focus(); return; }
  if ((x = g('[data-stclose]'))) { S.homeStation = null; paintHome(); return; }
  if ((x = g('[data-open]'))) { const id = x.dataset.open; S.group = LINE_BY_ID[id].grp; S.sel = id; S.view = 'status'; mount(); return; }
  if ((x = g('[data-pick]'))) {
    if (e.target.closest('a')) return; // 展開内の公式リンクは通常遷移
    S.sel = S.sel === x.dataset.pick ? null : x.dataset.pick; // アコーディオン開閉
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
    else if (b === 'fullclose') { const el = $('#board'); S.pseudoFs = false; el?.classList.remove('fs', 'pseudo'); fsExit(); }
    else if (b === 'full') { const el = $('#board'); const pseudoOk = FSMODE() === 'ios' && (matchMedia('(display-mode: standalone)').matches || navigator.standalone || !fsSupported(el)); if (fsElement() || S.pseudoFs) { S.pseudoFs = false; el?.classList.remove('fs', 'pseudo'); fsExit(); } else if (pseudoOk) { S.pseudoFs = !S.pseudoFs; el?.classList.toggle('fs', S.pseudoFs); el?.classList.toggle('pseudo', S.pseudoFs); } else if (el) fsRequest(el); }
    return;
  }
  if ((x = g('[data-act]'))) {
    try { x.dataset.act === 'login' ? await FB.signIn() : await FB.signOut(); } catch (err) { console.warn(err); alert(String(err.message || err)); }
  }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; paintStatus(); } });
const onFsChange = () => { $('#board')?.classList.toggle('fs', !!fsElement() || (FSMODE() === 'ios' && S.pseudoFs)); if ($('#quake')) placeQuake(); };
document.addEventListener('fullscreenchange', onFsChange);
document.addEventListener('webkitfullscreenchange', onFsChange);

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
const placeQuake = d => (fsElement() || document.body).appendChild(d || $('#quake'));   // 全画面表示中は全画面の要素の中に入れる(でないと見えない)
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
  const now = new Set(LINES.map(l => l.id).filter(id => ['suspended', 'partial'].includes(statusOf(id)))), prev = S.suspSeen; S.suspSeen = now;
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
  else if (e.key === 'Enter' && e.target.id === 'homeQ' && e.target.value.trim()) { const lm = findLandmark(e.target.value.trim()) || landmarkSuggest(e.target.value.trim(), 1)[0]; S.homeStation = lm ? lmLabel(lm) : e.target.value.trim(); if (lm) e.target.value = S.homeStation; paintHome(); }
  else if (e.key === 'Enter' && (e.target.id === 'rtFrom' || e.target.id === 'rtTo')) document.querySelector('[data-rgo]')?.click();
});
