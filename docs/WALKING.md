# 徒歩ルーティング（徒歩連絡の事前計算・Valhalla）

経路検索に「近い駅同士を歩いて乗り換える」候補を入れるための仕組み。
徒歩時間・距離は、ユーザーの検索のたびに API を叩くのではなく、
データ更新（GitHub Actions）のときにまとめて計算して `walking.json` として
data ブランチに保存する。

アカウント・カード・APIキーは不要。計算には OpenStreetMap コミュニティの
Valhalla 公開サーバー（`https://valhalla1.openstreetmap.de`、pedestrian costing）を使う。

## 仕組み

- `scripts/build-walking.mjs` が network.json の駅座標から、直線 1km 以内で
  路線を共有しない駅ペアを近い順に最大 600 ペア選び（既存の徒歩連絡3組
  北朝霞⇔朝霞台・新秋津⇔秋津・南越谷⇔新越谷は必ず含む）、
  Valhalla の `/route`（pedestrian）で徒歩時間・距離を計算する。
- 実行は `update-fares` ワークフローの中で週1回（月曜 UTC）＋手動実行時のみ。
  公開サーバーへの配慮として、リクエストは直列で約1.1秒間隔、
  User-Agent を明示する。1回最大 600 ペア（車椅子分を含め最大約1,200リクエスト）。
- 結果は data ブランチの `walking.json` に保存され、他のデータ更新
  （update-delay / update-news）でも消えないよう保持される。
- アプリは `walking.json` を読み、徒歩連絡を経路候補・所要時間・表示に反映する。
  「徒歩が少ない」モードは実際の徒歩距離で選ぶ。
  「車椅子対応」モードは pedestrian costing の `type: 'wheelchair'` で
  実計算した時間（取れない場合は徒歩速度を落とした推定）＋乗換え少なめで選ぶ。
  エレベーターや段差の有無を保証するものではない。
- 取得失敗時はエラーで止まらず、既存データの保持または
  推定値（徒歩約4分）での表示にフォールバックする。

## 注意点

- Valhalla 公開サーバーはコミュニティ運営で、可用性や応答速度の保証はない。
  節度ある利用（週1回・間隔あり・上限あり）を守ること。
  将来、利用量が増えたり安定性が必要になったら、Valhalla の自前ホストや
  openrouteservice（無料枠あり）への切替を検討する。
  切替は `scripts/build-walking.mjs` の取得部分と環境変数
  `VALHALLA_API_BASE` の変更で済む設計にしてある。
- ユーザー側の作業は無い。公開後、Actions から `update-fares` を手動実行すると
  ログに `walking: N pairs to compute` / `walking: pairs tried N, ok N` が出て、
  data ブランチに `walking.json` が公開される。

## 確認ポイント

- Actions ログで必須3ペア（北朝霞⇔朝霞台など）が `mandatory pair failed` に
  なっていないこと。
- サイトの経路検索で、徒歩連絡を使う候補に「🚶 徒歩 約○分・○m」が表示されること。
- 徒歩データの出典（© OpenStreetMap contributors）は walking.json に保持している。
