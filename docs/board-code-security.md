# 掲示板コードのセキュリティ強化(2026-12-26)

## 何が弱かったか

- 表示端末のコードが6けた数字(100万通り)で、`Math.random()` 生成。
- コード照合が無く、匿名ログインした誰でも Firestore の `boards/{6けた}` を直接読み書きできた。
  100万通りを叩けば実在する掲示板を探し当てて操作・広告画像の書き込みができた。試行回数制限も無し。
- 広告画像 `a.d` が未エスケープで `<img src="...">` に入っていた(保存型XSS)。

## 対策

1. コードを暗号用乱数(`crypto.getRandomValues`)の12文字に変更。紛らわしい文字(I, L, O, 0, 1)を除く30種で
   約59ビット。表示は `XXXX-XXXX-XXXX`、QRコードは従来どおり自動接続。
   この長さなら回数制限なしでも総当たりは現実的でないため、照合用サーバー(Worker等)は置かない。
2. ドキュメントIDはコードそのものではなく `SHA-256("tokyo-trains-board:" + コード)` の16進64文字。
   DBの中身が漏れてもコードは分からない(総当たり自体は1が止める)。
3. Firestoreルールで、ID形式(16進64文字)、ボードのフィールド名、広告画像が
   `data:image/(jpeg|png|webp);base64,...` であることを検証する。
4. 表示側でも広告URLを検証(`safeAdUrl`)してから描画し、`src` はエスケープする。

## 互換性・移行

- 表示端末: 旧6けたコードが保存されていたら、新しい12文字コードへ自動で切り替える。
  旧コードの広告画像は、移行用ルールが有効な間に新コードへコピーして旧ドキュメントを削除する
  (失敗したら30日間、起動のたびに再試行)。
- リモコン: 保存済みの旧コードや旧QR(`?c=123456`)は使えなくなる。表示側で新しいQR/コードを読み直す。
- 旧コードの掲示板ドキュメントは移行時に削除される。移行できなかった旧ドキュメントは残るが、
  最終ルールでは誰もアクセスできない。

## 公開手順(順序が重要)

コードだけ先に公開すると、新形式のドキュメントIDが旧ルール(6けたのみ許可)に拒否されて掲示板が止まる。
逆に最終ルールを先に反映すると、旧コードの広告移行ができなくなる。次の順序で。

1. **移行用ルール**を Firebase コンソールに反映する(旧6けたと新ハッシュIDの両方を許可。
   広告のdata URL検証はこの時点で入れてもよい):

   ```
   match /boards/{id} {
     allow read: if request.auth != null && (id.matches('[0-9]{6}') || id.matches('[0-9a-f]{64}'));
     allow write: if request.auth != null && (id.matches('[0-9]{6}') || id.matches('[0-9a-f]{64}'))
       && (request.method == 'delete'
         || request.resource.data.keys().hasOnly(['state', 'stateAt', 'cmd', 'newsOk']));
     match /ads/{adId} {
       allow read: if request.auth != null && (id.matches('[0-9]{6}') || id.matches('[0-9a-f]{64}'));
       allow write: if request.auth != null && (id.matches('[0-9]{6}') || id.matches('[0-9a-f]{64}'))
         && (request.method == 'delete'
           || (request.resource.data.keys().hasOnly(['d', 'at'])
             && request.resource.data.d is string && request.resource.data.d.size() < 700000
             && request.resource.data.d.matches('data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+')));
     }
   }
   ```

   注意: 移行用ルールの間は旧6けたコードへの総当たりがまだ可能。期間は短くする。
2. コードを公開する(GitHub Pages)。表示端末を開き直すと新コードになり、広告が移行される。
   リモコンは新しいQRを読み直す。
3. 表示端末で広告が移っていることを確認したら、**最終ルール**(`firestore.rules`)を反映する。
   これで旧6けたコードは完全に無効になる。

## 残るリスク

- コードを知っている人は誰でも操作できる(共有秘密方式のまま)。QRや画面を見た人には渡る。
  所有者UID紐付け+ペアリング承認にすればさらに強くなるが、運用が変わるため今回は見送り。
- 匿名ログインの量産による Firestore 読み書き枠の消費(DoS的な課金・クォータ)は防げない。
  無料枠の範囲では、悪用されると上限到達で掲示板が止まる可能性は残る。
