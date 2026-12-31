// 路線マスタ。ブラウザ(ES module)とNode(取得スクリプト)の両方から使う。
// grp: jr=JR東日本 / metro=地下鉄 / private=私鉄・その他
// cov:false = データ元が対応していない可能性が高く「情報なし」表示にする路線

export const COMPANIES = {
  jre:{ja:'JR東日本',en:'JR East',kw:['JR東日本','JR']},
  tm:{ja:'東京メトロ',en:'Tokyo Metro',kw:['東京メトロ','メトロ']},
  toei:{ja:'都営',en:'Toei',kw:['都営']},
  yokosub:{ja:'横浜市営',en:'Yokohama Subway',kw:['横浜市']},
  tobu:{ja:'東武',en:'Tobu',kw:['東武']},
  seibu:{ja:'西武',en:'Seibu',kw:['西武']},
  keisei:{ja:'京成',en:'Keisei',kw:['京成']},
  keio:{ja:'京王',en:'Keio',kw:['京王']},
  odakyu:{ja:'小田急',en:'Odakyu',kw:['小田急']},
  tokyu:{ja:'東急',en:'Tokyu',kw:['東急']},
  keikyu:{ja:'京急',en:'Keikyu',kw:['京急','京浜急行']},
  sotetsu:{ja:'相鉄',en:'Sotetsu',kw:['相鉄','相模鉄道']},
  tx:{ja:'首都圏新都市鉄道',en:'Tsukuba Express',kw:['つくばエクスプレス','首都圏新都市']},
  kanto:{ja:'関東鉄道',en:'Kanto Railway',kw:['関東鉄道']},
  hitachinaka:{ja:'ひたちなか海浜鉄道',en:'Hitachinaka Seaside Railway',kw:['ひたちなか']},
  kashima:{ja:'鹿島臨海鉄道',en:'Kashima Rinkai Railway',kw:['鹿島臨海']},
  tsukuba:{ja:'筑波観光鉄道',en:'Tsukuba Tourist Railway',kw:['筑波']},
  moka:{ja:'真岡鐵道',en:'Moka Railway',kw:['真岡']},
  yagan:{ja:'野岩鉄道',en:'Yagan Railway',kw:['野岩']},
  utsunomiya:{ja:'宇都宮ライトレール',en:'Utsunomiya Light Rail',kw:['宇都宮ライトレール']},
  watarase:{ja:'わたらせ渓谷鐵道',en:'Watarase Keikoku Railway',kw:['わたらせ']},
  joumo:{ja:'上毛電気鉄道',en:'Joumou Electric Railway',kw:['上毛']},
  joshin:{ja:'上信電鉄',en:'Joshin Dentetsu',kw:['上信']},
  chichibu:{ja:'秩父鉄道',en:'Chichibu Railway',kw:['秩父鉄道']},
  srr:{ja:'埼玉高速鉄道',en:'Saitama Rapid Railway',kw:['埼玉高速']},
  shuttle:{ja:'埼玉新都市交通',en:'Saitama New Urban Transit',kw:['埼玉新都市']},
  hokuso:{ja:'北総鉄道',en:'Hokuso Railway',kw:['北総']},
  shibayama:{ja:'芝山鉄道',en:'Shibayama Railway',kw:['芝山']},
  toyo:{ja:'東葉高速鉄道',en:'Toyo Rapid Railway',kw:['東葉高速']},
  ryutetsu:{ja:'流鉄',en:'Ryutetsu',kw:['流鉄']},
  choshi:{ja:'銚子電気鉄道',en:'Choshi Electric Railway',kw:['銚子']},
  kominato:{ja:'小湊鉄道',en:'Kominato Railway',kw:['小湊']},
  isumi:{ja:'いすみ鉄道',en:'Isumi Railway',kw:['いすみ']},
  yamaman:{ja:'山万',en:'Yamaman',kw:['山万']},
  chibamono:{ja:'千葉都市モノレール',en:'Chiba Urban Monorail',kw:['千葉都市']},
  disney:{ja:'舞浜リゾートライン',en:'Disney Resort Line',kw:['ディズニー','舞浜']},
  yurikamome:{ja:'ゆりかもめ',en:'Yurikamome',kw:['ゆりかもめ']},
  rinkai:{ja:'東京臨海高速鉄道',en:'Tokyo Waterfront Area Rapid Transit',kw:['臨海高速','りんかい']},
  tamamono:{ja:'多摩都市モノレール',en:'Tama Monorail',kw:['多摩都市']},
  takao:{ja:'高尾登山電鉄',en:'Takao Tozan Electric Railway',kw:['高尾登山']},
  mitake:{ja:'御岳登山鉄道',en:'Mitake Tozan Railway',kw:['御岳']},
  mm21:{ja:'横浜高速鉄道',en:'Yokohama Minatomirai Railway',kw:['横浜高速']},
  seaside:{ja:'横浜シーサイドライン',en:'Yokohama Seaside Line',kw:['シーサイド']},
  shonanmono:{ja:'湘南モノレール',en:'Shonan Monorail',kw:['湘南モノレール']},
  enoden:{ja:'江ノ島電鉄',en:'Enoshima Electric Railway',kw:['江ノ島電鉄','江ノ電']},
  hakone:{ja:'箱根登山鉄道',en:'Hakone Tozan Railway',kw:['箱根登山','小田急箱根']},
  oyama:{ja:'大山観光電鉄',en:'Oyama Kanko Dentetsu',kw:['大山観光']},
  izuhakone:{ja:'伊豆箱根鉄道',en:'Izuhakone Railway',kw:['伊豆箱根']},
  tokyomono:{ja:'東京モノレール',en:'Tokyo Monorail',kw:['東京モノレール']},
};

export const GROUPS = {
  jr:{ja:'JR',en:'JR'}, metro:{ja:'地下鉄',en:'Subway'}, private:{ja:'私鉄ほか',en:'Private'},
};

const raw = [];
// L(id, 会社, 路線名, English, 色, グループ, {alt:[別名], odpt:'ODPT id', cov:false})
const L = (id, co, ja, en, color, grp, o = {}) => raw.push({ id, co, ja, en, color, grp, alt: o.alt || [], odpt: o.odpt || null, cov: o.cov !== false });

// ---- JR東日本 首都圏 ----
const J = (id, ja, en, color, o) => L(id, 'jre', ja, en, color, 'jr', o);
J('jr-yamanote','山手線','Yamanote Line','#9acd32');
J('jr-keihin-tohoku','京浜東北線','Keihin-Tohoku Line','#00b2e5',{alt:['京浜東北・根岸線','根岸線']});
J('jr-saikyo','埼京線','Saikyo Line','#00ac9a',{alt:['川越線']});
J('jr-chuo-rapid','中央線快速電車','Chuo Line (Rapid)','#f15a22',{alt:['中央線','中央線快速']});
J('jr-chuo-sobu','中央・総武線各駅停車','Chuo-Sobu Line (Local)','#ffd400',{alt:['総武線各駅停車','中央・総武線']});
J('jr-sobu-rapid','総武線快速','Sobu Line (Rapid)','#0067c0',{alt:['横須賀・総武快速線','総武快速線']});
J('jr-joban-rapid','常磐線快速電車','Joban Line (Rapid)','#00b261',{alt:['常磐線']});
J('jr-joban-local','常磐線各駅停車','Joban Line (Local)','#8fc31f',{alt:['常磐緩行線']});
J('jr-ueno-tokyo','上野東京ライン','Ueno-Tokyo Line','#e60012');
J('jr-shonan-shinjuku','湘南新宿ライン','Shonan-Shinjuku Line','#e21f26');
J('jr-takasaki','高崎線','Takasaki Line','#f68b1e');
J('jr-utsunomiya','宇都宮線','Utsunomiya Line','#f68b1e',{alt:['東北本線']});
J('jr-tokaido','東海道線','Tokaido Line','#f68b1e');
J('jr-yokosuka','横須賀線','Yokosuka Line','#1069b4');
J('jr-nambu','南武線','Nambu Line','#ffd400');
J('jr-yokohama','横浜線','Yokohama Line','#9acd32');
J('jr-keiyo','京葉線','Keiyo Line','#c9242f');
J('jr-musashino','武蔵野線','Musashino Line','#f15a22');
J('jr-ome','青梅線','Ome Line','#f15a22');
J('jr-itsukaichi','五日市線','Itsukaichi Line','#f15a22');
J('jr-hachiko','八高線','Hachiko Line','#a9a9a9');
J('jr-sagami','相模線','Sagami Line','#00a99d');
J('jr-tsurumi','鶴見線','Tsurumi Line','#ffd400');
J('jr-sobu-main','総武本線','Sobu Main Line','#0067c0');
J('jr-narita','成田線','Narita Line','#00a95c');
J('jr-uchibo','内房線','Uchibo Line','#e60012');
J('jr-sotobo','外房線','Sotobo Line','#e60012');
J('jr-kururi','久留里線','Kururi Line','#9acd32');
J('jr-togane','東金線','Togane Line','#f68b1e');
J('jr-kashima','鹿島線','Kashima Line','#0067c0');
J('jr-narita-abiko','成田線（我孫子支線）','Narita Line (Abiko Branch)','#00a95c',{alt:['成田線我孫子支線']});
J('jr-narita-airport','成田線（空港支線）','Narita Line (Airport Branch)','#00a95c',{alt:['成田線空港支線']});
J('jr-mito','水戸線','Mito Line','#a9a9a9');
J('jr-ryomo','両毛線','Ryomo Line','#a9a9a9');
J('jr-nikko','日光線','Nikko Line','#a9a9a9');

// ---- 地下鉄 ----
const M = (id, ja, en, color, odpt) => L(id, 'tm', ja, en, color, 'metro', { odpt });
M('tm-ginza','銀座線','Ginza Line','#ff9500','odpt.Railway:TokyoMetro.Ginza');
M('tm-marunouchi','丸ノ内線','Marunouchi Line','#f62e36','odpt.Railway:TokyoMetro.Marunouchi');
M('tm-hibiya','日比谷線','Hibiya Line','#b5b5ac','odpt.Railway:TokyoMetro.Hibiya');
M('tm-tozai','東西線','Tozai Line','#009bbf','odpt.Railway:TokyoMetro.Tozai');
M('tm-chiyoda','千代田線','Chiyoda Line','#00bb85','odpt.Railway:TokyoMetro.Chiyoda');
M('tm-yurakucho','有楽町線','Yurakucho Line','#c1a470','odpt.Railway:TokyoMetro.Yurakucho');
M('tm-hanzomon','半蔵門線','Hanzomon Line','#8f76d6','odpt.Railway:TokyoMetro.Hanzomon');
M('tm-namboku','南北線','Namboku Line','#00ada9','odpt.Railway:TokyoMetro.Namboku');
M('tm-fukutoshin','副都心線','Fukutoshin Line','#9c5e31','odpt.Railway:TokyoMetro.Fukutoshin');
const T = (id, ja, en, color, odpt, o = {}) => L(id, 'toei', ja, en, color, 'metro', { odpt, ...o });
T('toei-asakusa','浅草線','Asakusa Line','#e85298','odpt.Railway:Toei.Asakusa');
T('toei-mita','三田線','Mita Line','#0079c2','odpt.Railway:Toei.Mita');
T('toei-shinjuku','新宿線','Shinjuku Line','#6cbb5a','odpt.Railway:Toei.Shinjuku');
T('toei-oedo','大江戸線','Oedo Line','#b6007a','odpt.Railway:Toei.Oedo');
L('toei-arakawa','toei','荒川線(東京さくらトラム)','Arakawa Line (Tokyo Sakura Tram)','#d4546a','private',{odpt:'odpt.Railway:Toei.Arakawa',alt:['都電荒川線','東京さくらトラム']});
L('nippori-toneri','toei','日暮里・舎人ライナー','Nippori-Toneri Liner','#e8a000','private',{alt:['日暮里・舎人ライナー'],odpt:'odpt.Railway:Toei.NipporiToneri'});
L('yokosub-blue','yokosub','ブルーライン','Blue Line','#0079c2','metro');
L('yokosub-green','yokosub','グリーンライン','Green Line','#6cbb5a','metro');
L('srr','srr','埼玉高速鉄道線','Saitama Rapid Railway Line','#0079c2','metro',{alt:['埼玉高速鉄道']});

// ---- 私鉄ほか ----
const P = (id, co, ja, en, color, o) => L(id, co, ja, en, color, 'private', o);
// 東武
P('tobu-isesaki','tobu','伊勢崎線(東武スカイツリーライン)','Isesaki Line (Skytree Line)','#0f6cb6',{alt:['伊勢崎線','東武スカイツリーライン','スカイツリーライン']});
P('tobu-kameido','tobu','亀戸線','Kameido Line','#0f6cb6');
P('tobu-daishi','tobu','大師線','Daishi Line','#0f6cb6');
P('tobu-sano','tobu','佐野線','Sano Line','#0f6cb6');
P('tobu-kiryu','tobu','桐生線','Kiryu Line','#0f6cb6');
P('tobu-koizumi','tobu','小泉線','Koizumi Line','#0f6cb6');
P('tobu-nikko','tobu','日光線','Nikko Line','#0f6cb6');
P('tobu-utsunomiya','tobu','宇都宮線','Utsunomiya Line','#0f6cb6');
P('tobu-kinugawa','tobu','鬼怒川線','Kinugawa Line','#0f6cb6');
P('tobu-noda','tobu','野田線(東武アーバンパークライン)','Noda Line (Urban Park Line)','#0f6cb6',{alt:['野田線','東武アーバンパークライン','アーバンパークライン']});
P('tobu-tojo','tobu','東上本線','Tojo Line','#0f6cb6',{alt:['東上線']});
P('tobu-ogose','tobu','越生線','Ogose Line','#0f6cb6');
// 西武
P('seibu-ikebukuro','seibu','池袋線','Ikebukuro Line','#f08300');
P('seibu-chichibu','seibu','秩父線','Chichibu Line','#f08300');
P('seibu-yurakucho','seibu','有楽町線','Yurakucho Line','#f08300');
P('seibu-toshima','seibu','豊島線','Toshima Line','#f08300');
P('seibu-sayama','seibu','狭山線','Sayama Line','#f08300');
P('seibu-yamaguchi','seibu','山口線','Yamaguchi Line','#f08300');
P('seibu-shinjuku','seibu','新宿線','Shinjuku Line','#1e3a8a');
P('seibu-haijima','seibu','拝島線','Haijima Line','#1e3a8a');
P('seibu-tamako','seibu','多摩湖線','Tamako Line','#1e3a8a');
P('seibu-kokubunji','seibu','国分寺線','Kokubunji Line','#1e3a8a');
P('seibu-seibuen','seibu','西武園線','Seibuen Line','#1e3a8a');
P('seibu-tamagawa','seibu','多摩川線','Tamagawa Line','#1e3a8a');
// 京成
P('keisei-main','keisei','本線','Main Line','#0066b3',{alt:['京成本線']});
P('keisei-oshiage','keisei','押上線','Oshiage Line','#0066b3');
P('keisei-kanamachi','keisei','金町線','Kanamachi Line','#0066b3');
P('keisei-chiba','keisei','千葉線','Chiba Line','#0066b3');
P('keisei-chihara','keisei','千原線','Chihara Line','#0066b3');
P('keisei-higashinarita','keisei','東成田線','Higashi-Narita Line','#0066b3');
P('keisei-narita-airport','keisei','成田空港線(成田スカイアクセス線)','Narita Airport Line (Sky Access)','#f08300',{alt:['成田スカイアクセス線','成田スカイアクセス','成田空港線']});
P('keisei-matsudo','keisei','松戸線','Matsudo Line','#0066b3');
// 京王
P('keio-main','keio','京王線','Keio Line','#dd0077');
P('keio-new','keio','京王新線','Keio New Line','#dd0077');
P('keio-sagamihara','keio','相模原線','Sagamihara Line','#dd0077');
P('keio-keibajo','keio','競馬場線','Keibajo Line','#dd0077');
P('keio-dobutsuen','keio','動物園線','Dobutsuen Line','#dd0077');
P('keio-takao','keio','高尾線','Takao Line','#dd0077');
P('keio-inokashira','keio','井の頭線','Inokashira Line','#1e3a8a');
// 小田急
P('odakyu-odawara','odakyu','小田原線','Odawara Line','#1e6bb8');
P('odakyu-enoshima','odakyu','江ノ島線','Enoshima Line','#1e6bb8');
P('odakyu-tama','odakyu','多摩線','Tama Line','#1e6bb8');
// 東急
P('tokyu-toyoko','tokyu','東横線','Toyoko Line','#da0442');
P('tokyu-meguro','tokyu','目黒線','Meguro Line','#009cd2');
P('tokyu-shinyokohama','tokyu','新横浜線','Shin-Yokohama Line','#da0442');
P('tokyu-denentoshi','tokyu','田園都市線','Den-en-toshi Line','#00a95c');
P('tokyu-oimachi','tokyu','大井町線','Oimachi Line','#f18c43');
P('tokyu-ikegami','tokyu','池上線','Ikegami Line','#ee86a7');
P('tokyu-tamagawa','tokyu','多摩川線','Tamagawa Line','#ae0378');
P('tokyu-kodomonokuni','tokyu','こどもの国線','Kodomonokuni Line','#0067c0');
P('tokyu-setagaya','tokyu','世田谷線','Setagaya Line','#fcc800');
// 京急
P('keikyu-main','keikyu','本線','Main Line','#00a0e9',{alt:['京急本線']});
P('keikyu-airport','keikyu','空港線','Airport Line','#00a0e9');
P('keikyu-daishi','keikyu','大師線','Daishi Line','#00a0e9');
P('keikyu-zushi','keikyu','逗子線','Zushi Line','#00a0e9');
P('keikyu-kurihama','keikyu','久里浜線','Kurihama Line','#00a0e9');
// 相鉄
P('sotetsu-main','sotetsu','本線','Main Line','#1c3f94',{alt:['相鉄本線']});
P('sotetsu-izumino','sotetsu','いずみ野線','Izumino Line','#1c3f94');
P('sotetsu-atsugi','sotetsu','厚木線','Atsugi Line','#1c3f94',{cov:false});
P('sotetsu-shinyokohama','sotetsu','新横浜線','Shin-Yokohama Line','#1c3f94');
// 茨城・栃木・群馬・埼玉・千葉・その他
P('tx','tx','つくばエクスプレス線','Tsukuba Express','#1e3a8a',{alt:['つくばエクスプレス']});
P('kanto-joso','kanto','常総線','Joso Line','#e60012');
P('kanto-ryugasaki','kanto','竜ヶ崎線','Ryugasaki Line','#e60012',{cov:false});
P('hitachinaka-minato','hitachinaka','湊線','Minato Line','#f08300',{cov:false});
P('kashima-oarai','kashima','大洗鹿島線','Oarai Kashima Line','#0067c0',{cov:false});
P('tsukuba-cable','tsukuba','筑波山鋼索鉄道線(筑波山ケーブルカー)','Mt. Tsukuba Cable Car','#6b7280',{cov:false});
P('moka','moka','真岡線','Moka Line','#0f6cb6',{cov:false});
P('yagan','yagan','会津鬼怒川線','Aizu-Kinugawa Line','#0f6cb6',{cov:false});
P('utsunomiya-lrt','utsunomiya','宇都宮芳賀ライトレール線','Utsunomiya Haga Light Rail','#f2c200',{alt:['宇都宮芳賀ライトレール'],cov:false});
P('watarase','watarase','わたらせ渓谷線','Watarase Keikoku Line','#00a95c',{cov:false});
P('joumo','joumo','上毛線','Joumo Line','#e60012',{cov:false});
P('joshin','joshin','上信線','Joshin Line','#e60012',{cov:false});
P('chichibu','chichibu','秩父本線','Chichibu Main Line','#0f6cb6',{alt:['秩父線']});
P('shuttle','shuttle','伊奈線(ニューシャトル)','Ina Line (New Shuttle)','#f08300',{alt:['ニューシャトル','伊奈線']});
P('hokuso','hokuso','北総線','Hokuso Line','#f08300');
P('shibayama','shibayama','芝山鉄道線','Shibayama Railway Line','#f08300',{cov:false});
P('toyo','toyo','東葉高速線','Toyo Rapid Line','#00a95c',{alt:['東葉高速鉄道']});
P('ryutetsu','ryutetsu','流山線','Nagareyama Line','#e60012',{cov:false});
P('choshi','choshi','銚子電気鉄道線','Choshi Electric Railway','#e60012',{cov:false});
P('kominato','kominato','小湊鉄道線','Kominato Line','#f08300',{cov:false});
P('isumi','isumi','いすみ線','Isumi Line','#f2c200',{cov:false});
P('yamaman','yamaman','ユーカリが丘線','Yukarigaoka Line','#00a95c',{cov:false});
P('chiba-mono-1','chibamono','1号線','Chiba Monorail Line 1','#00a95c',{cov:false});
P('chiba-mono-2','chibamono','2号線','Chiba Monorail Line 2','#00a95c',{cov:false});
P('disney','disney','ディズニーリゾートライン','Disney Resort Line','#e60012',{cov:false});
P('yurikamome','yurikamome','東京臨海新交通臨海線(ゆりかもめ)','Yurikamome','#0067c0',{alt:['ゆりかもめ']});
P('rinkai','rinkai','りんかい線','Rinkai Line','#0067c0');
P('tama-mono','tamamono','多摩都市モノレール線','Tama Monorail','#f08300',{alt:['多摩モノレール']});
P('takao-cable','takao','高尾登山電鉄ケーブルカー','Takao Cable Car','#6b7280',{cov:false});
P('mitake-cable','mitake','御岳登山鉄道ケーブルカー','Mitake Cable Car','#6b7280',{cov:false});
P('minatomirai','mm21','みなとみらい線','Minatomirai Line','#1e3a8a');
P('seaside','seaside','金沢シーサイドライン','Kanazawa Seaside Line','#0079c2');
P('shonan-mono','shonanmono','江の島線','Enoshima Line','#00a95c',{alt:['湘南モノレール']});
P('enoden','enoden','江ノ島電鉄線','Enoden','#0f6cb6',{alt:['江ノ電','江ノ島電鉄']});
P('hakone-tozan','hakone','小田急箱根鉄道線(箱根登山電車)','Hakone Tozan Railway','#e60012',{alt:['箱根登山電車','箱根登山鉄道線']});
P('hakone-cable','hakone','小田急箱根鋼索線(箱根登山ケーブルカー)','Hakone Tozan Cable Car','#e60012',{cov:false});
P('oyama-cable','oyama','大山鋼索線(大山ケーブルカー)','Oyama Cable Car','#6b7280',{cov:false});
P('daiyuzan','izuhakone','大雄山線','Daiyuzan Line','#0067c0',{cov:false});
// 東京モノレール(運行情報・時刻表・運賃データなし。経路検索用の静的補完)
P('tokyo-mono','tokyomono','東京モノレール羽田空港線','Tokyo Monorail Haneda Airport Line','#003686',{cov:false,alt:['東京モノレール','羽田空港線']});

// 同名・紛らわしい路線名には会社名を付ける(例: 西武有楽町線 / 京急本線)。元の名前は alt に残して照合に使う
{
  const cnt = {}; for (const l of raw) cnt[l.ja] = (cnt[l.ja] || 0) + 1;
  const GENERIC = /^(本線|空港線|大師線|多摩線|多摩川線|新横浜線|新宿線|有楽町線|日光線|宇都宮線)$/;
  const PRE = { jre: 'JR', tm: '東京メトロ' };
  for (const l of raw) {
    const c = COMPANIES[l.co]; if (!c) continue;
    if (cnt[l.ja] > 1 || GENERIC.test(l.ja) || l.co === 'keikyu') {
      const pre = PRE[l.co] || c.ja, ep = (c.en || '').replace(/^JR East$/, 'JR');
      l.alt = [l.ja, ...l.alt]; l.ja = pre + l.ja; l.en = ep ? `${ep} ${l.en}` : l.en;
    }
  }
}
// 運行情報の区分: JR / JR情報なし / 都営 / 東京メトロ / 京急 / 京王 / 京成 / 小田急 / 西武 / 東武 / 相鉄 / 東急 / その他 / 情報なし
// 「情報なし」= このアプリで運行情報を取得できない路線(JR以外)。JRのうち情報がないものは「JR情報なし」
{
  const NAMED = { toei: '都営', tm: '東京メトロ', keikyu: '京急', keio: '京王', keisei: '京成', odakyu: '小田急', seibu: '西武', tobu: '東武', sotetsu: '相鉄', tokyu: '東急' };
  const EN = { jr: 'JR', jrno: 'JR (no info)', toei: 'Toei', tm: 'Tokyo Metro', keikyu: 'Keikyu', keio: 'Keio', keisei: 'Keisei', odakyu: 'Odakyu', seibu: 'Seibu', tobu: 'Tobu', sotetsu: 'Sotetsu', tokyu: 'Tokyu', other: 'Others', none: 'No info' };
  const JA = { jr: 'JR', jrno: 'JR情報なし', ...NAMED, other: 'その他', none: '情報なし' };
  for (const l of raw) l.grp = l.co === 'jre' ? (l.cov ? 'jr' : 'jrno') : NAMED[l.co] ? l.co : (l.cov ? 'other' : 'none');
  for (const k of Object.keys(GROUPS)) delete GROUPS[k];
  for (const k of ['jr', 'jrno', 'toei', 'tm', 'keikyu', 'keio', 'keisei', 'odakyu', 'seibu', 'tobu', 'sotetsu', 'tokyu', 'other', 'none'])
    if (raw.some(l => l.grp === k)) GROUPS[k] = { ja: JA[k], en: EN[k] };
}
export const LINES = raw;
export const LINE_BY_ID = Object.fromEntries(raw.map(l => [l.id, l]));
// 経路検索用の支線(京葉線 東京〜西船橋)。運行情報一覧には出さないので LINES には入れず、名前・色だけ京葉線と共通にする
if (LINE_BY_ID['jr-keiyo']) LINE_BY_ID['jr-keiyo-nishifuna'] = { ...LINE_BY_ID['jr-keiyo'], id: 'jr-keiyo-nishifuna' };
// 経路検索用の支線(方南町支線・押上–曳舟・大江戸線放射部)。運行情報一覧には出さない
for (const [branch, base] of [['tm-marunouchi-branch', 'tm-marunouchi'], ['tobu-isesaki-oshiage', 'tobu-isesaki'], ['toei-oedo-branch', 'toei-oedo']])
  if (LINE_BY_ID[base]) LINE_BY_ID[branch] = { ...LINE_BY_ID[base], id: branch };
export const displayName = (l, lang = 'ja') => {
  const c = COMPANIES[l.co];
  if (lang === 'ja') return l.co === 'jre' ? l.ja : l.ja;
  return l.en;
};
export const companyName = (l, lang = 'ja') => (COMPANIES[l.co] ? COMPANIES[l.co][lang === 'ja' ? 'ja' : 'en'] : '');
