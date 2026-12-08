# Garago

Avtoservisga yozilish va ehtiyot qismlar bozori — bitta platformada. Veb-sayt, mobil ilova (Android/iOS),
Telegram bot va Mini App bitta API va bitta bazada ishlaydi. Har joyda sun'iy intellekt (Claude) yordam beradi.

## Imkoniyatlar

**Mijozlar uchun**
- Servis qidirish (yaqin atrofda, kategoriya, hudud, reyting bo'yicha) va onlayn navbatga yozilish.
- Ehtiyot qism qidirish: «mening mashinamga mos» filtri, narxlar, sotuvchiga qo'ng'iroq yoki Telegram, buyurtma.
- **Qism so'rovi**: kerakli qismni yozasiz (yoki rasmini yuborasiz) — hududdagi sotuvchilar narx taklif qiladi.
- **AI yordamchi**: nosozlikni tasvirlang yoki savol bering — mos qism, servis va taxminiy narxni topadi.
- **Rasm bo'yicha aniqlash**: qism yoki nosozlik rasmini yuborasiz — AI nima ekanini, shoshilinchligini va
  nima qilish kerakligini aytadi, mos e'lon va servislarni ko'rsatadi.
- **Aqlli qidiruv**: «Cobalt uchun old kolodka» kabi oddiy gapni tushunib, kerakli filtrlarni qo'yadi.
- Sharhlar, mashinalarim, buyurtma va navbatlar tarixi, bildirishnomalar (saytda va Telegramda).

**Sotuvchilar uchun**
- **Rasmdan e'lon**: qismni rasmga olasiz — AI nomi, kategoriyasi, holati, brendi, OEM raqami va mos
  mashinalarni to'ldiradi, bozordagi narxni ko'rsatadi. Siz faqat tekshirib, narxni yozasiz.
- E'lonlar, buyurtmalar, hududdagi mijoz so'rovlariga narx taklif qilish.
- AI sotuvchi rejimi: narxlarni bozor bilan solishtirish, so'rovlarni topish, e'lonlar bo'yicha maslahat.

**Servislar uchun**
- Xizmatlar va narxlar, ish vaqti, boks soni, navbatlarni tasdiqlash va yakunlash.
- AI servis rejimi: mijoz aytgan nosozlikni tahlil qilish, ish narxini baholash, qism topish.

**Admin**: bizneslarni tasdiqlash yoki bloklash, e'lonlar moderatsiyasi, statistika (`/admin`).

## Tuzilma

```
apps/api         API: Fastify, PostgreSQL (Drizzle), Claude AI, Telegram bot, SMS (Eskiz)
apps/web         Veb-sayt va Telegram Mini App (Next.js)
apps/mobile      Mobil ilova (Expo / React Native)
packages/shared  Umumiy turlar, tekshiruv sxemalari, tarjimalar (o'zbek/rus), avto katalog
deploy/          Caddy (HTTPS) sozlamasi
docs/            Ishga tushirish bo'yicha qadamlar
```

Ilova va sayt ikki tilda: o'zbek (lotin) va rus.

## Kompyuterda ishga tushirish (dasturchi uchun)

Kerak: Node.js 22+, PostgreSQL 16. Bazani Docker bilan ko'tarish mumkin:

```bash
docker run -d --name garago-db -p 5432:5432 \
  -e POSTGRES_USER=garago -e POSTGRES_PASSWORD=garago -e POSTGRES_DB=garago postgres:16-alpine
```

```bash
npm install
npm run db:seed        # migratsiyalar va demo ma'lumotlar (bizneslar, e'lonlar, sharhlar)
npm run dev:api        # API:  http://localhost:4000
npm run dev:web        # Sayt: http://localhost:3000
npm run dev:mobile     # Mobil ilova: Expo Go'da QR kodni skanerlang
```

Ishlab chiqish rejimida `.env` shart emas: SMS kodi kirish oynasida ko'rinadi, AI va Telegram o'chiq turadi.
Ularni yoqish uchun `apps/api/.env` faylini yarating (o'zgaruvchilar quyida). Admin bo'lish uchun:
`ADMIN_PHONES=+998900000001`. Demo bizneslar egalari: `+998 90 000 00 21` … `27`.

Telefondagi Expo Go API'ni kompyuteringizning 4000-portida avtomatik topadi (bir Wi-Fi tarmog'ida).

```bash
npm test               # API va umumiy paket testlari
npm run typecheck      # TypeScript tekshiruvi (hamma qism)
```

## Serverga joylash

Kerak: Ubuntu 22.04/24.04 server (2 vCPU, 4 GB RAM, 40 GB disk), Docker, domen (A yozuvi server IP'siga).

```bash
git clone <repo-manzili> garago && cd garago
cp .env.example .env   # to'ldiring: domen, parollar, kalitlar
docker compose up -d --build
```

Shundan keyin `https://DOMEN` ishlaydi: Caddy HTTPS sertifikatini o'zi oladi, `/api`, `/uploads` va
`/telegram` so'rovlarini API'ga, qolganini saytga yuboradi. Baza migratsiyalari API ishga tushganda
avtomatik qo'llanadi.

| Vazifa | Buyruq |
|---|---|
| Loglar | `docker compose logs -f api` |
| Yangilash | `git pull && docker compose up -d --build` |
| Baza zaxirasi | `docker compose exec -T db pg_dump -U garago garago \| gzip > garago-$(date +%F).sql.gz` |
| Rasmlar zaxirasi | `docker run --rm -v garago_uploads:/data -v "$PWD":/backup alpine tar czf /backup/uploads.tgz -C /data .` |
| Demo ma'lumot (faqat sinov serverida) | `docker compose exec api node dist/cli/seed.js --allow-production` |

### Sozlamalar (`.env`)

| O'zgaruvchi | Nima uchun |
|---|---|
| `DOMAIN` | Sayt domeni, masalan `garago.uz` |
| `POSTGRES_PASSWORD` | Baza paroli (uzun, tasodifiy: `openssl rand -hex 24`) |
| `JWT_SECRET` | Kirish sessiyalari kaliti, kamida 32 belgi (`openssl rand -hex 32`) |
| `ADMIN_PHONES` | Admin panelga kira oladigan telefonlar, vergul bilan |
| `CORS_ORIGINS` | API'ga brauzerdan murojaat qila oladigan manzillar (standart: `https://DOMEN`) |
| `SMS_PROVIDER` | `eskiz` — haqiqiy SMS; `console` — kodlar faqat API logiga (Eskiz tayyor bo'lguncha) |
| `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, `ESKIZ_FROM` | Eskiz.uz hisobi va jo'natuvchi raqami |
| `SMS_TEMPLATE` | SMS matni; Eskiz'da tasdiqlangan shablon bilan aynan bir xil bo'lishi shart |
| `SMS_DEV_MODE` | `true` bo'lsa kod API javobida ko'rinadi — **ochiq serverda doim `false`** |
| `ANTHROPIC_API_KEY` | Claude kaliti; bo'lmasa AI o'chiq, qolgan hammasi ishlaydi |
| `AI_MODEL` | Model (standart: `claude-opus-5-5`) |
| `AI_HOURLY_LIMIT` | Bir foydalanuvchining soatiga AI so'rovlari (standart 40) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` | @BotFather bergan bot ma'lumotlari |
| `TELEGRAM_MODE`, `TELEGRAM_WEBHOOK_SECRET` | Serverda `webhook` va tasodifiy maxfiy kalit |
| `WEBAPP_URL` | Mini App manzili (standart: `https://DOMEN`) |

## Telegram bot va Mini App

1. @BotFather → `/newbot` → token va username'ni `.env` ga yozing, `TELEGRAM_MODE=webhook` va
   `TELEGRAM_WEBHOOK_SECRET` qo'ying, `docker compose up -d`.
2. API ishga tushganda webhook'ni va bot menyusidagi «Garago» (Mini App) tugmasini o'zi o'rnatadi.
3. Bot orqali: kirish (sayt va ilovada «Telegram orqali kirish»), buyurtma, navbat va takliflar haqida
   xabarlar, Mini App. Telegram'da sayt avtomatik Mini App ko'rinishida ochiladi va foydalanuvchini taniydi.

## SMS (Eskiz.uz)

Eskiz'da ro'yxatdan o'ting, shartnoma tuzing va SMS shablonini tasdiqlating. Shablon matni `SMS_TEMPLATE`
bilan bir xil bo'lishi kerak (`{code}` o'rniga kod qo'yiladi). Tasdiqlanguncha foydalanuvchilar Telegram
orqali kira oladi.

## Sun'iy intellekt (Claude)

- Model: `claude-opus-5-5`, `AI_MODEL` orqali o'zgartiriladi. Kalit: console.anthropic.com → API Keys.
- Claude Messages API va **tool use** ishlatiladi: AI bazamizdagi ma'lumotni o'z vositalari orqali oladi
  (`search_parts`, `search_services`, `price_stats`, `open_requests`, `business_overview`,
  `service_prices`, `my_bookings`) — javoblar real e'lon, servis va narxlarga asoslanadi.
  Suhbatlar qisqa va hamma ma'lumot o'z bazamizda bo'lgani uchun Managed Agents emas, shu oddiy va arzon
  yo'l tanlangan.
- **Server tomonidagi zaxira (server-side fallback)** yoqilgan: model so'rovni rad etsa, Anthropic tavsiya
  etgan zaxira model o'sha so'rovning o'zida javob beradi.
- Rasm bo'yicha e'lon va aniqlashda tuzilgan (JSON sxemali) javob olinadi; prompt keshlash narxni
  kamaytiradi; har foydalanuvchiga soatlik limit bor.
- AI kaliti bo'lmasa yoki AI xato bersa, qidiruv oddiy matn tahlili bilan ishlashda davom etadi.

## Mobil ilova

Expo (React Native), bundle ID: `uz.garago.app`. Qurish EAS orqali:

```bash
npm i -g eas-cli && eas login
cd apps/mobile && eas init                       # Expo loyihasini bog'laydi (bir marta)
eas build -p android --profile preview           # sinov uchun APK
eas build -p android --profile production        # Google Play uchun AAB
eas build -p ios --profile production            # App Store (Apple Developer hisobi kerak)
eas submit -p android                            # do'konga yuborish
```

`apps/mobile/eas.json` dagi `EXPO_PUBLIC_API_URL` va `EXPO_PUBLIC_WEB_URL` haqiqiy domen bo'lishi kerak.

## Ishga tushirish rejasi

Birgalikda bajariladigan qadamlar (GitHub, server, domen, kalitlar, do'konlar): [docs/ishga-tushirish.md](docs/ishga-tushirish.md).
