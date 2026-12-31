// 路線記号(ナンバリング記号)。形・色・文字だけの単純な図形としてSVGで描く。会社ロゴは使わない。
// shape: sq=角丸の枠 / ring=円の枠 / disc=色円+白円 / fill=色の角丸塗り / shield=盾 / oval=丸みの強い枠
const S = (code, shape, color, tc, c2) => ({ code, shape, color, tc, c2 });
export const SYMBOLS = {
  'jr-tokaido': S('JT', 'sq', '#f08a30'), 'jr-yokosuka': S('JO', 'sq', '#1069b4'), 'jr-sobu-rapid': S('JO', 'sq', '#1069b4'),
  'jr-keihin-tohoku': S('JK', 'sq', '#1eb0d3'), 'jr-yokohama': S('JH', 'sq', '#b2cd3c'), 'jr-nambu': S('JN', 'sq', '#f2d01f'),
  'jr-tsurumi': S('JI', 'sq', '#f2d01f'), 'jr-yamanote': S('JY', 'sq', '#b2cd3c'), 'jr-chuo-rapid': S('JC', 'sq', '#de6b35'),
  'jr-ome': S('JC', 'sq', '#de6b35'), 'jr-itsukaichi': S('JC', 'sq', '#de6b35'), 'jr-chuo-sobu': S('JB', 'sq', '#f2d01f'),
  'jr-ueno-tokyo': S('JU', 'sq', '#f1904a'), 'jr-takasaki': S('JU', 'sq', '#f1904a'), 'jr-utsunomiya': S('JU', 'sq', '#f1904a'),
  'jr-saikyo': S('JA', 'sq', '#00ac9a'), 'jr-joban-rapid': S('JJ', 'sq', '#00b261'), 'jr-joban-local': S('JL', 'sq', '#8a8a8a'),
  'jr-keiyo': S('JE', 'sq', '#d91f2e'), 'jr-keiyo-nishifuna': S('JE', 'sq', '#d91f2e'), 'jr-musashino': S('JM', 'sq', '#ea5b2a'), 'jr-shonan-shinjuku': S('JS', 'sq', '#de2227'),
  'tm-ginza': S('G', 'disc', '#ff9500'), 'tm-marunouchi': S('M', 'disc', '#f62e36'), 'tm-marunouchi-branch': S('M', 'disc', '#f62e36'), 'tm-hibiya': S('H', 'disc', '#b5b5ac'),
  'tm-tozai': S('T', 'disc', '#009bbf'), 'tm-chiyoda': S('C', 'disc', '#00bb85'), 'tm-yurakucho': S('Y', 'disc', '#c1a470'),
  'tm-hanzomon': S('Z', 'disc', '#8f76d6'), 'tm-namboku': S('N', 'disc', '#00ada9'), 'tm-fukutoshin': S('F', 'disc', '#9c5e31'),
  'toei-asakusa': S('A', 'disc', '#e8412f'), 'toei-mita': S('I', 'disc', '#0068b7'), 'toei-shinjuku': S('S', 'disc', '#b2c12b'), 'toei-oedo': S('E', 'disc', '#cc0a5c'), 'toei-oedo-branch': S('E', 'disc', '#cc0a5c'),
  'yokosub-blue': S('B', 'solid', '#0072bc', '#fff'), 'yokosub-green': S('G', 'solid', '#00b050', '#fff'),
  'tobu-isesaki': S('TS', 'sq', '#0072bc'), 'tobu-isesaki-oshiage': S('TS', 'sq', '#0072bc'), 'tobu-nikko': S('TN', 'sq', '#f5a200'), 'tobu-noda': S('TD', 'sq', '#41b5e6'), 'tobu-tojo': S('TJ', 'sq', '#00408f'),
  'seibu-ikebukuro': S('SI', 'shield', '#ee6a1e'), 'seibu-shinjuku': S('SS', 'shield', '#00a6bf'), 'seibu-kokubunji': S('SK', 'shield', '#3aa84a'),
  'seibu-tamako': S('ST', 'shield', '#f5a21e'), 'seibu-seibuen': S('SK', 'shield', '#1ead4c'), 'seibu-yamaguchi': S('SY', 'shield', '#e5222b'),
  'tokyu-toyoko': S('TY', 'fill', '#da0442'), 'tokyu-denentoshi': S('DT', 'fill', '#00a98f'), 'tokyu-oimachi': S('OM', 'fill', '#f28f45'),
  'tokyu-meguro': S('MG', 'fill', '#009cd2'), 'tokyu-ikegami': S('IK', 'fill', '#ee86a7'), 'tokyu-tamagawa': S('TM', 'fill', '#ae0378'),
  'tokyu-setagaya': S('SG', 'fill', '#fcc800', '#555'), 'tokyu-kodomonokuni': S('KD', 'fill', '#0067c0'), 'tokyu-shinyokohama': S('SH', 'fill', '#890d84'),
  'minatomirai': S('MM', 'fill', '#2f62a3'),
  'odakyu-odawara': S('OH', 'oval', '#0081cc', '#0081cc'), 'odakyu-enoshima': S('OE', 'oval', '#0081cc', '#0081cc'), 'odakyu-tama': S('OT', 'oval', '#0081cc', '#0081cc'),
  'keikyu-main': S('KK', 'ring', '#33c3e6', '#5a6490'), 'keikyu-airport': S('KK', 'ring', '#33c3e6', '#5a6490'),
  'keikyu-daishi': S('KK', 'ring', '#33c3e6', '#5a6490'), 'keikyu-zushi': S('KK', 'ring', '#33c3e6', '#5a6490'), 'keikyu-kurihama': S('KK', 'ring', '#33c3e6', '#5a6490'),
  'keio-main': S('KO', 'ring', '#d6007a', '#d6007a'), 'keio-new': S('KO', 'ring', '#d6007a', '#d6007a'), 'keio-sagamihara': S('KO', 'ring', '#d6007a', '#d6007a'),
  'keio-takao': S('KO', 'ring', '#d6007a', '#d6007a'), 'keio-inokashira': S('IN', 'ring', '#0b2f6e', '#0b2f6e'),
  'keisei-main': S('KS', 'ring', '#0057a8', '#0057a8'), 'keisei-oshiage': S('KS', 'ring', '#0057a8', '#0057a8'), 'keisei-chiba': S('KS', 'ring', '#0057a8', '#0057a8'),
  'hokuso': S('HS', 'ring', '#00b9ef', '#00b9ef'), 'srr': S('SR', 'ring', '#2351a5', '#2351a5'), 'toyo': S('TR', 'ring', '#00a650'),
  'tx': S('TX', 'fill', '#014081'), 'rinkai': S('R', 'rdisc', '#8fc8d8', '#fff', '#2e2a7a'), 'yurikamome': S('U', 'ring', '#1565c0', '#1565c0'),
  'sotetsu-main': S('SO', 'fill', '#0070c0'), 'sotetsu-izumino': S('SO', 'fill', '#0070c0'),
  'daiyuzan': S('ID', 'fill', '#0071bc'), 'enoden': S('EN', 'dring', '#f2d06b', '#111', '#00693c'),
  'shuttle': S('NS', 'fill', '#00a99d'), 'nippori-toneri': S('NT', 'sq2', '#e63181', '#111', '#58b368'),
  'tobu-kameido': S('TS', 'sq', '#0072bc'), 'tobu-daishi': S('TS', 'sq', '#0072bc'), 'tobu-sano': S('TI', 'sq', '#e60012'), 'tobu-kiryu': S('TI', 'sq', '#e60012'),
  'tobu-koizumi': S('TI', 'sq', '#e60012'), 'tobu-utsunomiya': S('TN', 'sq', '#f5a200'), 'tobu-kinugawa': S('TN', 'sq', '#f5a200'), 'tobu-ogose': S('TJ', 'sq', '#00408f'),
  'seibu-haijima': S('SS', 'shield', '#00a6bf'), 'seibu-sayama': S('SI', 'shield', '#ee6a1e'), 'seibu-chichibu': S('SI', 'shield', '#ee6a1e'),
  'seibu-toshima': S('SI', 'shield', '#ee6a1e'), 'seibu-yurakucho': S('SI', 'shield', '#ee6a1e'),
  'sotetsu-atsugi': S('SO', 'fill', '#0070c0'), 'sotetsu-shinyokohama': S('SO', 'fill', '#0070c0'),
  'keisei-kanamachi': S('KS', 'ring', '#0057a8', '#0057a8'), 'keisei-chihara': S('KS', 'ring', '#0057a8', '#0057a8'), 'keisei-higashinarita': S('KS', 'ring', '#0057a8', '#0057a8'),
  'keisei-narita-airport': S('KS', 'ring', '#0057a8', '#0057a8'), 'keisei-matsudo': S('KS', 'ring', '#0057a8', '#0057a8'),
  'toei-arakawa': S('SA', 'sakura', '#e56b9a'), 'seibu-tamagawa': S('SW', 'shield', '#f56a30'),
  'keio-keibajo': S('KO', 'ring', '#d6007a', '#d6007a'), 'keio-dobutsuen': S('KO', 'ring', '#d6007a', '#d6007a'),
  'chichibu': S('CR', 'sq', '#0f6cb6'), 'tama-mono': S('TT', 'sq', '#00418e', '#00418e'),
  'chiba-mono-1': S('CM', 'fill', '#185aa5'), 'chiba-mono-2': S('CM', 'fill', '#185aa5'),
  'hakone-tozan': S('OH', 'oring', '#f26522', '#7a3b00'), 'hakone-cable': S('OH', 'oring', '#f26522', '#7a3b00'),
  'shonan-mono': S('SMR', 'fill', '#00a95c'), 'choshi': S('CD', 'sq', '#a52a2a'),
  'jr-sobu-main': S('JO', 'sq', '#1069b4'), 'jr-narita': S('JO', 'sq', '#1069b4'),
  'jr-narita-abiko': S('JO', 'sq', '#1069b4'), 'jr-narita-airport': S('JO', 'sq', '#1069b4'),
  'shibayama': S('SR', 'ring', '#007f5a', '#007f5a'), 'watarase': S('WK', 'ring', '#5d1b28', '#5d1b28'), 'ryutetsu': S('RN', 'disc', '#d32f2f'),
  'tokyo-mono': S('MO', 'sq', '#003686', '#003686'),
};
export function symbolSvg(id) {
  const m = SYMBOLS[id]; if (!m) return '';
  const { code, shape, color, tc, c2 } = m, one = code.length === 1, fs = one ? 28 : (code.length > 2 ? 16 : 21), tl = one ? '' : ' textLength="28" lengthAdjust="spacingAndGlyphs"';
  let body, txt = tc || (shape === 'fill' ? '#fff' : '#111');
  if (shape === 'sq') body = `<rect x="3.5" y="3.5" width="41" height="41" rx="8" fill="#fff" stroke="${color}" stroke-width="7"/>`;
  else if (shape === 'sq2') body = `<rect x="2.5" y="2.5" width="43" height="43" rx="9" fill="#fff" stroke="${color}" stroke-width="5"/><rect x="9" y="9" width="30" height="30" rx="4" fill="none" stroke="${c2}" stroke-width="3.5"/>`;
  else if (shape === 'sakura') body = `<circle cx="24" cy="24" r="24" fill="${color}"/><g fill="#fff">${[0,72,144,216,288].map(a=>`<ellipse cx="24" cy="13" rx="8" ry="11.5" transform="rotate(${a} 24 24)"/>`).join('')}</g>`;
  else if (shape === 'solid') body = `<circle cx="24" cy="24" r="24" fill="${color}"/>`;
  else if (shape === 'dring') body = `<circle cx="24" cy="24" r="21" fill="#fff" stroke="${color}" stroke-width="6"/><circle cx="24" cy="24" r="16.5" fill="none" stroke="${c2}" stroke-width="3.5"/>`;
  else if (shape === 'oring') body = `<circle cx="24" cy="24" r="19" fill="#fff" stroke="${color}" stroke-width="10"/>`;
  else if (shape === 'rdisc') body = `<circle cx="24" cy="24" r="21" fill="none" stroke="${color}" stroke-width="6"/><circle cx="24" cy="24" r="16" fill="${c2}"/>`;
  else if (shape === 'ring') body = `<circle cx="24" cy="24" r="20" fill="#fff" stroke="${color}" stroke-width="5.5"/>`;
  else if (shape === 'disc') body = `<circle cx="24" cy="24" r="24" fill="${color}"/><circle cx="24" cy="24" r="14" fill="#fff"/>`;
  else if (shape === 'fill') body = `<rect x="0" y="0" width="48" height="48" rx="9" fill="${color}"/>`;
  else if (shape === 'shield') body = `<path d="M5 4 H43 V24 A19 19 0 0 1 24 44 A19 19 0 0 1 5 24 Z" fill="#fff" stroke="${color}" stroke-width="5.5" stroke-linejoin="round"/>`;
  else body = `<rect x="3" y="5" width="42" height="38" rx="17" fill="#fff" stroke="${color}" stroke-width="6.5"/>`;
  return `<svg viewBox="0 0 48 48" aria-label="${code}"><g>${body}</g><text x="24" y="${one ? 33.5 : 31}" text-anchor="middle" font-family="Inter,Helvetica,Arial,sans-serif" font-weight="800" font-size="${fs}" fill="${txt}"${tl}>${code}</text></svg>`;
}
