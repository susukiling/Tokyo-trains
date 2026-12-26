// 駅表示の追加言語(タイ語・ベトナム語・インドネシア語)。機械的な訳です。公開前にネイティブの確認を推奨します。
// 路線名・会社名は英語表記のまま(ラテン文字)にしています。
// 言語を足すには、ここにブロックを1つ追加するだけです(BOARD_LANGS に自動で入ります)。
export const EXTRA = {
  th: { label: 'ไทย', html: 'th', all: 'ทุกสาย', unann: 'ยังไม่มีประกาศอย่างเป็นทางการ',
    cnt: (n, m) => `รถไฟที่ล่าช้า: ${n} ขบวน (สูงสุดประมาณ ${m} นาที)`,
    S: { normal: 'เดินรถตามปกติ', delay: 'ล่าช้า', partial: 'งดเดินรถบางช่วง', suspended: 'งดเดินรถ', resumed: 'กลับมาเดินรถแล้ว', other: 'ประกาศ', unknown: 'ไม่มีข้อมูล' },
    B: { status: 'สถานะ', title: 'ข้อมูลการเดินรถ', cause: 'สาเหตุ', allNormal: 'ขณะนี้ทุกสายเดินรถตามปกติ', noCause: 'โปรดตรวจสอบรายละเอียดจากประกาศของแต่ละบริษัท' },
    causes: { accident: 'อุบัติเหตุที่เกี่ยวกับบุคคล', signal: 'ปัญหาระบบสัญญาณ', vehicle: 'การตรวจสอบรถไฟ', crossing: 'การตรวจสอบความปลอดภัยที่ทางข้ามทางรถไฟ', connection: 'การรอรถไฟสายต่อเชื่อม', animal: 'การชนกับสัตว์', obstacle: 'สิ่งกีดขวางบนราง', noise: 'การตรวจสอบเสียงผิดปกติ', power: 'ปัญหาไฟฟ้าหรือสายส่งไฟเหนือหัว', weather: 'สภาพอากาศแปรปรวนหรือภัยธรรมชาติ', sick: 'การช่วยเหลือผู้โดยสารที่ป่วย', passenger: 'การดูแลผู้โดยสาร', door: 'การตรวจสอบประตู', construction: 'งานก่อสร้าง', ripple: 'ความล่าช้าของขบวนก่อนหน้า', inspection: 'การตรวจสอบ' },
    SENT: { delay: ['{line} ล่าช้าเนื่องจาก{cause}', '{line} เกิดความล่าช้า'], partial: ['{line} งดเดินรถบางช่วงเนื่องจาก{cause}', '{line} งดเดินรถบางช่วง'], suspended: ['{line} งดเดินรถเนื่องจาก{cause}', '{line} งดเดินรถ'], resumed: ['{line} กลับมาเดินรถแล้วหลังจาก{cause}', '{line} กลับมาเดินรถแล้ว'], other: ['ประกาศสำหรับ {line}: {cause}', 'ประกาศสำหรับ {line}'] } },
  vi: { label: 'Tiếng Việt', html: 'vi', all: 'Toàn tuyến', unann: 'Chưa có thông báo chính thức',
    cnt: (n, m) => `Tàu bị chậm: ${n} chuyến (tối đa khoảng ${m} phút)`,
    S: { normal: 'Chạy bình thường', delay: 'Chậm', partial: 'Tạm dừng một phần', suspended: 'Tạm dừng', resumed: 'Đã chạy lại', other: 'Thông báo', unknown: 'Không có thông tin' },
    B: { status: 'Tình trạng', title: 'Thông tin vận hành', cause: 'Nguyên nhân', allNormal: 'Hiện tại tất cả các tuyến đang chạy bình thường.', noCause: 'Vui lòng xem thông báo của từng công ty để biết chi tiết.' },
    causes: { accident: 'tai nạn liên quan đến người', signal: 'sự cố tín hiệu', vehicle: 'kiểm tra tàu', crossing: 'kiểm tra an toàn tại điểm giao cắt đường sắt', connection: 'chờ tàu nối chuyến', animal: 'va chạm với động vật', obstacle: 'vật cản trên đường ray', noise: 'kiểm tra tiếng động bất thường', power: 'sự cố điện hoặc dây điện trên cao', weather: 'thời tiết xấu hoặc thiên tai', sick: 'hỗ trợ hành khách bị ốm', passenger: 'xử lý việc liên quan đến hành khách', door: 'kiểm tra cửa', construction: 'công trình thi công', ripple: 'chậm trễ của các tàu trước', inspection: 'kiểm tra' },
    SENT: { delay: ['{line} bị chậm do {cause}.', '{line} đang bị chậm.'], partial: ['{line} tạm dừng chạy một phần do {cause}.', '{line} tạm dừng chạy một phần.'], suspended: ['{line} tạm dừng chạy do {cause}.', '{line} tạm dừng chạy.'], resumed: ['{line} đã chạy lại sau {cause}.', '{line} đã chạy lại.'], other: ['Thông báo về {line}: {cause}.', 'Thông báo về {line}.'] } },
  id: { label: 'Bahasa Indonesia', html: 'id', all: 'Semua jalur', unann: 'Belum diumumkan secara resmi',
    cnt: (n, m) => `Kereta terlambat: ${n} (maks. sekitar ${m} menit)`,
    S: { normal: 'Beroperasi normal', delay: 'Terlambat', partial: 'Sebagian dihentikan', suspended: 'Dihentikan', resumed: 'Beroperasi kembali', other: 'Pemberitahuan', unknown: 'Tidak ada informasi' },
    B: { status: 'Status', title: 'Informasi Operasional', cause: 'Penyebab', allNormal: 'Saat ini semua jalur beroperasi normal.', noCause: 'Silakan periksa pengumuman masing-masing perusahaan untuk detailnya.' },
    causes: { accident: 'kecelakaan yang melibatkan orang', signal: 'gangguan sinyal', vehicle: 'pemeriksaan kereta', crossing: 'pemeriksaan keselamatan perlintasan', connection: 'menunggu kereta penghubung', animal: 'tabrakan dengan hewan', obstacle: 'rintangan di rel', noise: 'pemeriksaan suara tidak normal', power: 'gangguan listrik atau kabel udara', weather: 'cuaca buruk atau bencana alam', sick: 'bantuan untuk penumpang sakit', passenger: 'penanganan penumpang', door: 'pemeriksaan pintu', construction: 'pekerjaan konstruksi', ripple: 'keterlambatan kereta sebelumnya', inspection: 'pemeriksaan' },
    SENT: { delay: ['{line} terlambat karena {cause}.', '{line} mengalami keterlambatan.'], partial: ['Operasional {line} sebagian dihentikan karena {cause}.', 'Operasional {line} sebagian dihentikan.'], suspended: ['Operasional {line} dihentikan karena {cause}.', 'Operasional {line} dihentikan.'], resumed: ['{line} beroperasi kembali setelah {cause}.', '{line} beroperasi kembali.'], other: ['Pemberitahuan untuk {line}: {cause}.', 'Pemberitahuan untuk {line}.'] } },
};

// やさしい日本語(ひらがな中心・短い文)。機械翻訳ではなく手書きです。路線名は日本語のまま。
EXTRA['ja-easy'] = { label: 'やさしい日本語', html: 'ja', mt: false, all: 'ぜんせん', unann: 'こうしきには まだ おしらせして いません',
  cnt: (n, m) => `おくれている でんしゃ: ${n}ほん(いちばん おそいもので やく ${m}ふん)`,
  S: { normal: 'ふつうに うごいています', delay: 'おくれています', partial: 'いちぶ とまっています', suspended: 'とまっています', resumed: 'また うごいています', other: 'おしらせ', unknown: 'わかりません' },
  B: { status: 'じょうきょう', title: 'でんしゃの じょうほう', cause: 'りゆう', allNormal: 'いま、ぜんぶの でんしゃは ふつうに うごいています。', noCause: 'くわしくは えきの アナウンスを きいてください。' },
  causes: { accident: 'ひとが けがを しました', signal: 'しんごうの こしょう', vehicle: 'でんしゃの てんけん', crossing: 'ふみきりの あんぜん かくにん', connection: 'ほかの でんしゃを まっています', animal: 'どうぶつと ぶつかりました', obstacle: 'せんろに ものが あります', noise: 'へんな おとの かくにん', power: 'でんきの もんだい', weather: 'あめや かぜなどの てんき', sick: 'びょうきの ひとの たすけ', passenger: 'おきゃくさんの たいおう', door: 'ドアの てんけん', construction: 'こうじ', ripple: 'まえの でんしゃが おくれています', inspection: 'てんけん' },
  SENT: { delay: ['{line}は、{cause}で おくれています。', '{line}は、おくれています。'], partial: ['{line}は、{cause}で いちぶ とまっています。', '{line}は、いちぶ とまっています。'], suspended: ['{line}は、{cause}で とまっています。', '{line}は、とまっています。'], resumed: ['{line}は、また うごいています。', '{line}は、また うごいています。'], other: ['{line}の おしらせ: {cause}。', '{line}の おしらせ。'] } };
