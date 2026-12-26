// Firebase AI Logic(Gemini)による翻訳。Firebaseが未設定、またはSDKを読み込めないときは何もしません。
// ・自由文の案内(辞書に無い原因文)を、駅表示の下段の言語へ翻訳
// ・設定から「好きな言語」を追加(固定文言を一括翻訳して端末に保存)
// 注意: AIの翻訳は誤ることがあります。画面には「AI翻訳」と表示します。
import { firebaseConfig, aiModel } from './firebase-config.js';
const VA = '11.10.0';   // firebase/ai(Gemini Developer API)が使えるSDKの版
export const aiAvailable = !!(firebaseConfig.apiKey && firebaseConfig.projectId);
let model = null, failedUntil = 0;

async function getModel() {
  if (model) return model;
  const [app, ai] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${VA}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${VA}/firebase-ai.js`),
  ]);
  const a = app.initializeApp(firebaseConfig, 'ai');
  const svc = ai.getAI(a, { backend: new ai.GoogleAIBackend() });
  model = ai.getGenerativeModel(svc, { model: aiModel || 'gemini-2.5-flash', generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } });
  return model;
}
async function ask(prompt) {
  if (!aiAvailable || Date.now() < failedUntil) throw new Error('ai unavailable');
  try {
    const m = await getModel(), r = await m.generateContent(prompt);
    return JSON.parse(r.response.text());
  } catch (e) { failedUntil = Date.now() + 60_000; throw e; }   // 失敗したら1分は呼ばない
}

const CK = 'aiTr', cache = (() => { try { return JSON.parse(localStorage.getItem(CK)) || {}; } catch { return {}; } })();
const keep = () => { try { const k = Object.keys(cache); if (k.length > 600) k.slice(0, 200).forEach(x => delete cache[x]); localStorage.setItem(CK, JSON.stringify(cache)); } catch {} };
export const cached = (text, lang) => cache[`${lang}|${text}`] || '';

const RULES = 'You translate Japanese railway operator announcements for visitors. Keep the meaning exact and short. Never add information that is not in the source. Keep line and station names recognizable (conventional romanization or the usual local rendering). ';
let queue = new Map(), timer = 0, onDone = () => {};
export const onTranslated = f => { onDone = f; };
export function request(text, lang, langName) {
  const key = `${lang}|${text}`;
  if (cache[key] || !aiAvailable || queue.has(key)) return;
  queue.set(key, { text, lang, langName });
  clearTimeout(timer); timer = setTimeout(flush, 400);
}
async function flush() {
  const items = [...queue.values()].slice(0, 20); queue = new Map();
  const byLang = {}; for (const it of items) (byLang[it.lang] ||= { name: it.langName, texts: [] }).texts.push(it.text);
  for (const [lang, g] of Object.entries(byLang)) {
    try {
      const out = await ask(`${RULES}Translate each string into ${g.name}. Return only a JSON array of strings with exactly ${g.texts.length} items in the same order.\n${JSON.stringify(g.texts)}`);
      if (Array.isArray(out) && out.length === g.texts.length && out.every(x => typeof x === 'string')) {
        g.texts.forEach((t, i) => { cache[`${lang}|${t}`] = out[i].trim(); }); keep(); onDone();
      }
    } catch (e) { console.warn('AI翻訳に失敗', e); }
  }
}

// 好きな言語を追加: 固定文言を英語から一括翻訳
export const SRC = {
  S: { normal: 'Operating normally', delay: 'Delayed', partial: 'Partially suspended', suspended: 'Service suspended', resumed: 'Service resumed', other: 'Notice', unknown: 'No information' },
  B: { status: 'Status', title: 'Train Status', cause: 'Cause', allNormal: 'All lines are running normally.', noCause: "Please check the operator's announcements for details." },
  all: 'All lines', unann: 'Not officially announced yet', cnt: 'Delayed trains: {n} (up to about {m} min)',
};
export async function buildDict(name, causesEn) {
  const src = { ...SRC, causes: causesEn };
  const out = await ask(`${RULES}Translate every string value of this JSON into ${name}. Keep the keys and the {n} and {m} placeholders unchanged. Also add "label" (the language's own name written in that language) and "html" (its BCP-47 tag). Return only JSON.\n${JSON.stringify(src)}`);
  const ok = o => o && typeof o === 'object' && Object.keys(src.S).every(k => typeof o.S?.[k] === 'string') && Object.keys(src.B).every(k => typeof o.B?.[k] === 'string')
    && Object.keys(causesEn).every(k => typeof o.causes?.[k] === 'string') && ['all', 'unann', 'cnt', 'label'].every(k => typeof o[k] === 'string') && o.cnt.includes('{n}') && o.cnt.includes('{m}');
  if (!ok(out)) throw new Error('翻訳結果の形式が不正です');
  return out;
}
