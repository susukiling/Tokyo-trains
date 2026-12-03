import GtfsRt from 'gtfs-realtime-bindings';
const tok = process.env.ODPT_CHALLENGE_TOKEN || process.env.ODPT_TOKEN;
const B = 'https://api-challenge.odpt.org/api/v4/';
const rt = await fetch(`${B}gtfs/realtime/jreast_odpt_train_trip_update?acl:consumerKey=${tok}`);
const feed = GtfsRt.transit_realtime.FeedMessage.decode(new Uint8Array(await rt.arrayBuffer()));
const ids = feed.entity.map(e => e.tripUpdate?.trip?.tripId).filter(Boolean);
console.log('sample ids', ids.slice(0, 12).join(' '), 'lens', [...new Set(ids.map(i => i.length))].join(','));
for (const id of ids.slice(0, 4)) {
  for (const cand of [id, id.slice(4), id.slice(2), id.replace(/^0+/, '')]) {
    const r = await fetch(`${B}odpt:TrainTimetable?odpt:operator=odpt.Operator:JR-East&odpt:trainNumber=${cand}&acl:consumerKey=${tok}`);
    const j = await r.json().catch(() => null);
    console.log(id, '->', cand, r.status, Array.isArray(j) ? j.length : '', Array.isArray(j) ? [...new Set(j.map(x => x['odpt:railway'].split('.').pop()))].join('/') : '');
  }
}
const e = feed.entity.find(x => x.tripUpdate)?.tripUpdate;
console.log('first stu', JSON.stringify(e.stopTimeUpdate[0]), 'tripId', e.trip.tripId, 'vehicle', JSON.stringify(e.vehicle || {}), 'ts', Number(e.timestamp || 0));
const r2 = await fetch(`${B}odpt:Railway?odpt:operator=odpt.Operator:JR-East&acl:consumerKey=${tok}`);
const rw = await r2.json(); console.log('railways', Array.isArray(rw) ? rw.length : rw, Array.isArray(rw) ? rw.map(x => x['owl:sameAs'].split(':')[1] + '=' + (x['dc:title'] || '')).join(' ') : '');
