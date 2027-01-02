// 画面文言。UI用言語は ja/en、自動巡回(駅表示)は7言語。
// mn/az は機械的な訳なので、公開前にネイティブの確認を推奨(docs/SETUP.md参照)。
import { mapVals } from './zhtw.js';
import { EXTRA } from './langs.js';
export const BOARD_LANGS = ['ja', 'en', 'ko', 'zh', 'mn', 'az', 'zh-tw', ...Object.keys(EXTRA)];
export const UI_LANGS = ['ja', 'en', 'zh', 'ko'];
export const LANG_LABEL = { ja:'日本語', en:'English', ko:'한국어', zh:'简体中文', mn:'Монгол', az:'Azərbaycan', 'ja-kobun':'古文体', 'zh-tw':'繁體中文', ...Object.fromEntries(Object.entries(EXTRA).map(([k, v]) => [k, v.label])) };
export const HTML_LANG = { ...Object.fromEntries(Object.entries(EXTRA).map(([k, v]) => [k, v.html])), 'zh-tw':'zh-Hant', ja:'ja','ja-kobun':'ja', en:'en', ko:'ko', zh:'zh-Hans', mn:'mn', az:'az' };

export const STATUS = ['normal','delay','partial','suspended','resumed','other','unknown'];
export const STATUS_ICON = { normal:'○', delay:'△', partial:'△', suspended:'✕', resumed:'△', other:'!', unknown:'–' };

const S = {
  ja:{ normal:'平常運転', delay:'遅延', partial:'一部運転見合わせ', suspended:'運転見合わせ', resumed:'運転再開', other:'お知らせ', unknown:'情報なし' },
  en:{ normal:'Normal', delay:'Delay', partial:'Partially suspended', suspended:'Suspended', resumed:'Resumed', other:'Notice', unknown:'No info' },
  ko:{ normal:'평상 운행', delay:'지연', partial:'일부 운행 중지', suspended:'운행 중지', resumed:'운행 재개', other:'안내', unknown:'정보 없음' },
  zh:{ normal:'正常运行', delay:'延误', partial:'部分暂停运行', suspended:'暂停运行', resumed:'恢复运行', other:'通知', unknown:'暂无信息' },
  mn:{ normal:'Хэвийн', delay:'Хоцролт', partial:'Зарим хэсэгт түр зогссон', suspended:'Түр зогссон', resumed:'Дахин эхэлсэн', other:'Мэдэгдэл', unknown:'Мэдээлэл алга' },
  az:{ normal:'Normal', delay:'Gecikmə', partial:'Qismən dayandırılıb', suspended:'Hərəkət dayandırılıb', resumed:'Hərəkət bərpa olunub', other:'Bildiriş', unknown:'Məlumat yoxdur' },
  'ja-kobun':{ normal:'常のごとし', delay:'遅れあり', partial:'一部運行見合はせ候', suspended:'運行見合はせ候', resumed:'運行再び始まり候', other:'おしらせ', unknown:'便りなし' },
};

const T = {
  ja:{ appTitle:'首都圏 運行情報', home:'ホーム', status:'運行情報', board:'駅表示', settings:'設定', list:'一覧', map:'地図',
    all:'すべて', delayedOnly:'遅延のみ', search:'路線を検索', favorites:'お気に入り路線', noFav:'お気に入り路線はまだありません。路線のハートをタップして追加できます。',
    login:'Googleでログイン', logout:'ログアウト', loginNeeded:'ログインするとお気に入りを端末間で共有できます。',
    updated:'更新', stale:'データが古い可能性があります', demo:'デモデータを表示中', allNormal:'現在、概ね平常通り運転しています。',
    reason:'原因・詳細', noReason:'詳細情報はありません。', lang:'言語', mode:'表示モード', auto:'自動巡回', manual:'操作',
    lineCount:'件', delayLines:'遅延・運休中の路線', pickLine:'路線を選んでください', fbOff:'Firebase未設定(お気に入りはこの端末にのみ保存)',
    jr:'JR', metro:'地下鉄', private:'私鉄ほか', mapNote:'路線図は簡略化した模式図です。', mapPrivateNote:'私鉄の路線図は今後追加予定です。色つきの一覧で表示しています。',
    legend:'凡例', refresh:'運行情報を更新', refreshing:'更新中…', refreshFail:'更新できませんでした。通信を確認してください', favAdd:'お気に入りに追加', favDel:'お気に入りから外す' },
  en:{ appTitle:'Tokyo Area Train Status', home:'Home', status:'Status', board:'Station board', settings:'Settings', list:'List', map:'Map',
    all:'All', delayedOnly:'Delayed only', search:'Search lines', favorites:'Favorite lines', noFav:'No favorites yet. Tap the heart on a line to add it.',
    login:'Sign in with Google', logout:'Sign out', loginNeeded:'Sign in to sync favorites across devices.',
    updated:'Updated', stale:'Data may be out of date', demo:'Showing demo data', allNormal:'All lines are running normally.',
    reason:'Cause / details', noReason:'No details available.', lang:'Language', mode:'Display mode', auto:'Auto cycle', manual:'Manual',
    lineCount:'', delayLines:'Delayed / suspended lines', pickLine:'Select a line', fbOff:'Firebase not configured (favorites are saved on this device only)',
    jr:'JR', metro:'Subway', private:'Private & others', mapNote:'The map is a simplified schematic.', mapPrivateNote:'Private railway maps are coming later. Showing a colored list for now.',
    legend:'Legend', refresh:'Refresh train status', refreshing:'Refreshing…', refreshFail:'Refresh failed. Check your connection', favAdd:'Add to favorites', favDel:'Remove from favorites' },
  // ルート検索・マイルート・天気の4言語対応に合わせた基本文言(他画面の詳細文言は日本語へフォールバック)
  zh:{ appTitle:'首都圈 运行信息', home:'首页', status:'运行信息', board:'车站显示', settings:'设置', list:'列表', map:'地图',
    all:'全部', delayedOnly:'仅延误', search:'搜索线路', favorites:'收藏线路', noFav:'尚无收藏线路。点按线路的心形即可添加。',
    login:'使用 Google 登录', logout:'退出登录', loginNeeded:'登录后可在设备间同步收藏。',
    updated:'更新', stale:'数据可能已过期', demo:'正在显示演示数据', allNormal:'目前基本正常运行。',
    reason:'原因・详情', noReason:'无详细信息。', lang:'语言', mode:'显示模式', auto:'自动轮播', manual:'操作',
    lineCount:'条', delayLines:'延误・停运线路', pickLine:'请选择线路', fbOff:'Firebase未设置（收藏仅保存在此设备）',
    jr:'JR', metro:'地铁', private:'私铁等', mapNote:'线路图为简化示意图。', mapPrivateNote:'私铁线路图今后追加，目前以彩色列表显示。',
    legend:'图例', refresh:'刷新运行信息', refreshing:'刷新中…', refreshFail:'刷新失败，请检查网络', favAdd:'添加到收藏', favDel:'取消收藏' },
  ko:{ appTitle:'수도권 운행 정보', home:'홈', status:'운행 정보', board:'역 표시', settings:'설정', list:'목록', map:'지도',
    all:'전체', delayedOnly:'지연만', search:'노선 검색', favorites:'즐겨찾기 노선', noFav:'즐겨찾기 노선이 아직 없습니다. 노선의 하트를 탭해 추가할 수 있습니다.',
    login:'Google로 로그인', logout:'로그아웃', loginNeeded:'로그인하면 기기 간에 즐겨찾기를 공유할 수 있습니다.',
    updated:'업데이트', stale:'데이터가 오래됐을 수 있습니다', demo:'데모 데이터 표시 중', allNormal:'현재 대체로 평상시처럼 운행하고 있습니다.',
    reason:'원인・상세', noReason:'상세 정보가 없습니다.', lang:'언어', mode:'표시 모드', auto:'자동 순회', manual:'조작',
    lineCount:'건', delayLines:'지연・운행 중단 노선', pickLine:'노선을 선택해 주세요', fbOff:'Firebase 미설정(즐겨찾기는 이 기기에만 저장)',
    jr:'JR', metro:'지하철', private:'사철 등', mapNote:'노선도는 간략화한 모식도입니다.', mapPrivateNote:'사철 노선도는 향후 추가 예정입니다. 색상 목록으로 표시하고 있습니다.',
    legend:'범례', refresh:'운행 정보 새로고침', refreshing:'새로고침 중…', refreshFail:'새로고침 실패. 연결을 확인해 주세요', favAdd:'즐겨찾기에 추가', favDel:'즐겨찾기에서 제거' },
};

// 駅表示用の固定文言(7言語)
const B = {
  ja:{ status:'状況', title:'運行情報', cause:'原因', allNormal:'現在、概ね平常通り運転しています。', noCause:'詳細は各社の案内をご確認ください。' },
  en:{ status:'status', title:'Train Status', cause:'Cause', allNormal:'All lines are running normally.', noCause:'Please check the operator\'s announcements for details.' },
  ko:{ status:'상황', title:'운행 정보', cause:'원인', allNormal:'현재 대체로 평상시처럼 운행하고 있습니다.', noCause:'자세한 내용은 각 철도 회사의 안내를 확인해 주세요.' },
  zh:{ status:'状态', title:'运行信息', cause:'原因', allNormal:'目前基本正常运行。', noCause:'详情请查看各铁路公司的公告。' },
  mn:{ status:'Төлөв', title:'Галт тэргийн мэдээлэл', cause:'Шалтгаан', allNormal:'Одоогоор бүх шугам хэвийн ажиллаж байна.', noCause:'Дэлгэрэнгүйг тухайн компанийн зарлалаас харна уу.' },
  az:{ status:'Vəziyyət', title:'Qatar məlumatı', cause:'Səbəb', allNormal:'Hazırda bütün xətlər normal işləyir.', noCause:'Ətraflı məlumat üçün operatorun elanlarına baxın.' },
  'ja-kobun':{ status:'様子', title:'運行のおしらせ', cause:'ゆゑ', allNormal:'ただいま、おほむね常のごとく運行いたし候。', noCause:'くはしくは各社のおしらせを見たまへ。' },
};

S['zh-tw'] = mapVals(S.zh); B['zh-tw'] = mapVals(B.zh);
for (const [k, v] of Object.entries(EXTRA)) { S[k] = v.S; B[k] = v.B; }
export const tr = (lang, key) => (T[lang] || T.ja)[key] ?? T.ja[key] ?? key;
export const statusLabel = (lang, s) => (S[lang] || S.ja)[s] ?? S.ja[s] ?? s;
export const boardText = (lang, key) => (B[lang] || B.ja)[key];

// 実行時に言語を足す(AIで作った言語)
export function registerLang(id, label, html, dict) {
  if (!BOARD_LANGS.includes(id)) BOARD_LANGS.push(id);
  LANG_LABEL[id] = label; HTML_LANG[id] = html || 'und'; S[id] = dict.S; B[id] = dict.B;
}
