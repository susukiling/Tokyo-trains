// 路線図データ。駅の概略緯度経度から投影した「簡略模式図」です(測量精度ではありません)。
// 駅: key|日本語|English|緯度|経度|M(主要駅=縮小時もラベル表示)
// 路線: [路線ID, 平行オフセットpx, '駅key 駅key ...']  ※路線IDは lines.js のもの
// 描画されない路線(青梅線など)は地図の下に「地図未掲載の路線」として一覧表示されます。

const JR_ST = `
tokyo|東京|Tokyo|35.6812|139.7671|M
kanda|神田|Kanda|35.6918|139.7709
akihabara|秋葉原|Akihabara|35.6984|139.7731
ochanomizu|御茶ノ水|Ochanomizu|35.6993|139.7653
yotsuya|四ツ谷|Yotsuya|35.6861|139.7300
shinjuku|新宿|Shinjuku|35.6896|139.7006|M
yoyogi|代々木|Yoyogi|35.6830|139.7020
shibuya|渋谷|Shibuya|35.6580|139.7016|M
ebisu|恵比寿|Ebisu|35.6467|139.7101
meguro|目黒|Meguro|35.6339|139.7158
gotanda|五反田|Gotanda|35.6262|139.7237
osaki|大崎|Osaki|35.6197|139.7286
shinagawa|品川|Shinagawa|35.6285|139.7387|M
hamamatsucho|浜松町|Hamamatsucho|35.6554|139.7571
shimbashi|新橋|Shimbashi|35.6666|139.7584
yurakucho|有楽町|Yurakucho|35.6750|139.7631
ueno|上野|Ueno|35.7138|139.7774|M
nippori|日暮里|Nippori|35.7281|139.7710
tabata|田端|Tabata|35.7381|139.7608
sugamo|巣鴨|Sugamo|35.7336|139.7392
ikebukuro|池袋|Ikebukuro|35.7295|139.7109|M
otsuka|大塚|Otsuka|35.7318|139.7283
komagome|駒込|Komagome|35.7365|139.7482
takadanobaba|高田馬場|Takadanobaba|35.7126|139.7037
oji|王子|Oji|35.7528|139.7384
akabane|赤羽|Akabane|35.7777|139.7210|M
kawaguchi|川口|Kawaguchi|35.8021|139.7240
urawa|浦和|Urawa|35.8590|139.6572
minamiurawa|南浦和|Minami-Urawa|35.8465|139.6693
musashiurawa|武蔵浦和|Musashi-Urawa|35.8467|139.6468
omiya|大宮|Omiya|35.9064|139.6240|M
kawagoe|川越|Kawagoe|35.9156|139.4826|M
ageo|上尾|Ageo|35.9776|139.5930
okegawa|桶川|Okegawa|36.0013|139.5560
kounosu|鴻巣|Kounosu|36.0640|139.5200
kumagaya|熊谷|Kumagaya|36.1778|139.3892|M
kuki|久喜|Kuki|36.0620|139.6670
koga|古河|Koga|36.1836|139.7010|M
nakano|中野|Nakano|35.7058|139.6659
koenji|高円寺|Koenji|35.7055|139.6497
ogikubo|荻窪|Ogikubo|35.7048|139.6200
kichijoji|吉祥寺|Kichijoji|35.7030|139.5799|M
mitaka|三鷹|Mitaka|35.7027|139.5604
kokubunji|国分寺|Kokubunji|35.7000|139.4800
tachikawa|立川|Tachikawa|35.6982|139.4136|M
toyoda|豊田|Toyoda|35.6595|139.3815
hachioji|八王子|Hachioji|35.6558|139.3388|M
takao|高尾|Takao|35.6419|139.2820|M
kinshicho|錦糸町|Kinshicho|35.6968|139.8140
shinkoiwa|新小岩|Shin-Koiwa|35.7167|139.8573
koiwa|小岩|Koiwa|35.7366|139.8800
ichikawa|市川|Ichikawa|35.7212|139.9072
funabashi|船橋|Funabashi|35.7018|139.9852|M
tsudanuma|津田沼|Tsudanuma|35.6914|140.0221
chiba|千葉|Chiba|35.6131|140.1133|M
nishifunabashi|西船橋|Nishi-Funabashi|35.7076|139.9588
kitasenju|北千住|Kita-Senju|35.7497|139.8049
minamisenju|南千住|Minami-Senju|35.7322|139.7986
mikawashima|三河島|Mikawashima|35.7324|139.7771
ayase|綾瀬|Ayase|35.7623|139.8250
matsudo|松戸|Matsudo|35.8049|139.9031|M
kashiwa|柏|Kashiwa|35.8620|139.9715
abiko|我孫子|Abiko|35.8654|140.0315
toride|取手|Toride|35.9035|140.0589|M
yokohama|横浜|Yokohama|35.4658|139.6223|M
kawasaki|川崎|Kawasaki|35.5313|139.6968|M
kamata|蒲田|Kamata|35.5625|139.7161
totsuka|戸塚|Totsuka|35.4009|139.5340
ofuna|大船|Ofuna|35.3540|139.5314|M
fujisawa|藤沢|Fujisawa|35.3388|139.4881
chigasaki|茅ケ崎|Chigasaki|35.3269|139.4046
hiratsuka|平塚|Hiratsuka|35.3283|139.3490
kozu|国府津|Kozu|35.2766|139.2161
odawara|小田原|Odawara|35.2564|139.1550|M
kamakura|鎌倉|Kamakura|35.3190|139.5500
zushi|逗子|Zushi|35.2970|139.5790
yokosuka|横須賀|Yokosuka|35.2822|139.6700
kurihama|久里浜|Kurihama|35.2285|139.7127|M
musashikosugi|武蔵小杉|Musashi-Kosugi|35.5764|139.6595
shimmaruko|新丸子|Shin-Maruko|35.5800|139.6620
noborito|登戸|Noborito|35.6197|139.5700
inaginagatsuma|稲城長沼|Inagi-Naganuma|35.6226|139.5000
fuchuhommachi|府中本町|Fuchu-Hommachi|35.6657|139.4770
shitte|尻手|Shitte|35.5560|139.6870
kikuna|菊名|Kikuna|35.5130|139.6320
shinyokohama|新横浜|Shin-Yokohama|35.5075|139.6174
nagatsuta|長津田|Nagatsuta|35.5300|139.4925
machida|町田|Machida|35.5420|139.4457
hashimoto|橋本|Hashimoto|35.5934|139.3450
hatchobori|八丁堀|Hatchobori|35.6747|139.7770
etchujima|越中島|Etchujima|35.6677|139.7930
shiomi|潮見|Shiomi|35.6465|139.8089
shinkiba|新木場|Shin-Kiba|35.6460|139.8260
maihama|舞浜|Maihama|35.6358|139.8836
shinurayasu|新浦安|Shin-Urayasu|35.6517|139.9157
kaihinmakuhari|海浜幕張|Kaihin-Makuhari|35.6483|140.0463
minamifunabashi|南船橋|Minami-Funabashi|35.6800|139.9900
soga|蘇我|Soga|35.5826|140.1305|M
nishikokubunji|西国分寺|Nishi-Kokubunji|35.7010|139.4620
shinkodaira|新小平|Shin-Kodaira|35.7283|139.4885
niiza|新座|Niiza|35.7966|139.5530
kitaasaka|北朝霞|Kita-Asaka|35.8000|139.6080
lakeTown|越谷レイクタウン|Koshigaya Laketown|35.8760|139.8210
minaminagareyama|南流山|Minami-Nagareyama|35.8325|139.8900
shinmatsudo|新松戸|Shin-Matsudo|35.8264|139.9217
`;

const JR_LINES = [
  ['jr-yamanote', 0, 'tokyo kanda akihabara ueno nippori tabata komagome sugamo otsuka ikebukuro takadanobaba shinjuku yoyogi shibuya ebisu meguro gotanda osaki shinagawa hamamatsucho shimbashi yurakucho tokyo'],
  ['jr-keihin-tohoku', -7, 'omiya urawa minamiurawa kawaguchi akabane oji tabata nippori ueno akihabara kanda tokyo yurakucho shimbashi hamamatsucho shinagawa kamata kawasaki yokohama totsuka ofuna'],
  ['jr-saikyo', 0, 'kawagoe omiya musashiurawa akabane ikebukuro shinjuku shibuya ebisu osaki'],
  ['jr-shonan-shinjuku', -8, 'omiya urawa akabane ikebukuro shinjuku shibuya ebisu osaki musashikosugi yokohama totsuka ofuna fujisawa chigasaki hiratsuka kozu odawara'],
  ['jr-chuo-rapid', 0, 'takao hachioji toyoda tachikawa kokubunji kichijoji ogikubo koenji nakano shinjuku yotsuya ochanomizu kanda tokyo'],
  ['jr-chuo-sobu', 7, 'mitaka kichijoji ogikubo koenji nakano shinjuku yotsuya ochanomizu akihabara kinshicho shinkoiwa koiwa ichikawa nishifunabashi funabashi tsudanuma chiba'],
  ['jr-sobu-rapid', 0, 'tokyo kinshicho shinkoiwa koiwa ichikawa funabashi tsudanuma chiba'],
  ['jr-joban-rapid', 0, 'ueno nippori mikawashima minamisenju kitasenju matsudo kashiwa abiko toride'],
  ['jr-joban-local', 7, 'ayase kitasenju matsudo kashiwa abiko toride'],
  ['jr-ueno-tokyo', 0, 'tokyo kanda akihabara ueno nippori tabata oji akabane urawa omiya'],
  ['jr-takasaki', 7, 'ueno tabata oji akabane urawa omiya ageo okegawa kounosu kumagaya'],
  ['jr-utsunomiya', 14, 'ueno tabata oji akabane urawa omiya kuki koga'],
  ['jr-tokaido', 0, 'tokyo shinagawa kawasaki yokohama totsuka ofuna fujisawa chigasaki hiratsuka kozu odawara'],
  ['jr-yokosuka', 7, 'tokyo shinagawa kawasaki yokohama totsuka ofuna kamakura zushi yokosuka kurihama'],
  ['jr-nambu', 0, 'kawasaki shitte musashikosugi noborito inaginagatsuma fuchuhommachi tachikawa'],
  ['jr-yokohama', 0, 'yokohama kikuna shinyokohama nagatsuta machida hashimoto hachioji'],
  ['jr-keiyo', 0, 'tokyo hatchobori etchujima shiomi shinkiba maihama shinurayasu minamifunabashi kaihinmakuhari soga'],
  ['jr-musashino', 0, 'fuchuhommachi nishikokubunji shinkodaira niiza kitaasaka musashiurawa minamiurawa lakeTown minaminagareyama shinmatsudo nishifunabashi'],
];

const SUB_ST = `
shibuya|渋谷|Shibuya|35.6580|139.7016|M
omotesando|表参道|Omotesando|35.6654|139.7122
gaienmae|外苑前|Gaienmae|35.6706|139.7172
aoyama1|青山一丁目|Aoyama-itchome|35.6728|139.7241
akasakamitsuke|赤坂見附|Akasaka-mitsuke|35.6769|139.7371|M
tameike|溜池山王|Tameike-sanno|35.6735|139.7414
toranomon|虎ノ門|Toranomon|35.6701|139.7498
shimbashi|新橋|Shimbashi|35.6666|139.7584|M
ginza|銀座|Ginza|35.6717|139.7640|M
kyobashi|京橋|Kyobashi|35.6770|139.7700
nihombashi|日本橋|Nihombashi|35.6813|139.7744
mitsukoshimae|三越前|Mitsukoshimae|35.6872|139.7739
kanda|神田|Kanda|35.6918|139.7709
suehirocho|末広町|Suehirocho|35.6963|139.7716
uenohirokoji|上野広小路|Ueno-hirokoji|35.7075|139.7725
ueno|上野|Ueno|35.7138|139.7774|M
inaricho|稲荷町|Inaricho|35.7117|139.7842
tawaramachi|田原町|Tawaramachi|35.7102|139.7911
asakusa|浅草|Asakusa|35.7107|139.7977|M
ogikubo|荻窪|Ogikubo|35.7048|139.6200|M
minamiasagaya|南阿佐ケ谷|Minami-Asagaya|35.6988|139.6360
nakanosakaue|中野坂上|Nakano-sakaue|35.6969|139.6824
shinjuku|新宿|Shinjuku|35.6896|139.7006|M
shinjuku3|新宿三丁目|Shinjuku-sanchome|35.6908|139.7050
yotsuya|四ツ谷|Yotsuya|35.6861|139.7300
kokkaigijidomae|国会議事堂前|Kokkai-gijidomae|35.6743|139.7456
kasumigaseki|霞ケ関|Kasumigaseki|35.6735|139.7505
tokyo|東京|Tokyo|35.6812|139.7671|M
otemachi|大手町|Otemachi|35.6867|139.7645|M
ochanomizu|御茶ノ水|Ochanomizu|35.6993|139.7653
hongo3|本郷三丁目|Hongo-sanchome|35.7077|139.7597
korakuen|後楽園|Korakuen|35.7078|139.7520
myogadani|茗荷谷|Myogadani|35.7168|139.7366
ikebukuro|池袋|Ikebukuro|35.7295|139.7109|M
nakameguro|中目黒|Naka-Meguro|35.6440|139.6990|M
ebisu|恵比寿|Ebisu|35.6467|139.7101
hiroo|広尾|Hiroo|35.6516|139.7226
roppongi|六本木|Roppongi|35.6628|139.7314|M
kamiyacho|神谷町|Kamiyacho|35.6628|139.7452
hibiya|日比谷|Hibiya|35.6740|139.7596
tsukiji|築地|Tsukiji|35.6665|139.7727
hatchobori|八丁堀|Hatchobori|35.6747|139.7770
kayabacho|茅場町|Kayabacho|35.6797|139.7798
akihabara|秋葉原|Akihabara|35.6985|139.7742
minowa|三ノ輪|Minowa|35.7295|139.7800
minamisenju|南千住|Minami-Senju|35.7322|139.7986
kitasenju|北千住|Kita-Senju|35.7497|139.8049|M
nakano|中野|Nakano|35.7058|139.6659
takadanobaba|高田馬場|Takadanobaba|35.7126|139.7037
waseda|早稲田|Waseda|35.7055|139.7216
iidabashi|飯田橋|Iidabashi|35.7020|139.7453|M
kudanshita|九段下|Kudanshita|35.6955|139.7517
takebashi|竹橋|Takebashi|35.6905|139.7580
monzennakacho|門前仲町|Monzen-Nakacho|35.6720|139.7960
kiba|木場|Kiba|35.6690|139.8070
tohyocho|東陽町|Toyocho|35.6700|139.8170
minamisunamachi|南砂町|Minami-Sunamachi|35.6690|139.8310
nishikasai|西葛西|Nishi-Kasai|35.6640|139.8590
urayasu|浦安|Urayasu|35.6647|139.8917
gyotoku|行徳|Gyotoku|35.6797|139.9322
nishifunabashi|西船橋|Nishi-Funabashi|35.7076|139.9588|M
yoyogiuehara|代々木上原|Yoyogi-Uehara|35.6693|139.6793|M
yoyogikoen|代々木公園|Yoyogi-koen|35.6696|139.6903
meijijingumae|明治神宮前|Meiji-jingumae|35.6690|139.7050
nogizaka|乃木坂|Nogizaka|35.6663|139.7260
akasaka|赤坂|Akasaka|35.6764|139.7364
nijubashimae|二重橋前|Nijubashimae|35.6803|139.7620
shinochanomizu|新御茶ノ水|Shin-Ochanomizu|35.6977|139.7643
yushima|湯島|Yushima|35.7075|139.7700
nezu|根津|Nezu|35.7170|139.7650
nishinippori|西日暮里|Nishi-Nippori|35.7320|139.7668
machiya|町屋|Machiya|35.7453|139.7820
ayase|綾瀬|Ayase|35.7623|139.8250
wakoshi|和光市|Wakoshi|35.7886|139.6165|M
narimasu|成増|Narimasu|35.7757|139.6314
kotakemukaihara|小竹向原|Kotake-mukaihara|35.7440|139.6770
gokokuji|護国寺|Gokokuji|35.7186|139.7283
ichigaya|市ケ谷|Ichigaya|35.6910|139.7360
kojimachi|麹町|Kojimachi|35.6840|139.7410
nagatacho|永田町|Nagatacho|35.6785|139.7400|M
sakuradamon|桜田門|Sakuradamon|35.6760|139.7510
yurakucho|有楽町|Yurakucho|35.6750|139.7631
shintomicho|新富町|Shintomicho|35.6710|139.7712
tsukishima|月島|Tsukishima|35.6645|139.7840
toyosu|豊洲|Toyosu|35.6544|139.7963
shinkiba|新木場|Shin-Kiba|35.6460|139.8260|M
hanzomon|半蔵門|Hanzomon|35.6857|139.7413
jimbocho|神保町|Jimbocho|35.6958|139.7570
suitengumae|水天宮前|Suitengumae|35.6830|139.7843
kiyosumishirakawa|清澄白河|Kiyosumi-shirakawa|35.6790|139.7983
sumiyoshi|住吉|Sumiyoshi|35.6900|139.8170
kinshicho|錦糸町|Kinshicho|35.6968|139.8140
oshiage|押上|Oshiage|35.7108|139.8128|M
meguro|目黒|Meguro|35.6339|139.7158|M
shirokanedai|白金台|Shirokanedai|35.6376|139.7266
shirokanetakanawa|白金高輪|Shirokane-takanawa|35.6430|139.7340
azabujuban|麻布十番|Azabu-juban|35.6540|139.7370
roppongi1|六本木一丁目|Roppongi-itchome|35.6660|139.7390
hongomagome|本駒込|Hon-Komagome|35.7220|139.7530
todaimae|東大前|Todai-mae|35.7170|139.7580
komagome|駒込|Komagome|35.7365|139.7482
oji|王子|Oji|35.7528|139.7384
akabaneiwabuchi|赤羽岩淵|Akabane-Iwabuchi|35.7810|139.7250|M
kawaguchimoto|川口元郷|Kawaguchi-Motogo|35.8030|139.7340
urawamisono|浦和美園|Urawa-Misono|35.8470|139.7270|M
nishimagome|西馬込|Nishi-Magome|35.5880|139.7110|M
sengakuji|泉岳寺|Sengakuji|35.6383|139.7400
shinagawa|品川|Shinagawa|35.6285|139.7387|M
daimon|大門|Daimon|35.6560|139.7550
higashiginza|東銀座|Higashi-Ginza|35.6693|139.7679
ningyocho|人形町|Ningyocho|35.6860|139.7830
asakusabashi|浅草橋|Asakusabashi|35.6970|139.7855
mita|三田|Mita|35.6485|139.7459
uchisaiwaicho|内幸町|Uchisaiwaicho|35.6700|139.7570
suidobashi|水道橋|Suidobashi|35.7018|139.7530
hakusan|白山|Hakusan|35.7205|139.7515
sengoku|千石|Sengoku|35.7280|139.7440
sugamo|巣鴨|Sugamo|35.7336|139.7392
itabashikuyakushomae|板橋区役所前|Itabashi-kuyakushomae|35.7490|139.6980
takashimadaira|高島平|Takashimadaira|35.7715|139.6620
nishitakashimadaira|西高島平|Nishi-Takashimadaira|35.7780|139.6600|M
akebonobashi|曙橋|Akebonobashi|35.6935|139.7230
ogawamachi|小川町|Ogawamachi|35.6958|139.7660
bakuroyokoyama|馬喰横山|Bakuro-yokoyama|35.6920|139.7845
hamacho|浜町|Hamacho|35.6860|139.7910
morishita|森下|Morishita|35.6880|139.7960
nishioshima|西大島|Nishi-Oshima|35.6880|139.8330
higashioshima|東大島|Higashi-Oshima|35.6860|139.8450
funabori|船堀|Funabori|35.6830|139.8650
shinozaki|篠崎|Shinozaki|35.7010|139.9000
motoyawata|本八幡|Motoyawata|35.7210|139.9240|M
hikarigaoka|光が丘|Hikarigaoka|35.7653|139.6317|M
nerima|練馬|Nerima|35.7380|139.6540
shinegota|新江古田|Shin-Egota|35.7215|139.6640
tochomae|都庁前|Tochomae|35.6905|139.6930
yoyogi|代々木|Yoyogi|35.6830|139.7020
kokuritsu|国立競技場|Kokuritsu-kyogijo|35.6800|139.7140
akabanebashi|赤羽橋|Akabanebashi|35.6540|139.7440
tsukijishijo|築地市場|Tsukijishijo|35.6620|139.7700
kachidoki|勝どき|Kachidoki|35.6600|139.7770
ryogoku|両国|Ryogoku|35.6969|139.7930
kuramae|蔵前|Kuramae|35.7010|139.7900
okachimachi|上野御徒町|Ueno-okachimachi|35.7075|139.7746
ushigomekagurazaka|牛込神楽坂|Ushigome-kagurazaka|35.7020|139.7340
ushigomeyanagicho|牛込柳町|Ushigome-yanagicho|35.6980|139.7240
higashishinjuku|東新宿|Higashi-Shinjuku|35.6985|139.7070
nishishinjuku5|西新宿五丁目|Nishi-Shinjuku-gochome|35.6940|139.6820
shonandai|湘南台|Shonandai|35.3992|139.4677|M
yokohama|横浜|Yokohama|35.4658|139.6223|M
totsuka|戸塚|Totsuka|35.4009|139.5340
kamiooka|上大岡|Kami-Ooka|35.4050|139.5990
shinyokohama|新横浜|Shin-Yokohama|35.5075|139.6174
azamino|あざみ野|Azamino|35.5680|139.5540|M
nakayama|中山|Nakayama|35.5114|139.5392|M
hiyoshi|日吉|Hiyoshi|35.5535|139.6465|M
kita-shinyokohama|北新横浜|Kita-Shin-Yokohama|35.5180|139.6000
`;

const SUB_LINES = [
  ['tm-ginza', 0, 'shibuya omotesando gaienmae aoyama1 akasakamitsuke tameike toranomon shimbashi ginza kyobashi nihombashi mitsukoshimae kanda suehirocho uenohirokoji ueno inaricho tawaramachi asakusa'],
  ['tm-marunouchi', 0, 'ogikubo minamiasagaya nakanosakaue shinjuku3 yotsuya akasakamitsuke kokkaigijidomae kasumigaseki ginza tokyo otemachi ochanomizu hongo3 korakuen myogadani ikebukuro'],
  ['tm-hibiya', 0, 'nakameguro ebisu hiroo roppongi kamiyacho kasumigaseki hibiya ginza tsukiji hatchobori kayabacho akihabara ueno minowa minamisenju kitasenju'],
  ['tm-tozai', 0, 'nakano takadanobaba waseda iidabashi kudanshita takebashi otemachi nihombashi kayabacho monzennakacho kiba tohyocho minamisunamachi nishikasai urayasu gyotoku nishifunabashi'],
  ['tm-chiyoda', 0, 'yoyogiuehara yoyogikoen meijijingumae omotesando nogizaka akasaka kokkaigijidomae kasumigaseki hibiya nijubashimae otemachi shinochanomizu yushima nezu nishinippori machiya kitasenju ayase'],
  ['tm-yurakucho', 0, 'wakoshi narimasu kotakemukaihara ikebukuro gokokuji iidabashi ichigaya kojimachi nagatacho sakuradamon yurakucho shintomicho tsukishima toyosu shinkiba'],
  ['tm-hanzomon', 0, 'shibuya omotesando aoyama1 nagatacho hanzomon kudanshita jimbocho otemachi mitsukoshimae suitengumae kiyosumishirakawa sumiyoshi kinshicho oshiage'],
  ['tm-namboku', 0, 'meguro shirokanedai shirokanetakanawa azabujuban roppongi1 tameike nagatacho yotsuya ichigaya iidabashi korakuen todaimae hongomagome komagome oji akabaneiwabuchi'],
  ['tm-fukutoshin', 0, 'wakoshi kotakemukaihara ikebukuro shinjuku3 meijijingumae shibuya'],
  ['srr', 0, 'akabaneiwabuchi kawaguchimoto urawamisono'],
  ['toei-asakusa', 0, 'nishimagome sengakuji shinagawa mita daimon shimbashi higashiginza nihombashi ningyocho asakusabashi asakusa oshiage'],
  ['toei-mita', 0, 'meguro shirokanetakanawa mita uchisaiwaicho hibiya otemachi jimbocho suidobashi hakusan sengoku sugamo itabashikuyakushomae takashimadaira nishitakashimadaira'],
  ['toei-shinjuku', 0, 'shinjuku3 akebonobashi ichigaya kudanshita jimbocho ogawamachi bakuroyokoyama hamacho morishita sumiyoshi nishioshima higashioshima funabori shinozaki motoyawata'],
  ['toei-oedo', 0, 'hikarigaoka nerima shinegota nakanosakaue nishishinjuku5 tochomae shinjuku yoyogi kokuritsu aoyama1 roppongi azabujuban akabanebashi daimon tsukijishijo kachidoki tsukishima monzennakacho kiyosumishirakawa ryogoku kuramae okachimachi hongo3 iidabashi ushigomekagurazaka ushigomeyanagicho higashishinjuku nishishinjuku5'],
  ['yokosub-blue', 0, 'shonandai totsuka kamiooka yokohama shinyokohama azamino'],
  ['yokosub-green', 0, 'nakayama kita-shinyokohama hiyoshi'],
];

const parseStations = (txt) => Object.fromEntries(txt.trim().split('\n').map(l => {
  const [k, ja, en, lat, lon, f] = l.split('|');
  return [k, { ja, en, lat: +lat, lon: +lon, major: f === 'M' }];
}));

// 緯度経度 → SVG座標 (幅1000px固定、縦横比は距離に合わせる)
const project = (b) => {
  const kmW = (b.lon1 - b.lon0) * 91, kmH = (b.lat1 - b.lat0) * 111;
  const s = 1000 / kmW;
  return { w: 1000, h: Math.round(kmH * s), pt: (lat, lon) => [(lon - b.lon0) * 91 * s, (b.lat1 - lat) * 111 * s] };
};

// 平行オフセット(マイター結合)
const offset = (pts, d) => {
  if (!d || pts.length < 2) return pts;
  const unit = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  return pts.map((p, i) => {
    const n1 = i > 0 ? unit(pts[i - 1], p) : unit(p, pts[i + 1]);
    const n2 = i < pts.length - 1 ? unit(p, pts[i + 1]) : n1;
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    const m = k < 0.35 ? n1 : [(n1[0] + n2[0]) / k, (n1[1] + n2[1]) / k];
    return [p[0] + m[0] * d, p[1] + m[1] * d];
  });
};

const build = (id, bounds, stTxt, lineDefs, view) => {
  const st = parseStations(stTxt), pr = project(bounds);
  const lines = lineDefs.map(([lid, off, keys]) => {
    const ks = keys.split(' ');
    const miss = ks.filter(k => !st[k]);
    if (miss.length) console.warn(`[map ${id}] ${lid}: unknown station ${miss.join(',')}`);
    const pts = ks.filter(k => st[k]).map(k => pr.pt(st[k].lat, st[k].lon));
    return { id: lid, pts: offset(pts, off), stations: ks };
  });
  const used = new Set(lines.flatMap(l => l.stations));
  const stations = [...used].filter(k => st[k]).map(k => ({ key: k, ...st[k], xy: pr.pt(st[k].lat, st[k].lon) }));
  return { id, w: pr.w, h: pr.h, lines, stations, view };
};

export const MAPS = {
  jr: build('jr', { lat0: 35.2, lat1: 36.2, lon0: 139.0, lon1: 140.2 }, JR_ST, JR_LINES, { cx: 0.5, cy: 0.52, zoom: 1.7 }),
  metro: build('metro', { lat0: 35.35, lat1: 35.86, lon0: 139.45, lon1: 140.0 }, SUB_ST, SUB_LINES, { cx: 0.56, cy: 0.42, zoom: 2.4 }),
  private: null, // 第2弾以降で追加(いまは色つき一覧で表示)
};
export const MAP_GROUPS = ['jr', 'metro', 'private'];
