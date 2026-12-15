# Tokyo Buses（試作）— Tokyo-trains のバス版

Tokyo-trains と同じリポジトリで、別のリンクで公開するバス版。
公開URLは https://susukiling.github.io/Tokyo-trains/bus/ になる。

関東圏（東京・神奈川・千葉・埼玉・茨城・栃木・群馬）のバスの
**リアルタイム遅延・位置情報**と検索を、ODPT（公共交通オープンデータセンター）に
ある範囲で表示する静的サイトの試作。電車版の遅延ボードのバス版が主役で、
バス停・系統検索はその下にある。

できること（試作 v0）:

- **バス位置の地図**: 走行中の全車両を遅れ具合で色分けして地図表示
  （緑=定刻・不明、黄=5分以上、赤=10分以上）。タップで事業者・系統・遅れ・
  位置更新時刻。事業者フィルタあり。60秒自動再読込
- **バス遅延ボード**: 事業者ごとの最大遅れ・5分/10分以上遅れ便数・平均遅れ・
  遅れている系統一覧を、最大遅れが大きい順に表示（60秒自動再読込）
- **ダーク/ライト両テーマ**: 電車版と同じデザイン・方式
  （自動/ライト/ダーク切替、localStorage `theme`、地図タイルも連動）

- 都県・事業者で絞り込み
- バス停検索（前方一致＋部分一致、かな検索対応）
- バス停詳細: 停車系統、次のバス（時刻表データがある場合）
- 系統一覧と停留所順の縦表示（途中停留所は折りたたみ）
- 出発バス停 → 到着バス停の直通バス検索（乗り換え検索は未実装）
- 電車版トップ（`../`）へ戻るリンク

電車側のトップ（リポジトリ直下の `index.html`）からバス版へのリンクは、
まだ入れていない（入れるかどうかは未確認）。

## 構成

```
bus/index.html 画面（/bus/）
bus/css/style.css
bus/js/delay.js 遅延ボード＋地図＋テーマ切替（Leaflet CDN）
bus/js/app.js 検索フロントエンド（依存なし）
bus/data/sample.json 検索UI確認用サンプル（実データではない。画面に明示される）
bus/data/sample-delay.json 遅延ボード確認用サンプル（同上）
bus/data/index.json 実データの目次（データ生成で作られる。無ければサンプル表示）
bus/data/operators/<ID>.json 事業者ごとの停留所・系統
bus/data/operators/<ID>.departures.json 事業者ごとの出発時刻（遅延読み込み）
scripts/bus-operators.mjs 関東圏の事業者候補リスト（ID・都県・検証済みフラグ）
scripts/build-bus-data.mjs ODPTからデータを取得して bus/data/ を生成（Node、依存なし）
scripts/bus-realtime-feeds.mjs GTFS-RTフィード候補リスト（検証済みフラグ付き）
scripts/fetch-bus-delay.mjs GTFS-RT（遅延・位置）を取得して bus-delay.json を生成
.github/workflows/update-bus-data.yml 静的データ更新ワークフロー（週1回＋手動）
.github/workflows/update-bus-delay.yml 遅延データ更新ワークフロー（1分ごとループ＋手動）
```

`bus/data/index.json` の中の `file` / `departuresFile` は、
`bus/index.html` から見た相対パス（`data/operators/...`）で書かれる。

## ローカルで見る

リポジトリ直下でサーバを立てて、`/bus/` を開く。

```sh
python3 -m http.server 8080
# ブラウザで http://localhost:8080/bus/ を開く
```

実データ（`bus/data/index.json`）が無い間は、画面上部に「サンプル表示中」と出て
`bus/data/sample.json` の架空データで動く。サンプルで試す検索例:
バス停「サンプル駅前」、直通「サンプル駅前 → サンプル市役所」。

## 実データの取得

ODPTトークンが必要。**ODPTアカウントはりんた本人のものを使う**
（ハヤト用アカウントは作らない）。同じリポジトリなので、既存の GitHub Secrets
（`ODPT_TOKEN` / `ODPT_CHALLENGE_TOKEN`）をそのまま使える。
新しいSecrets登録は不要。

公開後、GitHubの Actions タブから `update-bus-data` を手動実行すると、
ODPTから取得して `bus/data/` を main に自動コミットする。
最初は時刻表なし（手動実行時の `timetable` を false）で軽く試すこともできる。
以降は週1回（月曜04:00 JST）自動更新される。

ローカルで生成する場合:

```sh
ODPT_TOKEN=xxxx ODPT_CHALLENGE_TOKEN=yyyy node scripts/build-bus-data.mjs
```

- 標準API（`https://api.odpt.org/api/v4/`）とチャレンジAPI
（`https://api-challenge.odpt.org/api/v4/`）の両方を試し、取れた事業者だけを
`bus/data/index.json` に載せる。取れなかった候補は `bus/data/index.json` の
`diagnostics` に理由（HTTPステータス等）と件数が残る。
- トークンが無い／全事業者で失敗した場合は、既存データを壊さずエラー終了する。
- 時刻表取得は重い。`BUS_TIMETABLE=0` で時刻表なし（系統・停留所のみ）にできる。
`BUS_OPERATORS=Toei,KantoBus` で事業者を絞れるが、その場合 `index.json` は
その事業者だけの内容に置き換わるので、通常運用では使わないこと。
- トークンをコード・データファイル・チャットに書かないこと。環境変数／Secretsでのみ渡す。

### なぜ data ブランチに入れないか

既存の電車データ（delay / fares / timetable / news 等）は `data` ブランチに、
各ワークフローが特定ファイルだけを集めて force push する運用になっている。
バスデータをそこに入れると、既存3ワークフロー全部に「バスファイルを
引き継ぐ」処理を足さない限り次の更新で消えてしまうし、既存運用を壊す危険がある。
バスデータは週1回程度の更新で、GitHub Pages が main から直接配信できるため、
main の `bus/data/` にコミットする形にした。
（データ量が大きく main の履歴が重くなるようなら、将来見直す）

## 遅延ボードの仕組み

- `scripts/fetch-bus-delay.mjs` が事業者ごとのGTFS-RTフィード
  （trip_update=遅延、vehicle=位置）を取得し、protobufを自前デコードして
  `bus-delay.json`（事業者ごとの車両数・5分/10分以上遅れ便数・最大/平均遅れ・
  系統別最大遅れ上位・全車両の位置（事業者あたり上限5000台）＋診断）を生成する。
  2026-12-15実測: キー不要8事業者・位置584台で約69KB。
  トークン事業者が増えても数千台・数百KB規模の見込み。
- `.github/workflows/update-bus-delay.yml` が電車版 `update-delay` と同じ流儀で
  約50分間1分ごとに取得し、専用ブランチ `bus-data` に `bus-delay.json` を
  force push して自己再起動する。既存の `data` ブランチ運用には触らない。
  フロントは `raw.githubusercontent.com/.../bus-data/bus-delay.json` を読む。
- **注意: Actionsの実行分数が増える。** 電車版の遅延ループと並行して常時動くため、
  実行分数はおおよそ電車版の2倍になる。止めたい場合はワークフローを無効化すること。
- フィードの取得先は3種: キー不要の `api-public.odpt.org`、標準API
  （`ODPT_TOKEN`）、チャレンジAPI（`ODPT_CHALLENGE_TOKEN`）。
  429を受けた提供元はその実行では以降叩かない。
  全事業者で取得できなかった場合は既存の `bus-delay.json` を壊さずエラー終了する。
- 系統名・行先・バス停名は静的GTFS（routes/trips/stops/stop_times）との突合で付ける
  （`scripts/bus-static-gtfs.mjs`、ZIP/CSV自前解析）。対応表は
  `/tmp/bus-static-cache.json` に12時間キャッシュし、毎分は取り直さない。
  地図のバスを押すと系統名・行先・遅れ・次の停留所（最大3停）と到着予測・
  終点到着予定が出る（Mini Tokyo 3D風ポップアップ）。
  RTが遅延しか出さない事業者（群馬系）は定刻＋遅延で予測し、
  都営（位置のみ）は系統名・行先までで予測時刻は出ない。
  2026-12-15実測: キー不要8事業者723台で `bus-delay.json` 約177KB
  （詳細込み1台あたり約245バイト。2600台規模では約640KB見込み）。
- 本八幡北口の系統（京成バス千葉ウエスト市川営業所 本11/本31等）は、
  ODPTカタログに市川営業所分のデータセットが無く（京成バス関連は塩浜営業所分の
  `keisei_transit_bus_all_lines` / `odpt_keisei_transit_bus_all_lines` のみ、
  2026-12-15調査）、現状は配信なし。命名推測のGTFS-RTプローブ2件と
  `odpt:Bus` JSON探査（12時間に1回）を診断に残す形で追加済みで、
  Actions実行時の `diagnostics` で結果を確認できる。

### フィードの検証状態（2026-12-15時点）

キー不要（public）でローカル実測できた事業者:
都営バス（`ToeiBus`・位置のみ519台、trip_updateなしのため遅延は出ない）、
群馬バス、関越交通、群馬中央バス、上信観光バス（取得時0件）、永井運輸、
京成バス千葉ウエスト、清瀬市きよバス。

フィード名を公開資料で確認済み・標準APIキーで取得予定:
西武バス（`SeibuBus_trip_update` / `SeibuBus_vehicle`）、
京王バス・関東バス・西東京バス・川崎市バス（`odpt_<事業者>_<データセット>_*`）、
横浜市営バス（`YokohamaMunicipalBus_*`）。
既存トークンで実際に取れるかは、Actions初回実行の診断
（`bus-delay.json` の `diagnostics`）で確認すること。

フィード名が未確認の候補（命名規則からの推測、`verified: false`）:
東急・東武・神奈川中央交通・相鉄・国際興業・小田急・JRバス関東・京急・
川崎鶴見臨港・京成バス千葉セントラル・茨城交通・関東自動車・日本中央バス。
これらはGTFS-RTではなくODPT JSON（`odpt:Bus` バスロケーション）でしか
提供されていない可能性があり、取れなければ診断に理由が残る。

## 地図とテーマ

- デザインはTokyo-trains電車版と同一（Material 3トークン、ティール系、
  角丸 `--r-m`/`--r-l`/`--r-xl`、Noto Sans JP）。CSS変数定義とテーマ方式
  （`data-theme` 属性＋`prefers-color-scheme`、localStorage `theme` =
  auto/light/dark）は電車版 `css/style.css` から流用した。
- 地図は Leaflet 1.9.4（unpkg CDN、SRI integrity付き）。
  背景タイルは CARTO basemaps（ライト=`light_all`、ダーク=`dark_all`）。
  キーは電車版の旧地図で使っていた、ドメイン `susukiling.github.io`
  制限済みの公開前提タイルキーを再利用している。
  出典表示: © OpenStreetMap contributors © CARTO。
- ドメイン制限のためローカル表示ではCARTOタイルが403になる。
  その場合は自動で国土地理院・淡色タイル（キー不要、出典:国土地理院）へ
  フォールバックし、ダーク時はCSSフィルター反転で近似表示する。
  公開URL（susukiling.github.io）ではCARTOのライト/ダークが使われる想定
  （2026-12-15にReferer付きで両タイル200を確認）。

## 未検証事項（正直に）

- **実ODPTデータでの動作は未確認。** 試作時点では手元にトークンが無く、
サンプルデータとモックでしか画面確認できていない。最初のデータ生成後、
`diagnostics` で「どの事業者が何件返ったか」を必ず確認すること。
- **事業者IDの一部は未検証**（候補37事業者中21件は公開資料でID確認済み、
残り16件は `scripts/bus-operators.mjs` の `verified: false`）。
IDが違う候補は取得できず診断に残るだけなので、実データ生成後に正しいIDへ直す。
東武バス・国際興業・神奈川中央交通・相鉄バスなどはデータセットの存在は確認できたが
IDの綴りが未確認。京浜急行バス・茨城交通はODPT内の存在自体が未確認。
京成バス千葉ウエストの実IDは旧名の `KeiseiTransitBus` の可能性が高い。
コミュニティバス（市区町村営）は候補に入れていない（ODPTには多数あるので今後追加可能）。
なお小田急バス・京王バス・西東京バスはCKAN上で「バス時刻表」データセットが
表記だったため、時刻表が取れない可能性がある（GTFS側は別途存続の可能性）。
- **時刻表の有無は事業者で違う。** 停留所別時刻表（`odpt:BusstopPoleTimetable`）が
無い事業者は便別時刻表（`odpt:BusTimetable`）を試すが、どちらも無い／巨大で
タイムアウトする事業者は「時刻表データなし」表示になる。
- **データ量は未知数。** 関東圏全部だと停留所・出発時刻がかなり大きくなる可能性がある。
事業者別ファイル分割と出発時刻の遅延読み込みは入れたが、系統・停留所ファイル自体が
大きい場合は、都県別分割や検索インデックスの分離が必要になるかもしれない。
- 曜日区分は平日／土曜／日曜・祝日の3区分で、**祝日判定は未対応**（曜日で近似）。
カレンダー種別が判別できない時刻表は平日扱いにしている。
- 運賃、乗り換え検索、徒歩乗換は未実装。
- 同名バス停（のりば違い・事業者違い）の統合はしていない。直通検索は名前一致で探す。

## 出典

データ出典: 公共交通オープンデータセンター（ODPT）／各バス事業者。
サイトのフッターにもクレジットを表示している。利用条件はODPTのライセンスに従うこと。
