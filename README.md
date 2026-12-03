# Green Market — keshbek kartasi

Do'konning o'z keshbek kartasi: Telegram bot + mijoz mini ilovasi + kassa paneli (noutbuk/monitor, USB skaner).

## Qanday ishlaydi
- **Mijoz boti**: `/start` → telefon → ism familiya → joylashuv → karta (16 xonali raqam, faqat raqamlar).
- **Mini ilova**: plastik karta ko'rinishi, balans, tarix, sozlamalar (til, mavzu, maxfiylik siyosati, karta shartlari, versiya).
  - «Kartani ko'rsatish» — doimiy QR (karta raqami) — kassada keshbek berish uchun.
  - «Keshbekni ishlatish» — **bir martalik** QR (`55…`, 18 xona), 2 daqiqa amal qiladi, bir marta ishlatiladi.
- **Kassa paneli**: `/kassa` — brauzerda. Kirish: ekrandagi QR'ni telefon bilan skanerlab admin botda tasdiqlash (30 kun eslab qoladi).
  - USB skaner klaviatura rejimida ishlaydi; kodlar faqat raqam bo'lgani uchun klaviatura tili (RU/EN) xalaqit bermaydi.
  - Karta skanerlansa — xarid summasi so'raladi va keshbek hisoblanadi; bir martalik kod skanerlansa — qancha yechish so'raladi.
- **Qoida**: xarid ≥ 100 000 so'm bo'lsa, butun summaning 1% (Sozlamalarda o'zgartiriladi).
- Balans o'zgarishlari Postgres funksiyalarida atomik bajariladi (`cb_earn`, `cb_spend`, `cb_adjust`): ikki marta yechish, eskirgan yoki qayta ishlatilgan kod, manfiy balans — bazaning o'zida to'siladi.
- **Avtomatik yangilanish**: har deploy yangi versiya; ilova va kassa paneli o'zi qayta yuklanadi. Versiya Sozlamalar → Ilova haqida'da ko'rinadi.

## Muhit o'zgaruvchilari (Render)
`BOT_TOKEN`, `ADMIN_BOT_TOKEN`, `ADMIN_IDS`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`.

## Kassa (POS) — sotuv va ombor
`/kassa` endi to'liq kassa dasturi (YesPOS / Billz kabi). Kompyuter bir marta admin bot orqali tasdiqlanadi, keyin har bir xodim **o'z PIN kodi** bilan kiradi.
- **Sotuv**: USB skaner, «Ko'p sotiladi» / «Shtrixsiz» (non, tuxum) / «Kg tovar» tugmalari, nom bo'yicha qidiruv. Kg tovar: og'irlik `0.250` yoki `250` (gramm) yoziladi, summa o'zi chiqadi.
  To'lov: **Naqd (F9)**, **Plastik karta (F10)**, **QR Paynet (F11)**, **Nasiya**, **Bo'lib to'lash (F8)** — masalan bir qismi QR, qolgani naqd (qaytim hisoblanadi). «Chek chiqarilsin» belgisi — chek printerdan chiqadi yoki chiqmaydi.
- **Cheklar**: kun/hafta, qayta chop etish, bekor qilish (tovar omborga qaytadi).
- **Hisobot**da har kun uchun Naqd / Plastik / QR / Nasiya alohida — kassadagi pul, terminal va Paynet bilan solishtirish uchun.
- **Mahsulotlar**: skanerlab qo'shish (nom internetdan topiladi), kelish narxi, ustama tugmalari, qoldiq.
- **Qabul**, **Inventarizatsiya** (kamomad summasi), **Qarzlar**, **Hisobot** (savdo, foyda, kassirlar, kam qolgan tovarlar), **Xodimlar** (PIN va ruxsatlar).
- Internet uzilsa ham sotuv davom etadi: cheklar kompyuterda saqlanib, keyin o'zi yuboriladi.
- Chek oynasiz chiqishi uchun Chrome yorlig'iga: `--kiosk-printing --app=<sayt>/kassa`
- Baza: `supabase/pos.sql`.
