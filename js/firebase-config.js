// Firebaseコンソール > プロジェクトの設定 > マイアプリ(Web) の設定値を貼り付けてください。
// apiKey が空のあいだは「ログインなし・お気に入りは端末内(localStorage)に保存」で動きます。
// ※Web用のFirebase設定値は公開されても問題ありません(Authの承認済みドメインとFirestoreルールで守ります)。
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',
};

// Firebase AI Logic(Gemini Developer API)で使うモデル。使えなくなった場合は新しいモデル名に変えてください。
export const aiModel = 'gemini-2.5-flash';
