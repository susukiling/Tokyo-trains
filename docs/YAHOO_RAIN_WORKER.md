# 雨の強さ表示（Yahoo!気象情報API × Cloudflare Workers）設定手順

Yahoo!気象情報APIのClient IDは「第三者に開示したり、第三者が参照できる場所に
記載しないこと」とされているため、公開サイトのJSには貼れない。
そこでCloudflare Workersを中継にし、IDはWorkerのSecretにだけ置く。
取得結果は保存・キャッシュせず、その場で表示するだけ（規約対応）。

キー値（Client ID）はチャットに出さないこと。入力はすべて本人が行う。

## 1. Yahoo!アプリケーション登録（本人）

1. https://e.developer.yahoo.co.jp/register を開き、Yahoo! JAPAN IDでログイン
2. アプリケーション名: `Tokyo-trains`
   説明: `関東の鉄道運行情報サイトで、天気ページに雨の強さを表示します`
   URL: `https://susukiling.github.io/Tokyo-trains/`
3. 発行されたClient ID（アプリケーションID）を控える（誰にも見せない）

## 2. Cloudflareアカウント作成（本人）

1. https://dash.cloudflare.com/sign-up でアカウント作成（無料プラン、カード不要）
2. メール認証を済ませる

## 3. Worker作成とコード貼り付け

方法A（ダッシュボード、推奨）:

1. Cloudflareダッシュボード → Workers & Pages → Create → Worker
2. 名前を `tokyo-trains-rain` にして Deploy（初期コードのまま一度デプロイ）
3. Edit code を開き、`worker/yahoo-rain.js` の中身を全部貼り付けて Deploy

方法B（wrangler CLI）:

```sh
cd worker
npx wrangler login
npx wrangler deploy
```

## 4. Secret設定（本人）

ダッシュボードの場合:
Worker → Settings → Variables and Secrets → Add → Type: Secret
名前 `YAHOO_CLIENT_ID`、値に手順1のClient IDを貼って Save / Deploy

CLIの場合:

```sh
npx wrangler secret put YAHOO_CLIENT_ID
```

## 5. サイト側にWorker URLを設定

1. WorkerのURL（例 `https://tokyo-trains-rain.<アカウント名>.workers.dev`）を控える
   ※URLは秘密ではないので、チャットで共有してよい
2. GitHubで `js/extras.js` の `RAIN_WORKER_URL_PLACEHOLDER` をそのURLに差し替えてコミット
   （この差し替えは、URLを教えてもらえればボクが公開作業として代行できる）

## 6. 動作確認（本人）

サイトの天気ページで「この先1時間の雨の強さ」が表示されるか確認する。
Yahoo規約で取得情報の生成AI入力が禁止されているため、実データの確認は本人が行う。
表示されない場合は、ブラウザの開発者ツールでWorkerへのリクエストのステータスを見る
（403=Origin不一致、500=Secret未設定、502=Yahoo側エラー）。

## 仕組みと制限

- ブラウザは都市コード（例 `?city=130000`）だけをWorkerに送り、座標はWorker側の
  関東7都市許可リストで引く。任意座標のプロキシにはならない
- Originが `https://susukiling.github.io` 以外のリクエストは403
  （Originは偽装可能なため完全ではないが、枠の流用を抑える）
- 簡易レート制限: 同一IPから60回/分まで
- Yahoo側上限: 1日50,000リクエスト。Cloudflare Workers無料枠: 1日100,000リクエスト
- 応答は `Cache-Control: no-store`。保存・キャッシュはしない

## ボクが途中まで準備できる範囲

- Workerコード・wrangler.toml・サイト側コード・この手順書（済み）
- 登録ページやダッシュボードを開いて、入力欄の下書きを用意するところまで
- Worker URLを教えてもらった後のサイト側差し替えと公開

本人がやる範囲: Yahoo/Cloudflareへのログイン、規約同意、Client IDの入力、
Secret設定、最終デプロイ、実データの表示確認。
