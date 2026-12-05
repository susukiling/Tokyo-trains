// Gemini(Google検索によるグラウンディング)で、関東の鉄道・防災に関係する最新ニュースの候補を集める。
// 表示するかどうかは人が承認する(リモコン)。出典(groundingChunks)と検索候補(searchEntryPoint)は必ず保存して表示する。
import { writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const KEY = process.env.GEMINI_API_KEY, MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
if (!KEY) { console.log('GEMINI_API_KEY がありません。スキップ'); process.exit(0); }
const prompt = `関東(東京・神奈川・埼玉・千葉・茨城・栃木・群馬)の、今日の鉄道の運行や防災(大雨・台風・地震・停電など)に関係する最新のニュースを、重要なものから最大5件、Google検索で調べてください。
事実だけを書き、推測や誇張はしないでください。確認できないことは書かないでください。
出力は次のJSON配列だけ(前後に文章やコードブロックを付けない):
[{"title":"30字以内の見出し","summary":"80字以内の要約","kind":"rail か disaster か other"}]
該当するものがなければ [] を返してください。`;
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
  body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0.2 } }),
});
const j = await r.json();
if (!r.ok) { console.error('Gemini error', r.status, JSON.stringify(j).slice(0, 300)); process.exit(1); }
const cand = j.candidates?.[0], text = (cand?.content?.parts || []).map(p => p.text || '').join('').trim();
const m = text.match(/\[[\s\S]*\]/); let arr = []; try { arr = JSON.parse(m ? m[0] : '[]'); } catch { console.error('JSON parse failed:', text.slice(0, 200)); process.exit(1); }
const gm = cand?.groundingMetadata || {};
const sources = (gm.groundingChunks || []).map(c => ({ t: c.web?.title || c.web?.domain || '', u: c.web?.uri || '' })).filter(x => x.u);
if (arr.length && !sources.length) { console.error('出典が付かない回答のため破棄します(グラウンディングされていない)'); arr = []; }
const items = arr.filter(x => x?.title).slice(0, 5).map(x => ({ id: createHash('sha1').update(String(x.title)).digest('hex').slice(0, 10), title: String(x.title).slice(0, 60), summary: String(x.summary || '').slice(0, 160), kind: x.kind || 'other' }));
await writeFile(new URL('../data/news.json', import.meta.url), JSON.stringify({ updatedAt: new Date().toISOString(), model: MODEL, items, sources: sources.slice(0, 10), entry: gm.searchEntryPoint?.renderedContent || '' }));
console.log('news items', items.length, 'sources', sources.length);
