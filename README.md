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
