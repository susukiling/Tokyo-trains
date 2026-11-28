// JR首都圏の模式路線図(1700x1100)。直線と45度だけで描き、並走する路線は束ねる。
// 実際の位置関係を簡略化した自作の図です(JR東日本の路線図のトレースではありません)。
import { offset as off } from './geom.js';

// ---- 幹線(中心線) ----
const YAM = [[800,380],[1000,380],[1060,440],[1060,660],[1000,720],[800,720],[740,660],[740,440],[800,380]];
const N = [[1060,580],[1060,440],[1000,380],[940,320],[940,200],[900,160]];     // 東京→北(大宮)
const S = [[1060,580],[1060,700],[1000,760],[1000,880],[960,920],[100,920]];    // 東京→南西(小田原)
const S_OFUNA = [[1060,580],[1060,700],[1000,760],[1000,880],[960,920],[560,920]];
const rev = a => [...a].reverse();
const SAIKYO = [[900,720],[800,720],[740,660],[740,440],[800,380],[900,280],[900,170],[860,140],[700,140]];

const LINES = [
  ['jr-yamanote',        YAM],
  ['jr-keihin-tohoku',   off([...rev(N), ...S_OFUNA.slice(1)], 14)],
  ['jr-ueno-tokyo',      off(N, 14)],
  ['jr-takasaki',        off([...N, [840,100], [440,100]], 28)],
  ['jr-utsunomiya',      off([...N, [960,100], [1300,100]], 42)],
  ['jr-saikyo',          off(SAIKYO, -16)],
  ['jr-shonan-shinjuku', [[100,892], [900,892], [900,750], ...off(SAIKYO, -30)]],
  ['jr-chuo-rapid',      [[80,580], [1060,580]]],
  ['jr-chuo-sobu',       [[560,604], [780,604], [864,520], [1160,520], [1200,560], [1560,560]]],
  ['jr-sobu-rapid',      [[1060,580], [1200,580], [1560,580]]],
  ['jr-joban-rapid',     [[1060,470], [1100,430], [1160,430], [1200,390], [1500,390]]],
  ['jr-joban-local',     off([[1160,430], [1200,390], [1500,390]], 14)],
  ['jr-tokaido',         off(S, -14)],
  ['jr-yokosuka',        [...off(S_OFUNA, -28), [520,988], [520,1060]]],
  ['jr-nambu',           [[340,580], [340,620], [380,660], [380,780], [440,840], [1000,840]]],
  ['jr-yokohama',        [[880,920], [780,820], [500,820], [300,620], [240,620], [200,580]]],
  ['jr-keiyo',           [[1060,600], [1120,600], [1160,640], [1400,640], [1440,680], [1440,860]]],
  ['jr-musashino',       [[380,700], [420,660], [420,380], [500,300], [1260,300], [1340,380], [1340,520], [1360,560]]],
  ['jr-ome',             [[340,580], [300,540], [300,500], [160,500], [120,460]]],
];

// key|日本語|English|x|y|M(大)/m(小)
const ST = `
tokyo|東京|Tokyo|1060|580|M
ueno|上野|Ueno|1060|470|M
akihabara|秋葉原|Akihabara|1060|520|M
shinjuku|新宿|Shinjuku|740|580|M
ikebukuro|池袋|Ikebukuro|830|380|M
shibuya|渋谷|Shibuya|770|690|M
shinagawa|品川|Shinagawa|1030|735|M
akabane|赤羽|Akabane|960|340|M
omiya|大宮|Omiya|900|160|M
kawagoe|川越|Kawagoe|700|140|M
kumagaya|熊谷|Kumagaya|440|72|M
koga|古河|Koga|1300|142|M
takao|高尾|Takao|80|580|M
hachioji|八王子|Hachioji|180|580|M
tachikawa|立川|Tachikawa|340|580|M
kinshicho|錦糸町|Kinshicho|1240|560|M
funabashi|船橋|Funabashi|1440|560|M
chiba|千葉|Chiba|1560|560|M
kitasenju|北千住|Kita-Senju|1200|390|M
toride|取手|Toride|1500|390|M
soga|蘇我|Soga|1440|860|M
kawasaki|川崎|Kawasaki|1000|840|M
yokohama|横浜|Yokohama|880|920|M
ofuna|大船|Ofuna|560|920|M
odawara|小田原|Odawara|100|920|M
kurihama|久里浜|Kurihama|520|1060|M
hashimoto|橋本|Hashimoto|300|620|M
okutama|奥多摩|Okutama|120|460|M
ochanomizu|御茶ノ水|Ochanomizu|950|580|m
yotsuya|四ツ谷|Yotsuya|840|580|m
takadanobaba|高田馬場|Takadanobaba|740|480|m
shimbashi|新橋|Shimbashi|1060|640|m
osaki|大崎|Osaki|900|720|m
urawa|浦和|Urawa|940|240|m
minamiurawa|南浦和|Minami-Urawa|940|300|m
nishikokubunji|西国分寺|Nishi-Kokubunji|420|580|m
kokubunji|国分寺|Kokubunji|530|580|m
kichijoji|吉祥寺|Kichijoji|620|580|m
nakano|中野|Nakano|690|580|m
mitaka|三鷹|Mitaka|560|604|m
nishifunabashi|西船橋|Nishi-Funabashi|1360|560|m
matsudo|松戸|Matsudo|1270|390|m
shinmatsudo|新松戸|Shin-Matsudo|1345|390|m
minaminagareyama|南流山|Minami-Nagareyama|1300|340|m
kashiwa|柏|Kashiwa|1420|390|m
shinkiba|新木場|Shin-Kiba|1240|640|m
maihama|舞浜|Maihama|1340|640|m
kaihinmakuhari|海浜幕張|Kaihin-Makuhari|1440|750|m
fujisawa|藤沢|Fujisawa|440|920|m
chigasaki|茅ケ崎|Chigasaki|320|920|m
hiratsuka|平塚|Hiratsuka|240|920|m
kozu|国府津|Kozu|170|920|m
kamakura|鎌倉|Kamakura|520|990|m
zushi|逗子|Zushi|520|1025|m
musashikosugi|武蔵小杉|Musashi-Kosugi|600|840|m
shinyokohama|新横浜|Shin-Yokohama|720|820|m
noborito|登戸|Noborito|380|760|m
fuchuhommachi|府中本町|Fuchu-Hommachi|380|700|m
machida|町田|Machida|450|770|m
niiza|新座|Niiza|420|430|m
otsuka|大塚|Otsuka|900|380|m
sugamo|巣鴨|Sugamo|950|380|m
komagome|駒込|Komagome|985|382|m
tabata|田端|Tabata|1030|410|m
nishinippori|西日暮里|Nishi-Nippori|1045|425|m
nippori|日暮里|Nippori|1060|440|m
uguisudani|鶯谷|Uguisudani|1060|490|m
okachimachi|御徒町|Okachimachi|1060|500|m
kanda|神田|Kanda|1060|550|m
yurakucho|有楽町|Yurakucho|1060|610|m
hamamatsucho|浜松町|Hamamatsucho|1060|675|m
tamachi|田町|Tamachi|1040|700|m
gotanda|五反田|Gotanda|850|720|m
meguro|目黒|Meguro|825|720|m
ebisu|恵比寿|Ebisu|795|720|m
harajuku|原宿|Harajuku|740|630|m
yoyogi|代々木|Yoyogi|740|600|m
shinokubo|新大久保|Shin-Okubo|740|520|m
mejiro|目白|Mejiro|752|420|m
toyoda|豊田|Toyoda|240|580|m
hino|日野|Hino|290|580|m
kunitachi|国立|Kunitachi|385|580|m
musashikoganei|武蔵小金井|Musashi-Koganei|475|580|m
ogikubo|荻窪|Ogikubo|655|580|m
hodogaya|保土ケ谷|Hodogaya|830|920|m
higashitotsuka|東戸塚|Higashi-Totsuka|680|920|m
totsuka|戸塚|Totsuka|610|920|m
tsujido|辻堂|Tsujido|385|920|m
ninomiya|二宮|Ninomiya|205|920|m
minamisenju|南千住|Minami-Senju|1130|430|m
abiko|我孫子|Abiko|1465|390|m
hatchobori|八丁堀|Hatchobori|1090|600|m
shiomi|潮見|Shiomi|1190|640|m
shinurayasu|新浦安|Shin-Urayasu|1385|640|m
chibaminato|千葉みなと|Chiba-Minato|1440|820|m
mizonokuchi|溝ノ口|Mizonokuchi|500|840|m
musashinakahara|武蔵中原|Musashi-Nakahara|690|840|m
shitte|尻手|Shitte|860|840|m
kitaasaka|北朝霞|Kita-Asaka|620|300|m
musashiurawa|武蔵浦和|Musashi-Urawa|770|300|m
higashiurawa|東浦和|Higashi-Urawa|1010|300|m
laketown|越谷レイクタウン|Koshigaya Laketown|1120|300|m
yoshikawaminami|吉川美南|Yoshikawa-Minami|1200|300|m
ome|青梅|Ome|240|500|m
`;

const stations = ST.trim().split('\n').map(l => {
  const [key, ja, en, x, y, f] = l.split('|');
  return { key, ja, en, xy: [+x, +y], major: f === 'M' };
});

export const MAP_JR = {
  id: 'jr', w: 1700, h: 1100, style: 'pill', sw: 10,
  lines: LINES.map(([id, pts]) => ({ id, pts })),
  stations,
  view: { cx: 0.5, cy: 0.5, zoom: 1.25 },
};
