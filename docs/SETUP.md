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

## 3b. Firebase AI Logic(AI翻訳)
駅表示の「好きな言語の追加」と「辞書にない案内文のAI翻訳」に使います。**3の設定(firebase-config.js)が済んでいることが前提**です。
1. Firebaseコンソール > **AI Logic**(Build > AI Logic) > 始める > **Gemini Developer API** を選んで有効化(無料枠あり。Blazeへの切替は不要)
2. 同じ画面で **App Check** を有効にするのがおすすめです(reCAPTCHA Enterprise など)。APIキーの不正利用を防げます
3. 使うモデルは `js/firebase-config.js` の `aiModel`(既定 `gemini-3.8-flash`(Firebaseの公式ドキュメントに載っているモデル。軽くしたいときは `gemini-3.5-flash-lite`))。使えなくなったら新しい名前に変更
4. 設定画面に「好きな言語を追加(AI)」が出れば完了
送信するのは、鉄道会社が公表した案内文(と固定文言)だけで、個人情報は送りません。翻訳結果は端末に保存し、同じ文は再送しません。誤訳があり得るため、画面では「機械翻訳」と表示します。
※ AI SDK(`firebase-ai.js` 11.10.0)の読み込みは実機で未確認です。動かない場合はブラウザのコンソールのエラーを教えてください。

## 3c. 駅表示のリモコン・広告画像
1. Authentication > Sign-in method > **匿名** を有効化(リモコンは匿名ログインで動きます)
2. Firestore > ルール に、`firestore.rules` の**新しい中身**を貼って「公開」(`boards/{コード}` を追加しています)
3. 駅表示の画面右上のリモコンのボタンで、6けたのコードとQRが出ます。別の端末で `remote.html` を開いて入力/読み取り
4. 広告画像はリモコン画面か、駅表示のリモコンの窓から追加(自動で縮小してFirestoreに保存。1枚あたり約0.6MB未満)

## 4. 注意
- モンゴル語・アゼルバイジャン語・韓国語・中国語・古文体の文言は機械的な訳です。公開前にネイティブの確認を推奨します(`js/i18n.js`)。
- 路線図は簡略模式図で、測量精度ではありません。

## 5. 今後(第2弾以降)
私鉄の路線図、駅単位の表示、遅延原因の多言語化。

## 3d. プッシュ通知(地震・警報・登録路線の遅延)

アプリを閉じていても届きます。通知の送信は GitHub Actions(`scripts/notify.mjs`、遅延データの更新と同じ1分ごと)が行います。次の4つの準備が必要です。

1. **Firestoreルールを公開**: `firestore.rules` の内容をコンソールの Firestore > ルール に貼り付けて公開(`push` の項目が追加されています)。
2. **ウェブプッシュの鍵**: Firebaseコンソール > プロジェクトの設定 > 「Cloud Messaging」タブ > 下の「ウェブ構成」> ウェブプッシュ証明書 > 「鍵ペアを生成」。出てきた公開鍵を `js/firebase-config.js` の `vapidKey` に貼る。
3. **サービスアカウント**: プロジェクトの設定 > サービスアカウント > 「新しい秘密鍵を生成」でJSONをダウンロードし、中身を GitHub の Settings > Secrets に `FIREBASE_SERVICE_ACCOUNT` として登録。コンソールの Cloud Messaging API(v1)が有効になっていること。
4. **iPhone・iPad**: Safariの共有ボタン > 「ホーム画面に追加」して、そのアイコンから開く(iOS 16.4以上)。ふつうのタブでは通知は使えません。

使い方: 設定 > プッシュ通知 > 通知をオンにする。登録した路線だけ、遅延・運転見合わせが通知されます。「この端末で表示テスト」はサーバーを通さず端末だけ、「サーバーから送るテスト」は GitHub Actions 経由の確認です。
初回の実行は、いまの状況を記録するだけで通知しません(過去分の一斉送信を避けるため)。
