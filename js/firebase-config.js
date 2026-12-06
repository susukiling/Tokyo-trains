// Firebaseコンソール > プロジェクトの設定 > マイアプリ(Web) の設定値を貼り付けてください。
// apiKey が空のあいだは「ログインなし・お気に入りは端末内(localStorage)に保存」で動きます。
// ※Web用のFirebase設定値は公開されても問題ありません(Authの承認済みドメインとFirestoreルールで守ります)。
export const firebaseConfig = {
  apiKey: 'AIzaSyBND9vI3_m2UR2Yo40d4ZtkoK-OqqhD5rA',
  authDomain: 'tokyo-trains-information.firebaseapp.com',
  projectId: 'tokyo-trains-information',
  storageBucket: 'tokyo-trains-information.firebasestorage.app',
  messagingSenderId: '909442649173',
  appId: '1:909442649173:web:9e1b4b2d68100abce498dc',
};

// Firebase AI Logic(Gemini Developer API)で使うモデル。使えなくなった場合は新しいモデル名に変えてください。
export const aiModel = 'gemini-3.8-flash';

// ウェブプッシュ通知用の鍵(Firebaseコンソール > プロジェクトの設定 > Cloud Messaging > ウェブプッシュ証明書 > 鍵ペアを生成)。空のあいだは通知の設定は使えません。
export const vapidKey = 'BLgtLWm0QHKKTDzt-SYbG-YR0hbQCcJdtLbBC9-cwwZ4hCVSziUJphbPeBQs7XhEE_dYteTH6fWyUR-uuuutD88';
