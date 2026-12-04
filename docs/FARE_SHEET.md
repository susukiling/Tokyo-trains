# JR運賃表(スプレッドシート + GAS)

## 1. シートの形式
シート名 `fare`、1行目は見出し。1行が「駅A↔駅B」の1区間(往復同額なので片方向だけでよい)。

| A: from | B: to | C: ticket | D: ic |
|---|---|---|---|
| 東京 | 新宿 | 210 | 210 |
| 東京 | 横浜 | 520 | 514 |

- 駅名は本アプリの駅名に合わせる(「駅」を付けない。例: 東京、新宿、ケ谷は「ヶ」でも可)。
- 運賃は大人・円。ticket=きっぷ、ic=IC。分からなければ ic は空欄で可(ticketを使う)。
- 出典(JR東日本の運賃表など)と確認日を別シート `source` に残す。

## 2. GAS(拡張機能 → Apps Script)
```js
function doGet() {
  const rows = SpreadsheetApp.getActive().getSheetByName('fare').getDataRange().getValues().slice(1)
    .filter(r => r[0] && r[1] && r[2])
    .map(r => ({ f: String(r[0]), t: String(r[1]), y: Number(r[2]), ic: r[3] === '' ? null : Number(r[3]) }));
  return ContentService.createTextOutput(JSON.stringify(rows)).setMimeType(ContentService.MimeType.JSON);
}
```
デプロイ → 新しいデプロイ → 種類「ウェブアプリ」→ 実行ユーザー「自分」、アクセス「全員」→ 発行されたURLを `js/config.js` の `FARE_URL` に貼る。

## 3. Copilotに頼むとき
上の表形式(from,to,ticket,ic)のCSVで出力させ、シートに貼る。出典と確認日も必ず残し、数字は公式の運賃表と照合すること(誤った運賃を出さないため)。
