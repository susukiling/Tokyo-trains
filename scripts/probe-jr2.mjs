const std = process.env.ODPT_TOKEN, ch = process.env.ODPT_CHALLENGE_TOKEN;
for (const [name, base, tok] of [['std', 'https://api.odpt.org/api/v4/', std], ['challenge', 'https://api-challenge.odpt.org/api/v4/', ch]]) {
  for (const op of ['TWR', 'MIR', 'TamaMonorail', 'Sotetsu', 'Yurikamome', 'Odakyu', 'Keisei', 'Keikyu', 'Tobu', 'Seibu', 'Keio']) {
    const r = await fetch(`${base}odpt:TrainInformation?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${tok}`);
    const j = await r.json().catch(() => null);
    console.log(name, op, r.status, Array.isArray(j) ? j.length + ' ' + j.map(x => String(x['odpt:trainInformationText']?.ja || '').slice(0, 25)).join('|').slice(0, 160) : '');
  }
}
