// 路線名・会社名・駅名の多言語表記。
//  ja / ja-kobun: 日本語そのまま / en: 英語(ローマ字) / zh: 漢字を簡体字へ変換 + カタカナ語の辞書
//  ko: ローマ字から国立国語院の日本語表記法に沿って機械変換 / mn: ローマ字からキリル文字へ転写 / az: ローマ字をアゼルバイジャン語ラテン表記へ
// ko・mn・az は機械変換です。公開前にネイティブの確認を推奨します(docs/SETUP.md)。

import { COMPANIES } from './lines.js';
import { s2t } from './zhtw.js';

// ---------- 中国語(簡体字) ----------
const ZH_CH = Object.fromEntries('東东渋涩蘇苏浜滨麹麴桜樱区区広广稲稻議议関关郷乡楽乐黒黑恵惠築筑輪轮飯饭陽阳徳德湯汤綾绫瀬濑増增護护豊丰淵渊駒驹巣巢鴨鸭練练庁厅競竞勝胜両两岡冈線线電电車车総总駅站須须賀贺鶴鹤舎舍鉄铁勢势亀龟師师拝拜動动頭头竜龙鋼钢渓溪銚铫気气号号臨临営营圏圈観观鐵铁万万鷹鹰戸户張张沢泽塚冢鎌镰倉仓蔵藏見见門门銀银浅浅後后園园橋桥馬马場场錦锦糸丝葉叶宮宫参参'.match(/../gu).map(p => [p[0], p[1]]));
const ZH_KANA = [['ディズニーリゾート', '迪士尼度假区'], ['ニューシャトル', '新穿梭'], ['ユーカリが丘', '尤加利之丘'], ['ゆりかもめ', '百合海鸥号'], ['りんかい', '临海'], ['こどもの国', '儿童之国'], ['いずみ野', '泉野'], ['いすみ', '夷隅'], ['みなとみらい', '港未来'],
  ['つくばエクスプレス線', '筑波快线'], ['つくばエクスプレス', '筑波快线'], ['エクスプレス', '快线'], ['メトロ', '地铁'], ['モノレール', '单轨'], ['ケーブルカー', '缆车'], ['ライトレール', '轻轨'], ['スカイアクセス', '天空通道'], ['スカイツリー', '晴空塔'], ['アーバンパーク', '城市公园'], ['さくらトラム', '樱花电车'],
  ['シーサイド', '海滨'], ['ブルー', '蓝'], ['グリーン', '绿'], ['ライン', '线'], ['ノ', '之'], ['ヶ', 'ケ']];
export const zhConv = s => {
  s = s.replace(/[(（].*?[)）]/g, '');
  for (const [a, b] of ZH_KANA) s = s.split(a).join(b);
  return [...s].map(c => ZH_CH[c] || c).join('');
};

// ---------- 韓国語 ----------
const KO = {
  // [語頭, 語中]
  a:'아',i:'이',u:'우',e:'에',o:'오',
  ka:['가','카'],ki:['기','키'],ku:['구','쿠'],ke:['게','케'],ko:['고','코'],
  ga:'가',gi:'기',gu:'구',ge:'게',go:'고',
  sa:'사',shi:'시',su:'스',se:'세',so:'소',
  za:'자',ji:'지',zu:'즈',ze:'제',zo:'조',ja:'자',ju:'주',jo:'조',
  ta:['다','타'],chi:['지','치'],tsu:'쓰',te:['데','테'],to:['도','토'],
  da:'다',de:'데',do:'도',
  na:'나',ni:'니',nu:'누',ne:'네',no:'노',
  ha:'하',hi:'히',fu:'후',he:'헤',ho:'호',
  ba:'바',bi:'비',bu:'부',be:'베',bo:'보',
  pa:'파',pi:'피',pu:'푸',pe:'페',po:'포',
  ma:'마',mi:'미',mu:'무',me:'메',mo:'모',
  ya:'야',yu:'유',yo:'요',ra:'라',ri:'리',ru:'루',re:'레',ro:'로',wa:'와',wo:'오',
  kya:['갸','캬'],kyu:['규','큐'],kyo:['교','쿄'],gya:'갸',gyu:'규',gyo:'교',
  sha:'샤',shu:'슈',sho:'쇼',cha:['자','차'],chu:['주','추'],cho:['조','초'],
  nya:'냐',nyu:'뉴',nyo:'뇨',hya:'햐',hyu:'휴',hyo:'효',bya:'뱌',byu:'뷰',byo:'뵤',pya:'퍄',pyu:'퓨',pyo:'표',
  mya:'먀',myu:'뮤',myo:'묘',rya:'랴',ryu:'류',ryo:'료',
};
const SYL = /^(ky|gy|ny|hy|my|ry|by|py|sh|ch|ts|j|[kgsztdnhbpmyrwf])?([aiueo])/;
function syllables(w) {
  const out = []; let i = 0; w = w.toLowerCase();
  while (i < w.length) {
    let gem = false;
    if (/^([kstpgzdbjfhr])\1/.test(w.slice(i)) || (w.startsWith('tch', i))) { gem = true; i++; }
    const m = w.slice(i).match(SYL);
    if (m) { out.push({ c: m[1] || '', v: m[2], gem }); i += m[0].length; continue; }
    if ((w[i] === 'n' || w[i] === 'm')) { out.push({ coda: true }); i++; continue; }
    i++;
  }
  return out;
}
const addFinal = (ch, t) => ch ? String.fromCharCode(ch.charCodeAt(0) + t) : ch;
function koWord(w) {
  const sy = syllables(w), out = []; let first = true;
  for (const s of sy) {
    if (s.coda) { if (out.length) out[out.length - 1] = addFinal(out[out.length - 1], 4); continue; }  // ㄴ
    if (s.gem && out.length) out[out.length - 1] = addFinal(out[out.length - 1], 19);                    // ㅅ(促音)
    let key = (s.c === 'tch' ? 'ch' : s.c) + s.v; if (s.c === 'ch' && !KO[key]) key = 'chi';
    let v = KO[key]; if (!v) { first = false; continue; }
    if (Array.isArray(v)) v = (first && !s.gem) ? v[0] : v[1];
    out.push(v); first = false;
  }
  return out.join('');
}
export const toKo = s => s.split(/(\s+|-)/).map(p => /^[a-z]+$/i.test(p) ? koWord(p) : (p === '-' ? '·' : p)).join('');

// ---------- モンゴル語(キリル) ----------
const MN = { a:'а',i:'и',u:'у',e:'э',o:'о',
  ka:'ка',ki:'ки',ku:'ку',ke:'кэ',ko:'ко',ga:'га',gi:'ги',gu:'гу',ge:'гэ',go:'го',
  sa:'са',shi:'ши',su:'су',se:'сэ',so:'со',sha:'ша',shu:'шу',sho:'шо',
  za:'дза',ji:'жи',zu:'дзу',ze:'дзэ',zo:'дзо',ja:'жа',ju:'жу',jo:'жо',
  ta:'та',chi:'чи',tsu:'цу',te:'тэ',to:'то',cha:'ча',chu:'чу',cho:'чо',
  da:'да',de:'дэ',do:'до',na:'на',ni:'ни',nu:'ну',ne:'нэ',no:'но',
  ha:'ха',hi:'хи',fu:'фу',he:'хэ',ho:'хо',ba:'ба',bi:'би',bu:'бу',be:'бэ',bo:'бо',
  pa:'па',pi:'пи',pu:'пу',pe:'пэ',po:'по',ma:'ма',mi:'ми',mu:'му',me:'мэ',mo:'мо',
  ya:'я',yu:'ю',yo:'ё',ra:'ра',ri:'ри',ru:'ру',re:'рэ',ro:'ро',wa:'ва',wo:'о',
  kya:'кя',kyu:'кю',kyo:'кё',gya:'гя',gyu:'гю',gyo:'гё',nya:'ня',nyu:'ню',nyo:'нё',hya:'хя',hyu:'хю',hyo:'хё',
  bya:'бя',byu:'бю',byo:'бё',pya:'пя',pyu:'пю',pyo:'пё',mya:'мя',myu:'мю',myo:'мё',rya:'ря',ryu:'рю',ryo:'рё' };
function mnWord(w) {
  const sy = syllables(w), out = [];
  for (const s of sy) {
    if (s.coda) { out.push('н'); continue; }
    const key = (s.c === 'tch' ? 'ch' : s.c) + s.v, v = MN[key] || MN[s.v];
    out.push(s.gem ? v[0] + v : v);   // 促音は子音を重ねる
  }
  const r = out.join(''); return r.charAt(0).toUpperCase() + r.slice(1);
}
const MN_X = { tokyo: 'Токио', osaka: 'Осака', kyoto: 'Киото' }, AZ_X = { tokyo: 'Tokio', osaka: 'Osaka', kyoto: 'Kyoto' };
export const toMn = s => s.split(/(\s+|-)/).map(p => /^[a-z]+$/i.test(p) ? (MN_X[p.toLowerCase()] || mnWord(p)) : p).join('');
// ---------- アゼルバイジャン語(ラテン) ----------
export const toAz = s => s.replace(/Tokyo/g, 'Tokio').replace(/sh/g, 'ş').replace(/Sh/g, 'Ş').replace(/ch/g, 'ç').replace(/Ch/g, 'Ç').replace(/j/g, 'c').replace(/J/g, 'C');

// ---------- 英語の単語 → 各言語 ----------
const W = {
  Line:{ ko:'선', mn:'шугам', az:'xətti' }, Railway:{ ko:'철도', mn:'төмөр зам', az:'dəmir yolu' }, Rapid:{ ko:'고속', mn:'Хурдан', az:'Sürətli' },
  Express:{ ko:'익스프레스', mn:'Экспресс', az:'Ekspres' }, Monorail:{ ko:'모노레일', mn:'Монорель', az:'Monorels' }, Cable:{ ko:'케이블', mn:'Кабель', az:'Kabel' },
  Car:{ ko:'카', mn:'тэрэг', az:'vaqon' }, Light:{ ko:'경', mn:'Хөнгөн', az:'Yüngül' }, Rail:{ ko:'전철', mn:'төмөр зам', az:'dəmir yolu' }, Tram:{ ko:'노면전차', mn:'Трамвай', az:'Tramvay' },
  Electric:{ ko:'전기', mn:'Цахилгаан', az:'Elektrik' }, Subway:{ ko:'지하철', mn:'Метро', az:'Metro' }, Metro:{ ko:'메트로', mn:'Метро', az:'Metro' },
  Blue:{ ko:'블루', mn:'Цэнхэр', az:'Mavi' }, Green:{ ko:'그린', mn:'Ногоон', az:'Yaşıl' }, Airport:{ ko:'공항', mn:'Нисэх буудал', az:'Hava limanı' },
  Sky:{ ko:'스카이', mn:'Скай', az:'Sky' }, Access:{ ko:'액세스', mn:'Аксесс', az:'Access' }, Skytree:{ ko:'스카이트리', mn:'Скайтри', az:'Skytree' },
  Urban:{ ko:'어반', mn:'Хотын', az:'Şəhər' }, Park:{ ko:'파크', mn:'Парк', az:'Park' }, Resort:{ ko:'리조트', mn:'Курорт', az:'Kurort' }, Disney:{ ko:'디즈니', mn:'Дисней', az:'Disney' },
  Shuttle:{ ko:'셔틀', mn:'Шаттл', az:'Şatl' }, New:{ ko:'뉴', mn:'Шинэ', az:'Yeni' }, Liner:{ ko:'라이너', mn:'Лайнер', az:'Layner' }, Seaside:{ ko:'시사이드', mn:'Далайн эргийн', az:'Sahil' },
  Tourist:{ ko:'관광', mn:'Жуулчны', az:'Turist' }, Transit:{ ko:'교통', mn:'Тээвэр', az:'Nəqliyyat' }, Waterfront:{ ko:'임해', mn:'Далайн эргийн', az:'Sahil' }, Area:{ ko:'지역', mn:'Бүс', az:'Zona' },
  'Mt.':{ ko:'산', mn:'Уул', az:'Dağ' }, Main:{ ko:'본', mn:'Үндсэн', az:'Əsas' }, Local:{ ko:'각역정차', mn:'бүх буудал', az:'hər stansiyada' },
  East:{ ko:'동일본', mn:'Зүүн Япон', az:'Şərqi Yaponiya' }, Tozan:{ ko:'등산', mn:'Уулын', az:'Dağ' }, Kanko:{ ko:'관광', mn:'Жуулчны', az:'Turist' }, Dentetsu:{ ko:'전철', mn:'Дэнтэцү', az:'Dentetsu' },
};
const OVR = {
  ko: { 'JR East':'JR 동일본', 'Tsukuba Express':'쓰쿠바 익스프레스', 'Tokyo Waterfront Area Rapid Transit':'도쿄 임해고속철도', 'Yurikamome':'유리카모메', 'Enoden':'에노덴', 'Toei':'도에이' },
  mn: { 'JR East':'JR Зүүн Япон', 'Tsukuba Express':'Цукуба экспресс', 'Tokyo Waterfront Area Rapid Transit':'Токио Далайн эргийн хурдан тээвэр', 'Toei':'Тоэй' },
  az: { 'JR East':'JR Şərqi Yaponiya', 'Tsukuba Express':'Tsukuba Ekspresi', 'Tokyo Waterfront Area Rapid Transit':'Tokio Sahil Sürətli Nəqliyyatı', 'Toei':'Toei' },
};
const tword = (w, lang) => {
  if (W[w]) return W[w][lang];
  if (/^\d+$/.test(w)) return w;
  return lang === 'ko' ? toKo(w) : lang === 'mn' ? toMn(w) : toAz(w);
};
// 英語名 → ko/mn/az
function fromEn(en, lang) {
  if (OVR[lang][en]) return OVR[lang][en];
  en = en.replace('Den-en-toshi', 'Denentoshi');
  let n = null; const m = en.match(/^(.*) Line (\d)$/); if (m) { en = m[1] + ' Line'; n = m[2]; }
  const tags = []; en = en.replace(/\((Rapid|Local)\)/, (_, k) => { tags.push(k); return ''; }).replace(/\(.*?\)/g, '').trim();
  const words = en.split(/\s+/);
  let out = words.map(w => tword(w, lang)).join(lang === 'ko' ? ' ' : ' ');
  if (lang === 'ko') out = out.replace(/ 선$/, '선').replace(/ 철도/, '철도').replace(/ 지하철$/, '지하철').replace(/경 전철/, '경전철').replace(/ 케이블 카/, ' 케이블카').replace(/ 카$/, '카');
  if (lang === 'az') out = out.replace(/ xətti$/, ' xətti');
  if (n) out = lang === 'ko' ? out.replace(/선$/, '') + n + '호선' : lang === 'mn' ? n + '-р шугам' : n + ' nömrəli xətt';
  if (tags.length) { const t = tword(tags[0], lang); out += ` (${t})`; }
  return out;
}

const MT = ['ko', 'mn', 'az'];   // ローマ字から機械変換する言語。それ以外のラテン文字言語は英語表記のまま
export function lineName(l, lang) {
  switch (lang) {
    case 'ja': case 'ja-kobun': case 'ja-easy': return l.ja;
    case 'en': return l.en;
    case 'zh': return zhConv(l.ja);
    case 'zh-tw': return s2t(zhConv(l.ja));
    default: return MT.includes(lang) ? fromEn(l.en, lang) : l.en;
  }
}
export function companyLabel(co, lang) {
  if (typeof co === 'string') co = COMPANIES[co];
  switch (lang) {
    case 'ja': case 'ja-kobun': case 'ja-easy': return co.ja;
    case 'en': return co.en;
    case 'zh': return zhConv(co.ja);
    case 'zh-tw': return s2t(zhConv(co.ja));
    default: return MT.includes(lang) ? fromEn(co.en, lang) : co.en;
  }
}
const ST_OVR = { koshigayaLake:1 };
export function stationName(st, lang) {
  switch (lang) {
    case 'ja': case 'ja-kobun': case 'ja-easy': return st.ja;
    case 'en': return st.en;
    case 'zh': return zhConv(st.ja);
    case 'zh-tw': return s2t(zhConv(st.ja));
    case 'ko': return st.en.includes('Laketown') ? '고시가야 레이크타운' : toKo(st.en);
    case 'mn': return st.en.includes('Laketown') ? 'Кошигая Лейктаун' : toMn(st.en);
    default: return lang === 'az' ? toAz(st.en) : st.en;
  }
}
