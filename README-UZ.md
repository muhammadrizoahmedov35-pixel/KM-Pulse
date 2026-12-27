# KM Pulse — Orbital Edition
PULS — kumushrang, qo‘lsiz sharsimon virtual operator. Qora-oltin quti ochiladi, robot havoga ko‘tariladi, ikki ko‘zidan moviy nur orqali gologramma hosil bo‘ladi. Savollar va natijalar shu oynada almashadi. Yakunlashda gologramma yopiladi, antenna pastga tushadi.

## Loyiha tuzilishi
- **public/index.html** — sahifaning strukturasi, robot va gologramma qatlamlari, CV imzosi.
- **public/style.css** — qora/siyohrang/binafsha fon, moviy panel, quti va robot animatsiyasi, mobil dizayn.
- **public/app.js** — haqiqiy API bilan aloqa, savollar, 5 soniyalik jonli yangilanish, so‘rovnoma yaratish va ulashish.
- **public/poll-math.js** — foizlarni hisoblash va yetakchi variantni aniqlash.
- **public/assets/** — original PNG xona, PULS korpusi, qora-oltin quti va SVG favicon. Hech qanday tashqi rasm yoki shrift yuklanmaydi.
- **api/poll.js** — Vercel serverless API, GET va POST.
- **lib/handler.js** — server validatsiyasi, HTTP javoblari.
- **lib/store.js** — mysql2, shifrlangan TiDB ulanishi, parametrli SQL, tranzaksiya.
- **schema.sql** — CREATE TABLE va 10 ta boshlang‘ich IT savoli INSERT.
- **vercel.json / package.json** — joylash va Node.js sozlamalari.
- **tests/poll.test.js** — API, SQL adapter va foiz hisoblash bo‘yicha avtomatik testlar.

## TiDB Cloud
1. Loyihaga alohida bo‘sh database tanlang; boshqa loyihaning mavjud jadvalini ishlatmang.
2. TiDB SQL Editor’da shu database tanlanganini tekshiring.
3. schema.sql ichidagi barcha SQL buyruqlarini bir marta bajaring. Ular 5 ta jadval yaratadi va 10 ta boshlang‘ich savolni kiritadi. Hech qanday sun’iy ovoz kiritilmaydi.
4. Qayta bajarish seed ovozlarini o‘chirib yubormaydi; mavjud ma’lumotlarni o‘zgartirish uchun schema.sql ni DROP bilan ishlatmang.
5. TiDB ulanish panelidagi host, port, username, password va database nomini aynan oling; ularni faqat server muhit o‘zgaruvchilarida saqlang. TLS sertifikat tekshiruvi yoqilgan, maxsus ishonchli CA kerak bo‘lsa TIDB_CA orqali beriladi.
6. Iloji bo‘lsa dastur uchun shu database’da SELECT, INSERT va UPDATE huquqlariga ega alohida database user ishlating; DDL buyruqlarini database egasi SQL Editor orqali bajaradi.

## Vercel va GitHub
ZIP arxivni oching va ichidagi api, public, lib, tests papkalari hamda ildizdagi package.json, vercel.json, schema.sql, README-UZ.md, .gitignore va .env.example fayllarini alohida yangi GitHub repository ildiziga joylang.
- ZIP faylni o‘zini repo ichiga yuklamang.
- Papka tuzilishini o‘zgartirmang. Output Directory public; Root Directory repository ildizi.
- Framework Preset: Other. Node.js 22.x. package.json dagi mysql2 Vercel build jarayonida o‘rnatiladi.
- Vercel Project Settings → Environment Variables orqali:
  - TIDB_HOST
  - TIDB_PORT (odatda 4000, ulanish panelidagi qiymatni ishlating)
  - TIDB_USER
  - TIDB_PASSWORD
  - TIDB_DATABASE
  - TIDB_CA (faqat kerak bo‘lsa, ixtiyoriy)
- .env.example faqat bo‘sh namuna. Haqiqiy parollarni kodga, GitHub'ga yoki chatga yozmang.
- Environment Variables o‘zgarganda yangi deploy talab qilinadi.
- Joylangandan keyin /api/poll GET so‘rovi real savollarni qaytarishini tekshiring. TiDB sozlanmaganida maket natijalar emas, tushunarli xatolik chiqadi.

## API shartnomasi
GET /api/poll — default IT so‘rovnomasi. JSON javobida birinchi savol va options ham, ko‘p savolli poll.questions ham qaytariladi.
GET /api/poll?poll=ID — maxsus so‘rovnoma. X-Voter-Id sarlavhasi berilsa, shu brauzerning javob bergan variantlari belgilanadi.
GET /api/poll?catalog=1 — ochiq katalog.

POST /api/poll — { "action":"vote", "voterId":"brauzer UUID", "questionId":"q01", "optionId":"o01-1" }. Bir savolga takroriy ovoz 409 qaytaradi. option_id va voter_id snake_case formatlari ham qabul qilinadi.
POST /api/poll — { "action":"create", "voterId":"brauzer UUID", "requestId":"so‘rov UUID", "title":"...", "questions":[{"label":"Savol?","options":["A","B","C"]}],"isPublic":false }. requestId bir xil bo‘lsa qayta urinish takroriy so‘rovnoma yaratmaydi.

## Texnik qarorlar va cheklovlar
- Domla bitta savol talab qilgan: biz har savolni alohida ovoz berish bosqichi sifatida qo‘lladik. Shu sabab votes jadvalida UNIQUE(question_id, voter_id) ishlatiladi; oddiy UNIQUE(voter_id) 10 savolli so‘rovnomada ikkinchi savolgacha ovoz berishga xalaqit beradi.
- localStorage identifikatori — anonim brauzer kodi, shaxsning kimligini tasdiqlamaydi. Xotirani tozalash yoki boshqa brauzer orqali yana ovoz berish mumkin. Bu o‘quv so‘rovnomasi; rasmiy saylov uchun emas.
- Bitta so‘rovnoma 1–100 savol, har biri 3–5 variant. Ommaviy spam va baza yukini cheklash uchun 3 ta yangi so‘rovnoma/brauzer/kun, umumiy 100 ta/kun (UTC). Bu mutlaq spam himoyasi emas.
- Yangi so‘rovnoma faqat havola orqali ochilishi standart. Muallif xohlasa katalogga qo‘shadi. Havola maxfiy yoki parol bilan himoyalangan emas.
- Ism, telefon, email, IP manzil va API kalitlari so‘ralmaydi; voter_id anonim kod, ma’lumotlar bazasida ovozlar bilan saqlanadi. Ochiq katalogda foydalanuvchilar yaratgan matnlar bo‘lishi mumkin; platforma keng tarqalsa moderatsiya va boshqaruv alohida kerak.
- Animatsiya tugmasi yoki qurilmaning kamaytirilgan animatsiya sozlamalari harakatni tezlashtiradi. Robot va xona render qilingan rasm qatlamlari; bu to‘liq 3D harakatlanayotgan kamera emas.
- Imzo avval kelishilgan KomilovaM ✦ shaklida, CV havola bilan.

## Tekshirish
npm install
npm test
npm run dev

Mahalliy sinov uchun .env.example ni .env nomi bilan nusxalab, faqat o‘zingizning muhit o‘zgaruvchilarini sozlang; .env GitHub'ga yuklanmasin.
Avtomatik testlar test bazasi/adapterni taqlid qiladi va real TiDB credential ishlatmaydi. Real ulanishni o‘z database muhitingizda tekshiring.

Topshirishdan oldin:
- Yangi brauzerda 10 savolga javob bering. Yangilashdan keyin jarayon tiklansin.
- Ikkinchi qurilmadan ovoz berib natijaning 5 soniyada o‘zgarishini ko‘ring.
- Takroriy ovoz 409 bo‘lishi kerak (har bir savol bo‘yicha).
- 1 savolli va ko‘p savolli yangi so‘rovnoma yaratib, maxsus havolani boshqa qurilmada oching.
- Quti ochilishi, ikkala ko‘z nuri, gologramma, yakunlash va antenna animatsiyasi, mobilga sig‘ish, CV havolasini sinang.
- Ishlab turgan bazada maxfiy ma’lumot saqlanmaganini tekshiring.

## Rasmiy hujjatlar
https://vercel.com/docs/functions/runtimes/node-js
https://vercel.com/docs/builds/configure-a-build
https://docs.pingcap.com/tidbcloud/connect-to-tidb-cluster-serverless/
