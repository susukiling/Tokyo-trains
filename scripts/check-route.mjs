// 経路検索の回帰チェック(Claudeレビュー P1 / P3環状線バグ)。
//
// 使い方: node scripts/check-route.mjs [--out <スクリーンショット出力先>]
//   Chrome/Chromium が必要(CHROME_BIN で指定可)。公開データ(dataブランチ)を
//   raw.githubusercontent.com から取得して使う。時刻は平日12:00(JST)に固定する。
//   全チェック通過で終了コード0、失敗があれば1。
//
// 確認内容:
//   1. Node側: route.js の search() 結果が始点・終点・区間連続性を満たすか
//      (routeContinuity があればそれで検査。無ければ失敗として報告)
//   2. ブラウザ側: 既知の再現例を実UIで検索し、例外・徒歩なしジャンプ・
//      山手線の誤った次発(18:25等)と順位崩れが無いか
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outIdx = process.argv.indexOf('--out');
const OUT = outIdx >= 0 ? process.argv[outIdx + 1] : '/tmp/tokyo-trains-route-check';
const DATA = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/';
let failures = 0;
const report = (ok, label, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
};

// ---------- 1. Node側: 連続性検査 ----------
const fetchJson = async name => { const r = await fetch(DATA + name); if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); };
try {
  const route = await import(path.join(ROOT, 'js/route.js'));
  if (typeof route.routeContinuity !== 'function') {
    report(false, 'routeContinuity が route.js にある', '未実装(候補の連続性検査ができない)');
  } else {
    const [net, walking] = await Promise.all([fetchJson('network.json'), fetchJson('walking.json')]);
    const ix = route.indexNet(net, walking);
    const pairs = [['大手町', '舞浜'], ['大手町', '新宿'], ['東京', '日本橋'], ['新宿', '高尾'],
      ['川崎', '町田'], ['渋谷', '品川'], ['品川', '渋谷'], ['東京', '新宿'], ['幕張本郷', '京成幕張本郷']];
    // 決定的な擬似乱数で広めに当てる(同じ組で毎回同じ結果になる)
    let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 120; i++) {
      const a = ix.names[Math.floor(rnd() * ix.names.length)], b = ix.names[Math.floor(rnd() * ix.names.length)];
      if (a !== b) pairs.push([a, b]);
    }
    let bad = 0, none = 0;
    for (const [a, b] of pairs) {
      const r = route.search(ix, a, b, { transfer: 6 });
      if (!r) { none++; continue; }
      const v = route.routeContinuity(r, a, b, ix);
      if (!v.ok) { bad++; if (bad <= 5) console.log(`  連続性NG ${a}→${b}: ${v.problems.join(' / ')}`); }
    }
    report(bad === 0, `search()結果の連続性(${pairs.length}組、経路なし${none}組)`, bad ? `${bad}組NG` : '');
    // わざと壊した候補を検出できるか(検査自体の検出力)
    const broken = { segs: [
      { line: 'keio-main', from: '新宿', to: '京王八王子', stops: 20, stations: ['新宿', '京王八王子'] },
      { line: 'jr-chuo-rapid', from: '八王子', to: '高尾', stops: 4, stations: ['八王子', '高尾'] },
    ], walkAfter: null };
    // Claudeレビュー P2: 支線・直通境界・全角半角
    const segStr = r => r ? r.segs.map(x => `${x.line}:${x.from}→${x.to}`).join('|') : 'null';
    const p2 = [
      ['中野坂上', '方南町', r => !!r && r.segs.at(-1).to === '方南町'],
      ['都庁前', '六本木', r => !!r && r.stops <= 6],
      ['押上', '曳舟', r => !!r && r.stops === 1],
      ['上野', '空港第２ビル', r => !!r],
      ['羽田空港第1・第2ターミナル', '品川', r => !!r],
    ];
    for (const [a, b, ok] of p2) { const r = route.search(ix, a, b, { transfer: 6 }); report(ok(r), `P2 ${a}→${b}`, segStr(r)); }
    // Claudeレビュー P2残り: 東京モノレール・上野東京ライン・相鉄JR直通
    const p2b = [
      ['浜松町', '羽田空港第１・第２ターミナル', r => !!r && r.segs.length === 1 && r.segs[0].line === 'tokyo-mono'],
      ['浜松町', '羽田空港第３ターミナル', r => !!r && r.segs[0].line === 'tokyo-mono'],
      ['二俣川', '新宿', r => !!r && r.segs.some(x => x.line === 'jr-saikyo' && x.from === '羽沢横浜国大')],
      // 上野東京ラインは仮想路線を作らず、高崎線→(東京直通)→東海道線で表す
      ['大宮', '横浜', r => !!r && !r.segs.some(x => x.line === 'jr-ueno-tokyo')
        && r.segs.some(x => x.line === 'jr-tokaido')],
      ['東京', '横浜', r => !!r && !r.segs.some(x => x.line === 'jr-ueno-tokyo')],
    ];
    for (const [a, b, ok] of p2b) { const r = route.search(ix, a, b, { transfer: 6 }); report(ok(r), `P2残り ${a}→${b}`, segStr(r)); }
    // Claude P8: 同名別駅(TX浅草・町田)は徒歩連絡なしでワープしない
    const asakusa = route.search(ix, '押上', '北千住', { transfer: 6 });
    report(!!asakusa && !asakusa.segs.some(x => x.line === 'tx' && !x.walkBefore),
      'P8 押上→北千住にTX浅草ワープが無い', segStr(asakusa));
    const asakusaWalk = route.search(ix, '浅草@tx', '浅草@tm-ginza', { transfer: 6 });
    report(!!asakusaWalk && asakusaWalk.segs.length === 0 && asakusaWalk.walkAfter?.mins === 8,
      'P8 浅草(TX)→浅草(銀座線)は徒歩8分', segStr(asakusaWalk));
    const machida = route.search(ix, '町田@jr-yokohama', '町田@odakyu-odawara', { transfer: 6 });
    report(!!machida && machida.segs.length === 0 && machida.walkAfter?.mins === 6,
      'P8 町田(JR)→町田(小田急)は徒歩6分', segStr(machida));
    const kasumi = route.search(ix, '霞ケ関@tm-hibiya', '霞ケ関@tobu-tojo', { transfer: 6 });
    report(!!kasumi && kasumi.segs.length > 0, 'P8 霞ケ関(メトロ)→霞ケ関(東武)は直接乗換えにならない', segStr(kasumi));
    // Claude P5: 直通境界に乗換罰が付かない(transfer=30で半蔵門線直通が先頭)
    const through = route.search(ix, '渋谷', '春日部', { transfer: 30 });
    report(!!through && through.segs.some(x => x.line === 'tm-hanzomon'),
      'P5 渋谷→春日部 transfer=30で半蔵門線直通が選ばれる', segStr(through));
    // Claude P6: 通勤系種別は時間帯で代表を切り替える
    try {
      const duration = await import(path.join(ROOT, 'js/duration.js'));
      const segTimes = await fetchJson('segment-times.json');
      const fuku = ix.lines['tm-fukutoshin'] || [];
      const seg = { line: 'tm-fukutoshin', from: '渋谷', to: '池袋',
        stations: fuku.slice(fuku.indexOf('池袋'), fuku.indexOf('渋谷') + 1).reverse() };
      const noon = duration.createDuration({ net: ix, segTimes, cal: 'w', hour: 12 }).segMinutes(seg);
      const rush = duration.createDuration({ net: ix, segTimes, cal: 'w', hour: 8 }).segMinutes(seg);
      report(noon.type !== '通勤急行', 'P6 昼の副都心線渋谷→池袋は通勤急行を名乗らない', `12時=${noon.type} 8時=${rush.type}`);
    } catch (e) { report(false, 'P6 通勤系種別チェック実行', String(e.message || e)); }
    // Claude P7: JR運賃101km超(公式幹線表で延長)
    try {
      const jrfare = await import(path.join(ROOT, 'js/jrfare.js'));
      const jrKm = JSON.parse(await readFile(path.join(ROOT, 'data/jr-km.json'), 'utf8'));
      const fix = jrfare.indexFare(jrKm);
      const utsu = jrfare.fare(fix, ['東京', '宇都宮']);
      const atami = jrfare.fare(fix, ['東京', '熱海']);
      report(utsu?.ticket === 2090 && atami?.ticket === 2090,
        'P7 東京→宇都宮/熱海の運賃が出る(101km超)', `宇都宮=${utsu?.ticket} 熱海=${atami?.ticket}`);
      // ChatGPT P1-7: 近郊区間外(名古屋)へ中央線経由で乗る場合、東海道最短の特例運賃にしない
      const nagoya = jrfare.fare(fix, ['東京', '甲府', '塩尻', '名古屋']);
      report(nagoya?.km > 366 && nagoya?.ticket > 6600,
        'P1-7 近郊区間外は表示経路の運賃(最短特例を適用しない)', `km=${nagoya?.km} ticket=${nagoya?.ticket}`);
      // 2027-01-02運賃監査: 特定運賃区間のICがきっぷより高くならない(新宿⇔高尾 公式720/715)
      const takao = jrfare.fare(fix, ['新宿', '高尾']);
      report(takao?.ticket === 720 && takao?.ic === 715,
        '運賃 新宿→高尾は特定運賃720/IC715', `ticket=${takao?.ticket} ic=${takao?.ic}`);
      const nakano = jrfare.fare(fix, ['中野', '津田沼']);
      report(nakano?.ticket === 720, '運賃 中野→津田沼きっぷ720(JR最短)', `ticket=${nakano?.ticket}`);
      // 2027-01-02 小規模事業者運賃(公式運賃表と照合済み代表区間)
      const { smallFare } = await import(path.join(ROOT, 'js/smallfares.js'));
      const smallCases = [
        ['toyo','西船橋','東葉勝田台',640,639],['srr','赤羽岩淵','浦和美園',480,480],
        ['mm21','横浜','元町・中華街',230,224],['tokyomono','浜松町','羽田空港第１・第２ターミナル',520,519],
        ['enoden','藤沢','鎌倉',310,310],['chibamono','県庁前','千城台',520,513],
        ['seaside','新杉田','金沢八景',320,316],['shonanmono','大船','湘南江の島',340,340],
        ['shuttle','大宮','内宿',360,356],['ryutetsu','馬橋','流山',220,null],
        ['yamaman','ユーカリが丘','井野',260,null],['shibayama','東成田','芝山千代田',220,null],
        ['odakyu','新宿','小田原',910,901],['odakyu','新宿','片瀬江ノ島',650,649],
        ['odakyu','新宿','町田',390,387],['odakyu','片瀬江ノ島','唐木田',560,555],
        ['hokuso','京成高砂','印旛日本医大',820,811],['hokuso','京成高砂','東松戸',380,379],
        ['keisei','京成上野','京成津田沼',450,450],['keisei','京成上野','京成千葉',620,618],
        ['keisei','京成津田沼','千葉中央',280,272],['keisei','京成高砂','印旛日本医大',820,811],
        ['keisei','東松戸','成田空港',960,953],['keisei','京成上野','京成金町',340,335],
        ['keisei','京成船橋','京成千葉',340,335],['keisei','京成上野','東成田',990,982],
        ['keisei','京成上野','松戸',730,722],['keisei','京成津田沼','松戸',280,272],
        ['keisei','京成上野','成田空港',1280,1267],['keisei','押上','成田空港',1200,1194],
        ['keisei','京成津田沼','ちはら台',610,599],['keisei','京成成田','成田空港',280,272]];
      const smallBad = smallCases.filter(([co,a,b,t,ic]) => { const v = smallFare(co,a,b); return !v || v.ticket !== t || v.ic !== ic; });
      report(smallBad.length === 0, `運賃 小規模事業者${smallCases.length}区間が公式値と一致`,
        smallBad.map(([co,a,b]) => `${co}:${a}→${b}=${JSON.stringify(smallFare(co,a,b))}`).join(' '));
    } catch (e) { report(false, 'P7 JR運賃チェック実行', String(e.message || e)); }
    report(!route.routeContinuity(broken, '新宿', '高尾', ix).ok, '徒歩なしジャンプ候補を検出できる');
    // 区間内部の隣接検証: 新宿→京王八王子を1区間で直行する壊れた候補(徒歩連絡があってもNG)
    const nonAdj = structuredClone(broken);
    nonAdj.segs[1].walkBefore = { from: '京王八王子', to: '八王子', mins: 5, meters: 350, wcMins: 8 };
    report(!route.routeContinuity(nonAdj, '新宿', '高尾', ix).ok, '区間内部が非隣接の候補を検出できる');
    const keio = ix.lines['keio-main'], chuo = ix.lines['jr-chuo-rapid'];
    const walked = { segs: [
      { line: 'keio-main', from: '新宿', to: '京王八王子', stops: 0,
        stations: keio.slice(keio.indexOf('新宿'), keio.indexOf('京王八王子') + 1) },
      { line: 'jr-chuo-rapid', from: '八王子', to: '高尾', stops: 0,
        stations: chuo.slice(chuo.indexOf('八王子'), chuo.indexOf('高尾') + 1),
        walkBefore: { from: '京王八王子', to: '八王子', mins: 5, meters: 350, wcMins: 8 } },
    ], walkAfter: null };
    walked.segs.forEach(sg => sg.stops = sg.stations.length - 1);
    report(route.routeContinuity(walked, '新宿', '高尾', ix).ok, '徒歩連絡付き・隣接する候補は通る',
      route.routeContinuity(walked, '新宿', '高尾', ix).problems.join(' / '));
    // ChatGPT P1-3: 深夜の発生分換算(3時区切り境界 2:59/3:00/3:01 と翌0:30終電)
    const occ = route.trainOcc;
    report(occ(30, 60, 'h', 'w', 'h') === 1470, 'P1-3 深夜1時検索で翌0:30発を拾う', String(occ(30, 60, 'h', 'w', 'h')));
    report(occ(300, 60, 'h', 'w', 'h') === 300, 'P1-3 深夜1時検索で当日5:00始発を拾う');
    report(occ(180, 179, 'h', 'w', 'h') === 180 && occ(180, 180, 'w', 'w', 'h') === 180
      && occ(180, 181, 'h', 'w', 'h') === null, 'P1-3 3時境界(2:59/3:00/3:01)');
    report(occ(30, 1380, 'w', 'w', 'h') === 1470, 'P1-3 23時検索で0:30終電を拾う');
    // ChatGPT P1-4: 時刻指定の翌日解釈
    report(route.specMin('01:00', 1380).mins === 1500 && route.specMin('01:00', 1380).nextDay,
      'P1-4 23時に01:00指定は翌日');
    report(route.specMin('11:50', 720).mins === 710 && !route.specMin('11:50', 720).nextDay,
      'P1-4 直前に過ぎた指定は当日のまま');
    report(route.specMin('13:00', 720).mins === 780, 'P1-4 未来の指定は当日');
    // 運行情報分類: 将来の可能性だけのお知らせを運転見合わせにしない(2027-01-01 JR強風注意)
    try {
      const fdSrc = await readFile(path.join(ROOT, 'scripts/fetch-delay.mjs'), 'utf8');
      const m = fdSrc.match(/const classify = \(text = '', ends = null\) => \{[\s\S]*?\n\};/);
      const classify = eval('(' + m[0].replace('const classify = ', '').replace(/;$/, '') + ')');
      const notice = 'お知らせ 成田線は、強風が見込まれることから、遅れや行先変更、運休等が発生する可能性があります。'
        + 'また運行状況によっては、目的地まで通常より時間を要する場合があります。今後の運行情報や気象情報にご注意ください。';
      report(classify(notice) === 'other', '強風注意のお知らせは見合わせでなくお知らせ', classify(notice));
      report(classify('台風接近に伴い、明日は計画運休を実施する可能性があります。') === 'other',
        '計画運休の可能性はお知らせ');
      report(classify('遅れが出ています。今後、運休となる可能性があります。') === 'delay',
        '現在の遅れ＋運休の可能性は遅延');
      report(classify('運転を見合わせています。12時頃に再開する可能性があります。') === 'suspended',
        '現在の見合わせ＋再開の可能性は見合わせ');
      report(classify('南武線は、人身事故の影響で、川崎〜立川駅間の上下線の一部列車に遅れと運休がでています。') === 'partial',
        '一部列車の遅れと運休は一部運休');
      report(classify('直通運転を中止しています。') === 'through', '直通中止のみは直通運転中止');
      report(classify('寄居〜小川町駅間の上下線で運転を見合わせています。運転再開見込は立っていません。風が弱まり次第運転を再開します。') === 'partial',
        '再開見込が立っていない見合わせは再開でなく一部見合わせ', classify('寄居〜小川町駅間の上下線で運転を見合わせています。運転再開見込は立っていません。'));
      // 特定列車だけの中止は全線見合わせではない(2027-01-01 副都心線 S-TRAIN)
      const fukutoshin = '14時46分頃、西武秩父線 西吾野～正丸駅間で支障物と接触のため、ダイヤが乱れています。'
        + ' この影響でＳ－ＴＲＡＩＮ４・５号の運転を中止しています。';
      report(classify(fukutoshin) === 'partial', 'S-TRAIN中止+ダイヤ乱れは一部運休', classify(fukutoshin));
      report(classify('運転見合わせ' + fukutoshin) === 'partial', '状態欄連結でもS-TRAIN中止は一部運休');
      report(classify('強風のため、全線で運転を見合わせています。') === 'suspended', '全線見合わせは降格しない');
      report(classify('全線で運転を見合わせています。Ｓ－ＴＲＡＩＮ４号も運休しています。') === 'suspended',
        '全線見合わせ+特定列車運休は見合わせ');
      report(classify('人身事故のため、運転を中止しています。') === 'suspended', '無限定の運転中止は見合わせ');
      report(classify('一部列車に運休および遅れがでています。振替輸送は、■東武線全線（運転見合わせ区間をのぞく）で実施しています。') === 'partial',
        '振替区間の全線列挙を全線見合わせと誤読しない');
      report(classify('川越線への直通運転を再開しました。上下線の一部列車に遅れがでています。') === 'delay',
        '再開後も遅れがでていれば遅延');
      // 範囲判定: 以北等の方向指定は一部、端から端までの区間は全線(2027-01-01 湘南新宿/高崎)
      report(classify('湘南新宿ラインは、新宿駅以北の高崎線・宇都宮線の列車で運転を見合わせています。', ['大船', '大宮']) === 'partial',
        '以北の列車で見合わせは一部見合わせ');
      report(classify('高崎線は、東京〜高崎駅間の上下線で運転を見合わせています。', ['東京', '高崎']) === 'suspended',
        '端から端までの区間見合わせは全線見合わせ');
      report(classify('高崎線は、熊谷〜高崎駅間の上下線で運転を見合わせています。', ['東京', '高崎']) === 'partial',
        '端まで届かない区間見合わせは一部見合わせ');
      report(classify('宇都宮線は、上野〜宇都宮駅間の上下線で運転を見合わせています。', ['東京', '黒磯']) === 'partial',
        '両端でない区間見合わせは一部見合わせのまま');
      // 実在文の蓄積(2027-01-02 実データ照合分ほか)。[文, 期待, ラベル, 両端?]
      // 既知の未対応: 未開始の告知(「明日は始発から運転を見合わせます」
      // 「明日は計画運休を実施します」)は現状 suspended になる。直すときに
      // ここへ期待値 other のケースを追加すること(現状を固定しない)。
      const classifyCases = [
        ['若葉台駅で人身事故が発生したため、一部列車に運休が発生し、上下線で遅れがでています。', 'partial', '京王2027-01-02 一部列車運休+遅れは一部運休'],
        ['運転を見合わせていましたが、13時31分頃に運転を再開しました。現在、遅れがでています。', 'delay', '東急多摩川2027-01-02 再開後の遅れは遅延'],
        ['上下線で遅れがでています。', 'delay', 'ひらがな「遅れがでています」単独は遅延'],
        ['他社線との直通運転を中止しています。上下線の一部列車に遅れがでています。', 'delay', '直通中止+遅延併記は遅延優先'],
        ['強風のため、終日運休します。', 'suspended', '終日運休は見合わせ'],
        ['○○〜△△駅間は不通となっています。', 'partial', '区間不通は一部見合わせ'],
        ['振替輸送を実施しています。', 'other', '振替輸送のみはお知らせ'],
        ['平常どおり運転しています。', 'normal', '平常どおりは平常'],
        ['特急列車に運休が発生しています。', 'partial', '特急列車だけの運休は一部運休'],
        ['以下の列車を運休いたします。特急○○号', 'partial', '東武式「以下の列車を運休」は一部運休'],
        ['品川駅以南の列車で運転を見合わせています。', 'partial', '以南の列車で見合わせは一部見合わせ'],
      ];
      for (const [text, want, label, ends] of classifyCases) {
        const got = classify(text, ends ?? null);
        report(got === want, `分類 ${label}`, got === want ? '' : `期待=${want} 実際=${got}`);
      }
    } catch (e) { report(false, '運行情報分類チェック実行', String(e.message || e)); }
  }
} catch (e) { report(false, 'Node側チェック実行', String(e.message || e)); }

// ---------- 2. ブラウザ側: 実UIで再現例 ----------
async function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome-headless-shell']) {
    const p = await new Promise(r => { const x = spawn('which', [c]); let o = ''; x.stdout.on('data', d => o += d); x.on('close', () => r(o.trim())); x.on('error', () => r('')); });
    if (p) return p;
  }
  const base = path.join(homedir(), 'workspace/tools/browsers2/chrome-headless-shell');
  try { for (const v of await readdir(base)) { const p = path.join(base, v, 'chrome-headless-shell-linux64/chrome-headless-shell'); if (existsSync(p)) return p; } } catch {}
  return null;
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) throw 0;
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch { if (!res.headersSent) res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;
const chromeBin = await findChrome();
if (!chromeBin) { console.error('Chrome/Chromium が見つかりません'); process.exit(2); }
const profile = await mkdtemp(path.join(tmpdir(), 'tt-route-check-'));
const chrome = spawn(chromeBin, ['--headless=new', '--no-sandbox', '--disable-gpu', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
let port = 0;
for (let i = 0; i < 100 && !port; i++) {
  try { port = Number((await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); } catch { await new Promise(r => setTimeout(r, 100)); }
}
if (!port) { console.error('Chrome の起動に失敗しました'); chrome.kill(); process.exit(2); }
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map(); const jsErrors = [];
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Fetch.requestPaused') fulfillData(m.params);
  if (m.method === 'Runtime.exceptionThrown') jsErrors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || 'exception');
});
const cdp = (method, params = {}) => new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async expr => {
  const m = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || 'evaluate error');
  return m.result?.result?.value;
};
const dataCache = new Map();
let mockTimetable = null; // 新形式時刻表(路線ID・方向付き)のモック検証用
// 運行情報は既定で平常モック。実データ依存だと遅延状況で順位ケースが
// 不安定になる(2027-01-02運賃監査時に海浜幕張→本八幡が実遅延でFAIL)。
let mockDelay = { ok: true, updatedAt: new Date(Date.UTC(2027, 0, 13, 3, 0)).toISOString(), sources: [], lines: {} };
async function fulfillData({ requestId, request }) {
  try {
    const url = request.url.split('?')[0];
    if (mockDelay && url.endsWith('/delay.json')) {
      await cdp('Fetch.fulfillRequest', { requestId, responseCode: 200,
        responseHeaders: [{ name: 'content-type', value: 'application/json' }, { name: 'access-control-allow-origin', value: '*' }],
        body: Buffer.from(JSON.stringify(mockDelay)).toString('base64') });
      return;
    }
    if (mockTimetable && url.endsWith('/timetable.json')) {
      await cdp('Fetch.fulfillRequest', { requestId, responseCode: 200,
        responseHeaders: [{ name: 'content-type', value: 'application/json' }, { name: 'access-control-allow-origin', value: '*' }],
        body: Buffer.from(JSON.stringify(mockTimetable)).toString('base64') });
      return;
    }
    if (!dataCache.has(url)) { const r = await fetch(url); dataCache.set(url, r.ok ? Buffer.from(await r.arrayBuffer()) : null); }
    const body = dataCache.get(url); if (!body) throw 0;
    await cdp('Fetch.fulfillRequest', { requestId, responseCode: 200,
      responseHeaders: [{ name: 'content-type', value: 'application/json' }, { name: 'access-control-allow-origin', value: '*' }],
      body: body.toString('base64') });
  } catch { await cdp('Fetch.continueRequest', { requestId }).catch(() => {}); }
}
await mkdir(OUT, { recursive: true });
await cdp('Page.enable'); await cdp('Runtime.enable');
await cdp('Fetch.enable', { patterns: [{ urlPattern: '*raw.githubusercontent.com*' }] });
await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Tokyo' });
await cdp('Emulation.setDeviceMetricsOverride', { width: 900, height: 1180, deviceScaleFactor: 1, mobile: false });
// 平日(2027-01-13 水)12:00 JST に固定。山手線の次発バグは昼に顕著に出る
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `
  try { localStorage.setItem('tutorialDone','true'); localStorage.setItem('lang','"ja"'); localStorage.removeItem('rtOpt'); } catch(e) {}
  const RealDate = Date, FIXED = Date.UTC(2027, 0, 13, 3, 0, 0);
  class FakeDate extends RealDate { constructor(...a) { super(...(a.length ? a : [FIXED])); } static now() { return FIXED; } }
  window.Date = FakeDate;` });
await cdp('Page.navigate', { url: BASE });
await new Promise(r => setTimeout(r, 2000));
await ev(`document.querySelector('[data-view="route"]')?.click()`);
await new Promise(r => setTimeout(r, 1000));

const shot = async name => {
  const m = await cdp('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(OUT, name + '.png'), Buffer.from(m.result.data, 'base64'));
};
// 検索して候補カードのテキスト一覧を返す。候補が出なければ空配列
async function searchUI(from, to) {
  const before = jsErrors.length;
  await ev(`(() => { const f = document.querySelector('#rtFrom'), t = document.querySelector('#rtTo');
    if (f) f.value = ${JSON.stringify(from)}; if (t) t.value = ${JSON.stringify(to)};
    document.querySelector('[data-rgo]')?.click(); })()`);
  let cards = [];
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 500));
    cards = await ev(`[...document.querySelectorAll('#rtOut .rtcand')].map(c => c.innerText.replace(/\\s+/g, ' ').trim())`);
    if (cards.length) break;
  }
  await new Promise(r => setTimeout(r, 800)); // 時刻表読み込み後の再描画を待つ
  cards = await ev(`[...document.querySelectorAll('#rtOut .rtcand')].map(c => c.innerText.replace(/\\s+/g, ' ').trim())`);
  return { cards, errors: jsErrors.slice(before) };
}

// P1: 例外で結果が出なかった組
for (const [a, b] of [['大手町', '舞浜'], ['大手町', '新宿'], ['東京', '日本橋']]) {
  const { cards, errors } = await searchUI(a, b);
  console.log(`  ${a}→${b}: 候補${cards.length}件 ${cards[0] ? '/ 先頭: ' + cards[0].slice(0, 90) : ''}`);
  report(cards.length > 0 && errors.length === 0, `P1 ${a}→${b} が例外なく表示される`,
    errors.length ? errors[0].slice(0, 120) : cards.length ? '' : '候補なし');
  await shot(`p1-${a}-${b}`);
}
// P1: 徒歩なしジャンプ候補
for (const [a, b, x, y] of [['新宿', '高尾', '京王八王子', '八王子'], ['川崎', '町田', '京急鶴見', '鶴見']]) {
  const { cards, errors } = await searchUI(a, b);
  const jump = cards.filter(c => c.includes(x) && new RegExp(`(^|[^王急])${y}`).test(c.replace(x, '')) && !c.includes('徒歩'));
  console.log(`  ${a}→${b}: 候補${cards.length}件`);
  cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 130)}`));
  report(cards.length > 0 && jump.length === 0 && errors.length === 0, `P1 ${a}→${b} に徒歩なしジャンプ(${x}→${y})が無い`,
    jump.length ? jump[0].slice(0, 130) : '');
  await shot(`p1-${a}-${b}`);
}
// P3: 山手線の次発と順位(平日12:00固定)
for (const [a, b] of [['渋谷', '品川'], ['品川', '渋谷']]) {
  const { cards, errors } = await searchUI(a, b);
  console.log(`  ${a}→${b}: 候補${cards.length}件`);
  cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 130)}`));
  // 山手線直通候補(チップが「出発駅 › JY 山手線 › 到着駅」)。環状線は内回り/外回りを
  // 時刻表データで区別できないため、発時刻を出さず「目安」になるのが正しい
  const yama = cards.findIndex(c => c.includes(`${a} › JY 山手線 › ${b}`));
  const yamaCard = yama >= 0 ? cards[yama] : '';
  report(yama >= 0 && !/\d{1,2}:\d\d発/.test(yamaCard) && errors.length === 0,
    `P3 ${a}→${b} 山手線直通に誤った次発が出ていない`, yamaCard.slice(0, 130) || '山手線直通候補なし');
  report(yama >= 0 && yama < cards.length - 1, `P3 ${a}→${b} 山手線直通が最下位に落ちていない`,
    yama >= 0 ? `${yama + 1}位/${cards.length}件` : '山手線直通候補なし');
  await shot(`p3-${a}-${b}`);
}
// P2残り: 実UIでモノレール・相鉄直通・上野東京ラインが出るか
for (const [a, b, needle] of [['浜松町', '羽田空港第１・第２ターミナル', '東京モノレール'],
  ['二俣川', '新宿', '羽沢横浜国大'], ['大宮', '横浜', '東海道線']]) {
  const { cards, errors } = await searchUI(a, b);
  console.log(`  ${a}→${b}: 候補${cards.length}件`);
  cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 130)}`));
  report(cards.some(c => c.includes(needle)) && errors.length === 0,
    `P2残り ${a}→${b} に${needle}経由が出る`, cards[0]?.slice(0, 130) || '候補なし');
  await shot(`p2b-${a}-${b}`);
}
// 京葉線/武蔵野線: 昼間は海浜幕張発の武蔵野線直通が無く、南船橋始発の
// 府中本町行に南船橋で乗り換えるのが現実的な経路。南船橋〜西船橋の
// 時刻表行は路線IDが jr-keiyo で来るため、武蔵野線区間として拾えないと
// 「接続列車なし」扱いになり、市川塩浜まで行って支線で戻る経路が
// 先頭に来てしまう(2027-01-02 ユーザー指摘)。
{
  const { cards, errors } = await searchUI('海浜幕張', '本八幡');
  console.log(`  海浜幕張→本八幡: 候補${cards.length}件`);
  cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 160)}`));
  report(cards.length > 0 && cards[0].includes('南船橋') && !cards[0].includes('市川塩浜')
    && errors.length === 0,
    '海浜幕張→本八幡 先頭候補は南船橋乗換え(市川塩浜経由でない)',
    cards[0]?.slice(0, 160) || '候補なし');
  await shot('keiyo-海浜幕張-本八幡');
}
// P3生成側: 新形式時刻表(路線ID・方向・解決済み行先)のモックで表示側を検証する。
// 実データは次回 update-fares 実行まで旧形式なので、ここではモックで代用する。
{
  const row = (dn, min, ty, lid, dir) => [dn, 'w', String(min), ty, 0, lid, dir];
  mockTimetable = { updatedAt: 'mock', tt: {
    'jre|渋谷': [row('大崎', 721, '各駅停車', 'jr-yamanote', 'Test.South'),
      row('川越', 722, '快速', 'jr-saikyo', 'Test.North'),
      row('大崎', 723, '各駅停車', 'jr-saikyo', 'Test.South'),
      row('海老名', 725, '各駅停車', 'jr-saikyo', 'Test.South')],
    'jre|新宿': [row('大崎', 720, '各駅停車', 'jr-saikyo', 'Test.South'),
      row('高尾', 720, '快速', 'jr-chuo-rapid', 'Test.Out')],
    'jre|大崎': [row('新宿', 720, '各駅停車', 'jr-saikyo', 'Test.North')],
    'tokyu|渋谷': [row('菊名', 721, '各駅停車', 'tokyu-toyoko', 'Test.Out'),
      row('元町・中華街', 722, '急行', 'tokyu-toyoko', 'Test.Out'),
      row('横浜', 730, '各駅停車', 'tokyu-toyoko', 'Test.Out')],
    'tokyu|自由が丘': [row('横浜', 720, '急行', 'tokyu-toyoko', 'Test.Out')],
    'jre|東京': [row('八王子', 721, '快速', 'jr-chuo-rapid', 'Test.Out'),
      row('立川', 722, '快速', 'jr-chuo-rapid', 'Test.Out'),
      row('高尾', 724, '快速', 'jr-chuo-rapid', 'Test.Out')],
  } };
  await cdp('Page.navigate', { url: BASE });
  await new Promise(r => setTimeout(r, 2000));
  await ev(`document.querySelector('[data-view="route"]')?.click()`);
  await new Promise(r => setTimeout(r, 1000));
  const cases = [
    ['渋谷', '大崎', c => c.includes('12:03') && !c.includes('12:01'), '他路線(山手線)混入が除かれ埼京線12:03が次発'],
    ['渋谷', '横浜', c => c.includes('東横線') && c.includes('12:02') && !c.includes('12:01'), '直通(元町・中華街行12:02)が拾われ手前止まり(菊名行12:01)が除かれる'],
    ['東京', '高尾', c => c.includes('12:04') && !c.includes('12:01'), '手前止まり(八王子行)が除かれ高尾行12:04が次発'],
  ];
  for (const [a, b, ok, label] of cases) {
    const { cards, errors } = await searchUI(a, b);
    console.log(`  [mock] ${a}→${b}: 候補${cards.length}件`);
    cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 160)}`));
    report(cards.some(ok) && errors.length === 0, `P3モック ${a}→${b} ${label}`,
      cards.find(c => c.includes('次の電車'))?.slice(0, 160) || cards[0]?.slice(0, 160) || '候補なし');
    await shot(`p3mock-${a}-${b}`);
  }
  mockTimetable = null;
}

// ChatGPT全体レビュー: 乗換接続の実列車確認・直通中止・到着指定・翌日解釈(モック)
{
  const row = (dn, min, ty, lid, dir) => [dn, 'w', String(min), ty, 0, lid, dir];
  const reloadRoute = async () => {
    await cdp('Page.navigate', { url: BASE });
    await new Promise(r => setTimeout(r, 2000));
    await ev(`document.querySelector('[data-view="route"]')?.click()`);
    await new Promise(r => setTimeout(r, 1000));
  };
  const setTime = async (mode, val) => {
    await ev(`(() => { document.querySelector('[data-rttime="${mode}"]')?.click();
      const i = document.querySelector('#rtDep'); if (i) i.value = ${JSON.stringify(val)}; })()`);
    await new Promise(r => setTimeout(r, 300));
  };
  // P0-1: 大宮での接続が13:00まで無い(長い待ち)場合は所要に反映される
  mockTimetable = { updatedAt: 'mock', tt: {
    'jre|新宿': [row('大宮', 1261, '快速', 'jr-shonan-shinjuku', 'Test.North')],
    'jre|大宮': [row('宇都宮', 1340, '普通', 'jr-utsunomiya', 'Test.North')],
  } };
  await reloadRoute();
  {
    const { cards, errors } = await searchUI('新宿', '宇都宮');
    console.log('  [mock] 新宿→宇都宮(接続13:00):');
    cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 170)}`));
    const conn = cards.find(c => c.includes('湘南新宿ライン') && c.includes('宇都宮線') && c.includes('21:01'));
    const mins = conn ? Number(/約(\d+)分/.exec(conn)?.[1]) : 0;
    report(!!conn && mins >= 100 && errors.length === 0,
      'P0-1 乗換接続の長い待ちが所要時間に反映される', conn?.slice(0, 170) || '該当候補なし');
    await shot('p0-conn-wait');
  }
  // P0-1: 接続列車が無い(終電後)場合は明示される
  mockTimetable = { updatedAt: 'mock', tt: {
    'jre|新宿': [row('大宮', 1261, '快速', 'jr-shonan-shinjuku', 'Test.North')],
    'jre|大宮': [row('宇都宮', 660, '普通', 'jr-utsunomiya', 'Test.North')],
  } };
  await reloadRoute();
  {
    const { cards, errors } = await searchUI('新宿', '宇都宮');
    console.log('  [mock] 新宿→宇都宮(接続なし):');
    cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 170)}`));
    report(cards.some(c => c.includes('接続する列車が時刻表で見つかりません')) && errors.length === 0,
      'P0-1 接続列車が無い候補に明示が出る', cards[0]?.slice(0, 170) || '候補なし');
    await shot('p0-conn-none');
  }
  // P0-2: 直通運転中止では直通扱いせず乗換として数える
  mockTimetable = null;
  mockDelay = { ok: true, updatedAt: new Date(Date.UTC(2027, 0, 13, 3, 0)).toISOString(), sources: [],
    lines: { 'tm-hanzomon': { s: 'through', t: '東武線との直通運転を中止しています。' } } };
  await reloadRoute();
  {
    const { cards, errors } = await searchUI('渋谷', '曳舟');
    console.log('  [mock] 渋谷→曳舟(半蔵門線直通中止):');
    cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 170)}`));
    const hz = cards.find(c => c.includes('半蔵門線'));
    report(!!hz && /乗換え[1-9]回/.test(hz) && errors.length === 0,
      'P0-2 直通中止時は乗換として数える', hz?.slice(0, 170) || '半蔵門線候補なし');
    await shot('p0-through-suspended');
  }
  // 中央総武線の一部運休(範囲=全線・本文区間は新検見川〜稲毛)でも、
  // 無関係な西船橋〜本八幡区間を使う南船橋乗換え経路を大きく下げない。
  // あわせて、本八幡まで電車で着く候補に徒歩を足した候補が出ないこと。
  mockDelay = { ok: true, updatedAt: new Date(Date.UTC(2027, 0, 13, 3, 0)).toISOString(), sources: [],
    lines: { 'jr-chuo-sobu': { s: 'partial', r: '全線',
      t: '中央・総武各駅停車は、新検見川〜稲毛駅間での架線に支障物の影響で、上下線の一部列車に遅れと運休がでています。' } } };
  await reloadRoute();
  {
    const { cards, errors } = await searchUI('海浜幕張', '本八幡');
    console.log('  [mock] 海浜幕張→本八幡(中央総武一部運休・区間外):');
    cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 170)}`));
    report(cards.length > 0 && cards[0].includes('南船橋') && !cards[0].includes('市川塩浜')
      && errors.length === 0,
      '区間外の一部運休で南船橋乗換えが先頭から落ちない', cards[0]?.slice(0, 170) || '候補なし');
    report(!cards.some(c => c.includes('中央・総武線') && c.includes('徒歩')),
      '本八幡まで電車の候補に徒歩が付いていない',
      cards.find(c => c.includes('中央・総武線') && c.includes('徒歩'))?.slice(0, 170) || '');
    await shot('keiyo-mock-partial');
  }
  // 順位監査(2027-01-02): 一部運休区間を通る最速候補が、約2〜3倍遅い迂回や
  // 約137分の大回りより下に沈まない。partialペナルティを絶対値にしない。
  mockDelay = { ok: true, updatedAt: new Date(Date.UTC(2027, 0, 13, 3, 0)).toISOString(), sources: [],
    lines: { 'jr-chuo-sobu': { s: 'partial', r: '西船橋〜本八幡',
      t: '中央・総武各駅停車は、西船橋〜本八幡駅間で一部列車に運休がでています。' } } };
  await reloadRoute();
  {
    const { cards, errors } = await searchUI('海浜幕張', '本八幡');
    console.log('  [mock] 海浜幕張→本八幡(中央総武一部運休・区間内):');
    cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 170)}`));
    const mins = cards.map(c => Number(/約(\d+)分/.exec(c)?.[1] || 0));
    report(cards.length > 0 && cards[0].includes('南船橋') && errors.length === 0,
      '一部運休でも最速の南船橋乗換えが先頭', cards[0]?.slice(0, 170) || '候補なし');
    report(!mins.some(m => m > 90),
      '大回り候補(90分超)が5件に入らない', mins.join(','));
    await shot('rank-mock-partial');
  }
  // 順位監査: bestモードは到着見込み順。発時刻のある候補同士で
  // 到着が遅い候補が先頭に来ない(渋谷→池袋)。
  mockDelay = { ok: true, updatedAt: new Date(Date.UTC(2027, 0, 13, 3, 0)).toISOString(), sources: [], lines: {} };
  await reloadRoute();
  {
    const { cards, errors } = await searchUI('渋谷', '池袋');
    console.log('  [mock] 渋谷→池袋(到着順):');
    cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 170)}`));
    const arrs = cards.map(c => { const m = /(\d{1,2}):(\d{2})着/.exec(c); return m ? Number(m[1]) * 60 + Number(m[2]) : null; })
      .filter(x => x != null);
    report(arrs.length >= 2 && arrs[0] === Math.min(...arrs) && errors.length === 0,
      '渋谷→池袋 先頭候補の到着が最も早い', arrs.join(','));
    await shot('rank-arrival-order');
  }
  mockDelay = null;
  // P1-5/P1-4: 到着指定は実列車に寄せ、過去の指定時刻は翌日として明示する
  mockTimetable = { updatedAt: 'mock', tt: {
    'jre|東京': [row('高尾', 724, '快速', 'jr-chuo-rapid', 'Test.Out')],
  } };
  await reloadRoute();
  await setTime('arr', '13:10');
  {
    const { cards, errors } = await searchUI('東京', '高尾');
    console.log('  [mock] 東京→高尾(13:10到着希望):');
    cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 170)}`));
    report(cards.some(c => c.includes('12:04')) && errors.length === 0,
      'P1-5 到着指定で実列車(12:04発)に寄せる', cards[0]?.slice(0, 170) || '候補なし');
    await shot('p1-arr-spec');
  }
  await setTime('dep', '01:00');
  {
    const { cards, errors } = await searchUI('東京', '高尾');
    const out = await ev(`document.querySelector('#rtOut')?.innerText.replace(/\\s+/g, ' ') || ''`);
    console.log('  [mock] 東京→高尾(01:00指定・現在12:00):');
    cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 170)}`));
    report(out.includes('翌日として検索') && cards.some(c => c.includes('翌')) && errors.length === 0,
      'P1-4 過去の指定時刻は翌日として明示する', out.slice(0, 170));
    await shot('p1-spec-nextday');
  }
  await setTime('dep', '');
  mockTimetable = null;
}
report(jsErrors.length === 0, 'JS例外なし(全体)', jsErrors.slice(0, 3).join(' / ').slice(0, 200));
console.log(`\nスクリーンショット: ${OUT}`);
console.log(failures ? `結果: ${failures}件 FAIL` : '結果: 全項目 PASS');
chrome.kill(); server.close();
process.exit(failures ? 1 : 0);
