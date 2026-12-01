# 首都圏 運行情報 (Tokyo-trains)

関東圏のJR・地下鉄・私鉄の遅延情報を見られるWebアプリ。ビルド不要(HTML/CSS/JS)。

- **モバイル**: ホーム(オーロラ)/運行情報(一覧のみ)/設定。iOSのLiquid Glass風タブバー + Material 3
- **デスクトップ**: 操作型(一覧+詳細)と、駅の表示のような**自動巡回**(7言語)
- **地図は廃止**: 一覧とパネル表示のみ
- **お気に入り**: Googleログイン(Firebase)。未設定なら端末内保存

詳しい設定は [docs/SETUP.md](docs/SETUP.md)。ローカル確認: `python3 -m http.server 8080`
