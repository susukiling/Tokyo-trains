// data-private/distances.csv, special.csv -> data-private/jr-km.json (公開リポジトリには入れない。docs/FARE_DATA.md 参照)
import fs from 'fs';
function parse(t) { t = t.replace(/^﻿/, ''); const rows = []; let r = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { r.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; r.push(f); f = ''; if (r.length > 1 || r[0]) rows.push(r); r = []; } else f += c; }
  if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map(x => Object.fromEntries(h.map((k, i) => [k, x[i]]))); }
const D = parse(fs.readFileSync('data-private/distances.csv', 'utf8')).filter(r => r.kind === 'conventional');
const lines = {};
for (const r of D) (lines[r.lineName] ||= { cls: r.classification, st: [] }).st.push([r.station, +r.eigyoDeciKm, r.giseiDeciKm === '' ? null : +r.giseiDeciKm]);
const S = parse(fs.readFileSync('data-private/special.csv', 'utf8')).filter(r => r.ticketType === '乗車券' && r.fare).map(r => [r.from, r.to, +r.fare, JSON.parse(r.lines)]);
fs.writeFileSync('data-private/jr-km.json', JSON.stringify({ lines, special: S }));
console.log(Object.keys(lines).length, 'lines', S.length, 'special');
