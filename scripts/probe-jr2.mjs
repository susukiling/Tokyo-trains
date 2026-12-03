const tok = process.env.ODPT_CHALLENGE_TOKEN || process.env.ODPT_TOKEN;
const B = 'https://api-challenge.odpt.org/api/v4/';
const r = await fetch(`${B}odpt:Train?odpt:operator=odpt.Operator:JR-East&acl:consumerKey=${tok}`);
console.log('odpt:Train HTTP', r.status);
const j = await r.json().catch(() => null);
if (!Array.isArray(j)) { console.log(JSON.stringify(j).slice(0, 400)); process.exit(0); }
console.log('items', j.length, 'keys', Object.keys(j[0] || {}).join(','));
console.log('sample', JSON.stringify(j[0]).slice(0, 700));
const by = new Map();
for (const x of j) { const k = (x['odpt:railway'] || '?').split(':')[1]; const o = by.get(k) || { n: 0, d: 0, mx: 0 }; o.n++; const d = x['odpt:delay'] || 0; if (d >= 300) o.d++; o.mx = Math.max(o.mx, d); by.set(k, o); }
console.log([...by].map(([k, v]) => `${k} n=${v.n} late5=${v.d} max=${v.mx}`).join('\n'));
