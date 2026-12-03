import GtfsRt from 'gtfs-realtime-bindings';
const tok = process.env.ODPT_CHALLENGE_TOKEN || process.env.ODPT_TOKEN;
const B = 'https://api-challenge.odpt.org/api/v4/';
const rt = await fetch(`${B}gtfs/realtime/jreast_odpt_train_trip_update?acl:consumerKey=${tok}`);
const feed = GtfsRt.transit_realtime.FeedMessage.decode(new Uint8Array(await rt.arrayBuffer()));
const ids = new Set(feed.entity.map(e => e.tripUpdate?.trip?.tripId));
console.log('rt trips', ids.size, [...ids].slice(0, 5).join(','));
const r = await fetch(`${B}odpt:TrainTimetable?odpt:operator=odpt.Operator:JR-East&acl:consumerKey=${tok}`);
console.log('TrainTimetable HTTP', r.status, 'bytes?', r.headers.get('content-length'));
const t = await r.json();
console.log('items', Array.isArray(t) ? t.length : typeof t);
if (Array.isArray(t) && t.length) {
  console.log('keys', Object.keys(t[0]).join(','));
  console.log('sample', JSON.stringify(t[0]).slice(0, 900));
  const rails = new Map(); let hit = 0;
  for (const x of t) {
    rails.set(x['odpt:railway'], (rails.get(x['odpt:railway']) || 0) + 1);
    const tn = x['odpt:trainNumber'] || ''; if (ids.has(tn)) hit++;
  }
  console.log('railways', rails.size, 'trainNumber matches RT tripId:', hit);
  console.log([...rails].map(([k, v]) => `${k}:${v}`).join(' ').slice(0, 1500));
}
