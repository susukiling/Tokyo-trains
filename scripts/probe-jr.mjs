// ODPTチャレンジ JR東日本 GTFS-RT(trip_update)の中身を確認するだけのテスト用スクリプト
import GtfsRt from 'gtfs-realtime-bindings';
const tok = (process.env.ODPT_CHALLENGE_TOKEN || process.env.ODPT_TOKEN);
if (!tok) { console.log('ODPT_TOKEN が未設定です'); process.exit(0); }
const url = `https://api-challenge.odpt.org/api/v4/gtfs/realtime/jreast_odpt_train_trip_update?acl:consumerKey=${tok}`;
const r = await fetch(url);
console.log('HTTP', r.status, r.headers.get('content-type'));
if (!r.ok) { console.log((await r.text()).slice(0, 300)); process.exit(0); }
const feed = GtfsRt.transit_realtime.FeedMessage.decode(new Uint8Array(await r.arrayBuffer()));
console.log('timestamp', Number(feed.header.timestamp), 'entities', feed.entity.length);
const routes = new Map(), delays = [];
for (const e of feed.entity) {
  const tu = e.tripUpdate; if (!tu) continue;
  const rid = tu.trip?.routeId || '(none)';
  const st = tu.stopTimeUpdate || [];
  const d = tu.delay ?? st.find(s => s.arrival?.delay != null || s.departure?.delay != null)?.arrival?.delay ?? st[0]?.departure?.delay;
  const o = routes.get(rid) || { n: 0, late: 0, max: 0 }; o.n++;
  if (d != null) { delays.push(d); if (d >= 300) o.late++; o.max = Math.max(o.max, d); }
  routes.set(rid, o);
}
console.log('routes:', routes.size, 'with delay value:', delays.length);
for (const [k, v] of [...routes].sort((a, b) => b[1].n - a[1].n).slice(0, 60)) console.log(k, JSON.stringify(v));
const sample = feed.entity.find(e => e.tripUpdate)?.tripUpdate;
console.log('sample', JSON.stringify(sample).slice(0, 1200));
