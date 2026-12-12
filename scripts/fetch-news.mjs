// 関東の鉄道・防災に関係する最新ニュースの候補を集める。
// 第一候補は Gemini(Google検索によるグラウンディング)。クォータ超過(429)のときだけ
// Groq の GPT-OSS(browser_search 内蔵)に切り替える。
// ※ groq/compound・compound-mini は 2026-09-21 に廃止済みなので使わない。どちらも使えないときは前回の news.json を
// そのまま残すため、何も書かずに正常終了する(失敗通知を出さない)。
// 表示するかどうかは人が承認する(リモコン)。出典は必ず保存して表示する。
import { writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const GEMINI_KEY = process.env.GEMINI_API_KEY, GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const GROQ_KEY = process.env.GROQ_API_KEY, GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const prompt = (how) => `関東(東京・神奈川・埼玉・千葉・茨城・栃木・群馬)に関係する今日の重要なニュースを、重要なものから最大5件、${how}で調べてください。社会・政治・経済・事件・事故・災害などの一般ニュースを中心に選んでください。鉄道の遅延・運休などの運行情報は別で取得しているので、原則として選ばないでください。ただし大きな事故や災害など、一般ニュースとしても重要なものは含めてかまいません。NHKや読売などで「速報」として報じられている重要なニュースがあれば、必ず含めて、配列の先頭に置いてください。該当するニュースが少ない場合でも、確認できたものは返してください。
情報源は、NHKニュース（news.web.nhk）、読売新聞（yomiuri.co.jp）、Googleニュースなどの主要ニュースサイトを優先して確認し、そこに載っている記事の中から重要なものを選んでください。信頼できる情報源で確認できないものは選ばないでください。
事実だけを書き、推測や誇張はしないでください。確認できないことは書かないでください。
出力は次のJSON配列だけ(前後に文章やコードブロックを付けない):
[{"title":"30字以内の見出し","summary":"80字以内の要約","kind":"rail か disaster か other"}]
該当するものがなければ [] を返してください。`;
const parseItems = (text) => {
  const m = String(text || '').match(/\[[\s\S]*\]/);
  const arr = JSON.parse(m ? m[0] : '[]');
  return (Array.isArray(arr) ? arr : []).filter(x => x?.title).slice(0, 5)
    .map(x => ({ id: createHash('sha1').update(String(x.title)).digest('hex').slice(0, 10), title: String(x.title).slice(0, 60), summary: String(x.summary || '').slice(0, 160), kind: x.kind || 'other' }));
};

async function viaGemini() {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt('Google検索') }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0.2 } }),
  });
  const j = await r.json();
  if (!r.ok) { const e = new Error(`Gemini error ${r.status} ${JSON.stringify(j).slice(0, 300)}`); e.status = r.status; throw e; }
  const cand = j.candidates?.[0], text = (cand?.content?.parts || []).map(p => p.text || '').join('').trim();
  const gm = cand?.groundingMetadata || {};
  const sources = (gm.groundingChunks || []).map(c => ({ t: c.web?.title || c.web?.domain || '', u: c.web?.uri || '' })).filter(x => x.u);
  return { model: GEMINI_MODEL, items: parseItems(text), sources, entry: gm.searchEntryPoint?.renderedContent || '' };
}

// executed_tools の中から出典URLを拾う(形式が変わっても壊れないよう再帰的に探す)
function collectSources(node, out = [], seen = new Set()) {
  if (!node || out.length >= 10) return out;
  if (typeof node === 'string') {
    for (const u of node.match(/https?:\/\/[^\s"'<>\\)]+/g) || []) {
      if (!seen.has(u)) { seen.add(u); out.push({ t: '', u }); }
    }
    return out;
  }
  if (Array.isArray(node)) { for (const v of node) collectSources(v, out, seen); return out; }
  if (typeof node === 'object') {
    const u = node.url || node.uri || node.link;
    if (typeof u === 'string' && /^https?:\/\//.test(u) && !seen.has(u)) {
      seen.add(u); out.push({ t: String(node.title || node.name || ''), u });
    }
    for (const v of Object.values(node)) collectSources(v, out, seen);
  }
  return out;
}

async function viaGroq(model = GROQ_MODEL) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${GROQ_KEY}` },
    body: JSON.stringify({
      model, temperature: 0.2, reasoning_effort: 'low',
      messages: [{ role: 'user', content: prompt('Web検索') }],
      tools: [{ type: 'browser_search' }],
    }),
  });
  const j = await r.json();
  if (!r.ok) { const e = new Error(`Groq error ${r.status} ${JSON.stringify(j).slice(0, 300)}`); e.status = r.status; throw e; }
  console.log('Groq usage', model, JSON.stringify(j.usage || {}));
  const msg = j.choices?.[0]?.message || {};
  return { model, items: parseItems(msg.content), sources: collectSources([msg.executed_tools || [], msg.annotations || []]), entry: '' };
}

let result = null;
if (GEMINI_KEY) {
  try {
    const r = await viaGemini();
    if (r.items.length && r.sources.length) result = r;
    else console.log(`Gemini は候補${r.items.length}件・出典${r.sources.length}件のため Groq に切り替えます`);
  }
  catch (e) {
    if (e.status !== 429) { console.error(e.message); process.exit(1); }
    console.log('Gemini クォータ超過(429)。Groq に切り替えます');
  }
} else console.log('GEMINI_API_KEY がありません');
if (!result && GROQ_KEY) {
  for (const model of [GROQ_MODEL, 'openai/gpt-oss-20b']) {
    try {
      const r = await viaGroq(model);
      if (r.items.length && r.sources.length) { result = r; break; }
      console.log(`Groq ${model} は候補${r.items.length}件・出典${r.sources.length}件のため次を試します`);
    }
    catch (e) { console.log(`Groq ${model} で取得できませんでした:`, e.message); }
  }
}
if (!result) { console.log('取得できませんでした。前回の news.json をそのまま使います'); process.exit(0); }
const { items } = result;
if (!items.length) { console.log('候補が0件のため、前回の news.json をそのまま使います'); process.exit(0); }
if (items.length && !result.sources.length) { console.log('出典が付かない回答のため破棄し、前回の news.json をそのまま使います'); process.exit(0); }
await writeFile(new URL('../data/news.json', import.meta.url), JSON.stringify({ updatedAt: new Date().toISOString(), model: result.model, items, sources: result.sources.slice(0, 10), entry: result.entry }));
console.log('news items', items.length, 'sources', result.sources.length, 'model', result.model);
