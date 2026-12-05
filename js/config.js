// JR運賃用の営業キロデータ(jr-km.json)のURL。作り方は docs/FARE_DATA.md。空なら運賃は未設定表示
export const FARE_URL = location.hostname === 'localhost' ? '/data-private/jr-km.json' : '';
