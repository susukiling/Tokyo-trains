// 遅延原因: 日本語の案内文からキーワードで原因コードを推定し、7言語に翻訳する。
// 取得元(ODPT等)が日本語/英語の原文しか持たないため、定型の原因だけを正確に訳す方式です。
// mn/az/ko/zh は機械的な訳なので、公開前にネイティブの確認を推奨します。
export const CAUSES = [
  { id:'accident', re:/人身事故/, t:{ ja:'人身事故', en:'an accident involving a person', ko:'인명 사고', zh:'人身事故', mn:'хүний осол', az:'şəxslə bağlı qəza', 'ja-kobun':'人の災ひ' } },
  { id:'signal', re:/信号/, t:{ ja:'信号トラブル', en:'signal trouble', ko:'신호 장애', zh:'信号故障', mn:'дохионы доголдол', az:'siqnal nasazlığı', 'ja-kobun':'合図の不具合' } },
  { id:'vehicle', re:/車両(点検|故障|トラブル|の不具合)|車両/, t:{ ja:'車両点検', en:'a vehicle inspection', ko:'차량 점검', zh:'车辆检查', mn:'тэрэгний үзлэг', az:'vaqon yoxlaması', 'ja-kobun':'車の検め' } },
  { id:'crossing', re:/踏切/, t:{ ja:'踏切安全確認', en:'a level crossing safety check', ko:'건널목 안전 확인', zh:'道口安全确认', mn:'төмөр замын гарамд аюулгүй байдлын шалгалт', az:'dəmir yolu keçidində təhlükəsizlik yoxlaması', 'ja-kobun':'踏切の安全を確かむること' } },
  { id:'connection', re:/接続待合/, t:{ ja:'接続待合せ', en:'waiting for a connecting train', ko:'환승 열차 대기', zh:'等候接驳列车', mn:'холбох галт тэрэг хүлээх', az:'bağlantılı qatarın gözlənilməsi', 'ja-kobun':'乗り継ぎの待ち合はせ' } },
  { id:'animal', re:/動物|鹿|猪|イノシシ|カモシカ|熊|サル/, t:{ ja:'動物との衝突', en:'a collision with an animal', ko:'동물과의 충돌', zh:'与动物碰撞', mn:'амьтантай мөргөлдсөн', az:'heyvanla toqquşma', 'ja-kobun':'獣との行き合ひ' } },
  { id:'obstacle', re:/線路内|立入|立ち入り|支障物|異物|人立入/, t:{ ja:'線路内支障', en:'an obstruction on the tracks', ko:'선로 내 지장물', zh:'轨道内异物', mn:'замд саад тотгор', az:'yolda maneə', 'ja-kobun':'線路の障り' } },
  { id:'noise', re:/異音/, t:{ ja:'異音の確認', en:'a check of an abnormal noise', ko:'이상음 확인', zh:'异响确认', mn:'хачин дууг шалгаж буй', az:'qeyri-adi səsin yoxlanılması', 'ja-kobun':'怪しき音を確かむること' } },
  { id:'power', re:/停電|架線|電気設備|電力/, t:{ ja:'停電・架線トラブル', en:'a power or overhead wire problem', ko:'정전·전차선 장애', zh:'停电或接触网故障', mn:'цахилгаан, дамжуулах утасны доголдол', az:'elektrik və ya kontakt şəbəkəsi nasazlığı', 'ja-kobun':'電の障り' } },
  { id:'weather', re:/大雨|強風|風の影響|大雪|降雪|雪|地震|雷|台風|天候|雨/, t:{ ja:'天候・自然災害', en:'bad weather or a natural disaster', ko:'악천후·재해', zh:'天气或自然灾害', mn:'цаг агаар, байгалийн гамшиг', az:'hava şəraiti və ya təbii fəlakət', 'ja-kobun':'天つ風雨のため' } },
  { id:'sick', re:/急病|病人|体調不良/, t:{ ja:'急病人の救護', en:'assistance to an ill passenger', ko:'응급 환자 구호', zh:'救护急病乘客', mn:'өвчтэй зорчигчид тусламж үзүүлж буй', az:'xəstə sərnişinə yardım', 'ja-kobun':'急病の客を助くること' } },
  { id:'passenger', re:/お客様対応|乗客対応|混雑|ご案内|乗車/, t:{ ja:'お客様対応', en:'passenger handling', ko:'승객 대응', zh:'处理乘客事务', mn:'зорчигчтой холбоотой арга хэмжээ', az:'sərnişinlərlə iş', 'ja-kobun':'客の応対' } },
  { id:'door', re:/ドア|扉/, t:{ ja:'ドア点検', en:'a door inspection', ko:'문 점검', zh:'车门检查', mn:'хаалганы үзлэг', az:'qapı yoxlaması', 'ja-kobun':'扉の検め' } },
  { id:'construction', re:/工事/, t:{ ja:'工事', en:'construction work', ko:'공사', zh:'施工', mn:'барилгын ажил', az:'tikinti işləri', 'ja-kobun':'普請のため' } },
  { id:'ripple', re:/ダイヤ(が)?乱れ|前の列車|遅れの影響|折り返し/, t:{ ja:'ダイヤの乱れ', en:'earlier delays', ko:'앞선 열차의 지연', zh:'前序列车延误', mn:'өмнөх галт тэрэгний хоцролт', az:'əvvəlki qatarların gecikməsi', 'ja-kobun':'先の列車の遅れ' } },
  { id:'inspection', re:/点検/, t:{ ja:'点検', en:'an inspection', ko:'점검', zh:'检查', mn:'үзлэг', az:'yoxlama', 'ja-kobun':'検め' } },
];
import { mapVals, s2t } from './zhtw.js';
import { EXTRA } from './langs.js';
for (const c of CAUSES) { c.t['zh-tw'] = s2t(c.t.zh); for (const [k, v] of Object.entries(EXTRA)) c.t[k] = v.causes[c.id]; }
export const classifyCause = (text = '') => CAUSES.find(c => c.re.test(text)) || null;
export const causeLabel = (c, lang) => (c ? (c.t[lang] || c.t.en || c.t.ja) : '');

// 状況の一文(下の流れる文字用)。{line}=路線名 {cause}=原因(なければ省略形)
const SENT = {
  ja:{ delay:['{line}は、{cause}の影響で遅れが出ています。','{line}は、遅れが出ています。'], partial:['{line}は、{cause}の影響で一部区間で運転を見合わせています。','{line}は、一部区間で運転を見合わせています。'], suspended:['{line}は、{cause}の影響で運転を見合わせています。','{line}は、運転を見合わせています。'], resumed:['{line}は、{cause}の影響で遅れが出ていましたが、運転を再開しました。','{line}は、運転を再開しました。'], other:['{line}についてのお知らせです({cause})。','{line}についてのお知らせです。'] },
  en:{ delay:['The {line} is delayed due to {cause}.','The {line} is experiencing delays.'], partial:['Services on part of the {line} are suspended due to {cause}.','Services on part of the {line} are suspended.'], suspended:['Services on the {line} are suspended due to {cause}.','Services on the {line} are suspended.'], resumed:['Services on the {line} have resumed after {cause}.','Services on the {line} have resumed.'], other:['Notice for the {line}: {cause}.','Notice for the {line}.'] },
  ko:{ delay:['{line}: {cause}의 영향으로 열차가 지연되고 있습니다.','{line}: 열차가 지연되고 있습니다.'], partial:['{line}: {cause}의 영향으로 일부 구간 운행을 중지하고 있습니다.','{line}: 일부 구간 운행을 중지하고 있습니다.'], suspended:['{line}: {cause}의 영향으로 운행을 중지하고 있습니다.','{line}: 운행을 중지하고 있습니다.'], resumed:['{line}: {cause}의 영향이 있었으나 운행을 재개했습니다.','{line}: 운행을 재개했습니다.'], other:['{line} 안내: {cause}.','{line} 관련 안내입니다.'] },
  zh:{ delay:['{line}因{cause}出现延误。','{line}出现延误。'], partial:['{line}因{cause}部分区间暂停运行。','{line}部分区间暂停运行。'], suspended:['{line}因{cause}暂停运行。','{line}暂停运行。'], resumed:['{line}受{cause}影响后已恢复运行。','{line}已恢复运行。'], other:['{line}通知:{cause}。','{line}通知。'] },
  mn:{ delay:['{line}: {cause} шалтгаанаар галт тэрэг хоцорч байна.','{line}: галт тэрэг хоцорч байна.'], partial:['{line}: {cause} шалтгаанаар зарим хэсэгт хөдөлгөөн түр зогссон.','{line}: зарим хэсэгт хөдөлгөөн түр зогссон.'], suspended:['{line}: {cause} шалтгаанаар хөдөлгөөн түр зогссон.','{line}: хөдөлгөөн түр зогссон.'], resumed:['{line}: хөдөлгөөн дахин эхэлсэн ({cause}).','{line}: хөдөлгөөн дахин эхэлсэн.'], other:['{line}: мэдэгдэл ({cause}).','{line}: мэдэгдэл.'] },
  az:{ delay:['{line}: {cause} səbəbindən qatarlar gecikir.','{line}: qatarlar gecikir.'], partial:['{line}: {cause} səbəbindən hərəkət qismən dayandırılıb.','{line}: hərəkət qismən dayandırılıb.'], suspended:['{line}: {cause} səbəbindən hərəkət dayandırılıb.','{line}: hərəkət dayandırılıb.'], resumed:['{line}: hərəkət bərpa olunub ({cause}).','{line}: hərəkət bərpa olunub.'], other:['{line}: bildiriş ({cause}).','{line}: bildiriş.'] },
  'ja-kobun':{ delay:['{line}は、{cause}のため遅れ候。','{line}は、遅れ候。'], partial:['{line}は、{cause}のため一部運行を見合はせ候。','{line}は、一部運行を見合はせ候。'], suspended:['{line}は、{cause}のため運行を見合はせ候。','{line}は、運行を見合はせ候。'], resumed:['{line}は、運行を再び始め候。','{line}は、運行を再び始め候。'], other:['{line}につき、{cause}。','{line}につき、おしらせ候。'] },
};
SENT['zh-tw'] = mapVals(SENT.zh); for (const [k, v] of Object.entries(EXTRA)) SENT[k] = v.SENT;
export function sentence(lang, status, line, cause) {
  const s = (SENT[lang] || SENT.ja)[status] || (SENT[lang] || SENT.ja).other;
  return (cause ? s[0] : s[1]).replace('{line}', line).replace('{cause}', cause || '');
}

// 案内文(日本語)→ 指定言語の原因ラベル。推定できなければ空文字
export const causeText = (text, lang) => causeLabel(classifyCause(text), lang);

export const registerCauses = (id, map) => { for (const c of CAUSES) if (map[c.id]) c.t[id] = map[c.id]; };
