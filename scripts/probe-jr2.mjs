const tok = process.env.ODPT_CHALLENGE_TOKEN || process.env.ODPT_TOKEN;
const B = 'https://api-challenge.odpt.org/api/v4/';
const get = async (p) => { const r = await fetch(`${B}${p}${p.includes('?') ? '&' : '?'}acl:consumerKey=${tok}`); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { s: r.status, j, t }; };
const info = await get('odpt:TrainInformation');
console.log('TrainInformation', info.s, Array.isArray(info.j) ? info.j.length : info.t.slice(0, 200));
if (Array.isArray(info.j)) {
  const by = {}; for (const x of info.j) (by[x['odpt:operator']] ||= []).push(x);
  for (const [op, arr] of Object.entries(by)) console.log(op, arr.length, arr.map(x => (x['odpt:railway'] || '').split('.').pop() + ':' + String(x['odpt:trainInformationText']?.ja || '').slice(0, 28)).join(' | ').slice(0, 420));
  console.log('keys', Object.keys(info.j.find(x => !x['odpt:operator'].includes('TokyoMetro')) || info.j[0]).join(','));
}
for (const op of ['Keio', 'Tobu', 'Keikyu', 'Seibu', 'Tokyu', 'TWR', 'MIR', 'TamaMonorail', 'Odakyu', 'Sotetsu', 'Yurikamome', 'Keisei']) {
  const r = await get(`odpt:Train?odpt:operator=odpt.Operator:${op}`);
  console.log('Train', op, r.s, Array.isArray(r.j) ? r.j.length + ' ' + [...new Set(r.j.map(x => (x['odpt:railway'] || '').split('.').pop()))].join('/') : r.t.slice(0, 60));
}
const bus = await get('odpt:Bus?odpt:operator=odpt.Operator:SeibuBus');
console.log('Bus SeibuBus', bus.s, Array.isArray(bus.j) ? bus.j.length : bus.t.slice(0, 60));
