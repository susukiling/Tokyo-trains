const k = process.env.ODPT_TOKEN;
for (const u of ['https://api-public.odpt.org/api/v4/odpt:TrainInformation.json', `https://api.odpt.org/api/v4/odpt:TrainInformation?acl:consumerKey=${k}`, `https://api.odpt.org/api/v4/odpt:TrainInformation?odpt:operator=odpt.Operator:Toei&acl:consumerKey=${k}`, `https://api.odpt.org/api/v4/odpt:TrainInformation?odpt:operator=odpt.Operator:MIR&acl:consumerKey=${k}`]) {
  try { const r = await fetch(u); const t = await r.text(); let j; try { j = JSON.parse(t); } catch {}
    console.log(u.replace(k || 'x', 'KEY'), r.status, Array.isArray(j) ? j.length + ' items' : t.slice(0, 120));
    if (Array.isArray(j)) console.log('  railways:', j.map(i => (i['odpt:railway'] || i['odpt:operator']) + '=' + (i['odpt:trainInformationText']?.ja || '').slice(0, 20)).join(' | '));
  } catch (e) { console.log(u.slice(0, 60), 'ERR', e.cause?.code || e.message); }
}
