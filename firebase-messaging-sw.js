// プッシュ通知を受け取るService Worker。送信側(scripts/notify.mjs)は data だけのメッセージを送るので、ここで通知を表示する。
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: 'AIzaSyBND9vI3_m2UR2Yo40d4ZtkoK-OqqhD5rA', authDomain: 'tokyo-trains-information.firebaseapp.com', projectId: 'tokyo-trains-information',
  storageBucket: 'tokyo-trains-information.firebasestorage.app', messagingSenderId: '909442649173', appId: '1:909442649173:web:9e1b4b2d68100abce498dc',
});
const messaging = firebase.messaging();
messaging.onBackgroundMessage(p => {
  const d = p.data || {};
  return self.registration.showNotification(d.title || '運行情報', { body: d.body || '', tag: d.tag || undefined, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || './' }, renotify: !!d.tag });
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => { for (const c of list) if ('focus' in c) return c.focus(); return clients.openWindow(url); }));
});
