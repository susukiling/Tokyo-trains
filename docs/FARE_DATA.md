# JR運賃(営業キロデータ)

計算は `js/jrfare.js`(JR東日本 2026-03-14 改定後の幹線A表、1〜100km)。営業キロは **公開リポジトリに入れない**。

1. `data-private/distances.csv` と `data-private/special.csv` を置く(git管理外)
2. `node scripts/build-fare-data.mjs` → `data-private/jr-km.json`
3. jr-km.json を自分の管理する場所に置き、URLを `js/config.js` の `FARE_URL` に設定(CORS許可が必要)

未対応: 101km以上、地方交通線のみで10km以下(B表未収録)、会社をまたぐ経路。
データの出典・再利用条件(きっぷナビ)は未確認。許可を得るまで公開しないこと。

## 許可
きっぷナビ運営から、営業キロ・駅名データを運賃計算用に使用してよいとの返信を得た(2026-12-05。出典掲載は任意だが記載している)。`data/jr-km.json` はそのデータから生成。
