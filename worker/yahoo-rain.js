// Tokyo-trains 雨強度プロキシ (Cloudflare Workers)
//
// Yahoo!気象情報APIのClient IDは第三者が参照できる場所に記載できないため、
// IDはWorkerのSecret (YAHOO_CLIENT_ID) に置き、ブラウザには渡さない。
// 規約対応: 取得結果は保存・キャッシュせず、そのまま返す (Cache-Control: no-store)。
// 座標は関東7都市の許可リストのみ。ブラウザからは都市コードだけを受け取る。

const CITIES = {
  '130000': [139.69, 35.69], // 東京
  '140000': [139.64, 35.44], // 横浜
  '110000': [139.65, 35.86], // さいたま
  '120000': [140.12, 35.61], // 千葉
  '080000': [140.45, 36.34], // 水戸
  '090000': [139.88, 36.57], // 宇都宮
  '100000': [139.06, 36.39], // 前橋
};
const ALLOWED_ORIGIN = 'https://susukiling.github.io';

// 簡易レート制限 (同一isolate内のみ。厳密な制限はCloudflare側設定で)
const hits = new Map();
const LIMIT = 60, WINDOW_MS = 60_000;
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 1000) hits.clear();
  return arr.length > LIMIT;
}

const cors = origin => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Vary': 'Origin',
});
const json = (obj, status, origin) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(origin) },
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (origin !== ALLOWED_ORIGIN) return json({ error: 'forbidden origin' }, 403, ALLOWED_ORIGIN);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'GET') return json({ error: 'method not allowed' }, 405, origin);
    if (!env.YAHOO_CLIENT_ID) return json({ error: 'secret not set' }, 500, origin);
    if (rateLimited(request.headers.get('CF-Connecting-IP') || 'unknown')) return json({ error: 'rate limited' }, 429, origin);

    const city = new URL(request.url).searchParams.get('city') || '';
    const coord = CITIES[city];
    if (!coord) return json({ error: 'unknown city' }, 400, origin);

    const url = `https://map.yahooapis.jp/weather/V1/place?coordinates=${coord[0]},${coord[1]}&appid=${encodeURIComponent(env.YAHOO_CLIENT_ID)}&output=json`;
    let upstream;
    try {
      upstream = await fetch(url, { cf: { cacheTtl: 0, cacheEverything: false } });
    } catch {
      return json({ error: 'upstream fetch failed' }, 502, origin);
    }
    // 結果は保存せず、そのまま返す
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...cors(origin),
      },
    });
  },
};
