# セットアップ手順

## 1. GitHub Pages
Settings > Pages > Source: `Deploy from a branch` / `main` / `/ (root)`。

## 2. 遅延データの自動取得
`.github/workflows/update-delay.yml` が約5分ごとに `scripts/fetch-delay.mjs` を実行し、`data/delay.json` を更新します。
- Settings > Actions > General > Workflow permissions を **Read and write** にする
- 初回は Actions タブから `update-delay` を手動実行
- 取得元: 有志の遅延情報JSON(tetsudo.rti-giken.jp)。**非公式のため利用規約を公開前に確認**してください。
- 東京メトロ・都営は任意で ODPT(公共交通オープンデータセンター)を併用できます。登録してキーを取得し、Settings > Secrets > Actions に `ODPT_TOKEN` として登録。
- 現状の `data/delay.json` は**デモデータ**です(画面に「デモデータを表示中」と出ます)。Actionsが一度成功すると置き換わります。
- 取得元に対応していない小規模路線は「情報なし」と表示されます(`js/lines.js` の `cov:false`)。
- 路線名の突き合わせに失敗した項目は `data/delay.json` の `unmatched` に出ます。`js/lines.js` の `alt` に別名を足してください。
- 結果は専用の `data` ブランチに毎回1コミットだけ(履歴なし)で上書きされ、`main` のコミットは増えません。アプリは `raw.githubusercontent.com/.../data/delay.json` を読みます(失敗時は同梱のデモ)。

## 3. Firebase(Googleログイン・お気に入り・設定の同期)
ログインしなくてもアプリは使えます(お気に入りと設定は、その端末のブラウザ内にだけ保存)。ログインを付けると、複数の端末で同じお気に入りと設定が使えます。
1. https://console.firebase.google.com で「プロジェクトを追加」(Google アナリティクスは不要)
2. 左メニュー **Authentication** > 始める > Sign-in method > **Google** を有効化(サポートメールを選ぶ)
3. Authentication > 設定 > **承認済みドメイン** に `susukiling.github.io` を追加(localhost は最初からある)
4. 左メニュー **Firestore Database** > データベースを作成(本番環境モード、場所は `asia-northeast1`(東京))
5. Firestore > **ルール** タブに `firestore.rules` の中身を貼って「公開」(自分のデータだけ読み書きできる設定)
6. プロジェクトの設定(歯車) > 全般 > マイアプリ > **</>(ウェブ)** でアプリを登録 > 表示される `apiKey / authDomain / projectId / appId` を `js/firebase-config.js` に貼る
7. コミットして push。設定画面にログインのボタンが出れば完了
保存されるもの: `users/{uid}` に `favorites`(お気に入り路線)と `prefs`(駅表示の言語の並び順、JR未発表の遅延を出すか)。
※ Web用の設定値は公開されても問題ありません(守っているのは、承認済みドメインとFirestoreルールです)。

## 4. 注意
- モンゴル語・アゼルバイジャン語・韓国語・中国語・古文体の文言は機械的な訳です。公開前にネイティブの確認を推奨します(`js/i18n.js`)。
- 路線図は簡略模式図で、測量精度ではありません。

## 5. 今後(第2弾以降)
私鉄の路線図、駅単位の表示、遅延原因の多言語化。
