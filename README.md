# AVGO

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
deploy/          Caddy (HTTPS) sozlamasi; server o'rnatish, yangilash, zaxira, tiklash va kuzatuv skriptlari
docs/            Ishga tushirish bo'yicha qadamlar
```

Ilova va sayt o'zbek (lotin va kirill yozuvida) va rus tillarida.

## Kompyuterda ishga tushirish (dasturchi uchun)

Kerak: Node.js 22+, PostgreSQL 16. Bazani Docker bilan ko'tarish mumkin:

```bash
docker run -d --name avgo-db -p 5432:5432 \
  -e POSTGRES_USER=avgo -e POSTGRES_PASSWORD=avgo -e POSTGRES_DB=avgo postgres:16-alpine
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
npm run lint           # ESLint: React hook qoidalari va kod xatolari (hamma qism)
```

## Render'da ishga tushirish (hozirgi yo'l)

Hozircha xizmat [Render](https://render.com)'da ishlaydi: [render.yaml](render.yaml) (Blueprint) API'ni, saytni va
PostgreSQL bazasini Frankfurtda yaratadi. Pullik tarif: xizmatlar uxlamaydi, baza 30 kundan keyin o'chmaydi. Ikki
starter xizmat (~$7 dan) va basic-256mb baza (~$6, 5 GB xotira yana $1,5): oyiga taxminan $22. Hobby ish maydoniga
(workspace) oyiga 5 GB chiquvchi trafik va 500 daqiqa yig'ish (build) kiradi; ortig'i alohida to'lanadi (trafik
$0,15/GB, yig'ish $5/1000 daqiqa), ikkita domen (`avgo.uz` va `www.avgo.uz`) tekin.

1. [dashboard.render.com/blueprint/new](https://dashboard.render.com/blueprint/new?repo=https%3A%2F%2Fgithub.com%2FShamsQamar2016%2FAVGO)
   (yoki New → Blueprint) → `ShamsQamar2016/AVGO` repozitoriysi, `main` tarmog'i.
2. Render bir marta so'raydigan qiymatlar: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `ADMIN_PHONES`,
   `SUPPORT_EMAIL`, `SUPPORT_PHONE`, `ANTHROPIC_API_KEY`, `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`. Tayyor bo'lmaganini bo'sh
   qoldiring: keyin xizmatning **Environment** sahifasida qo'shiladi. `JWT_SECRET` va `TELEGRAM_WEBHOOK_SECRET` ni
   Render o'zi yaratadi.
3. **Apply**: baza va ikki xizmat yaratiladi, Docker obrazlari yig'iladi (birinchi marta 10–15 daqiqa).
4. Domen: `avgo-web` → Settings → **Custom Domains** → `avgo.uz` (`www.avgo.uz` ni Render o'zi qo'shadi). Domen
   DNS'ida: `avgo.uz` uchun `A` yozuvi Render ko'rsatgan IP'ga (`216.24.57.1`), `www` uchun `CNAME` Render
   ko'rsatgan nomga (`avgo-web.onrender.com` yoki shunga o'xshash); `AAAA` yozuvlari bo'lsa o'chiriladi. Keyin
   Render'da **Verify**: HTTPS sertifikatini Render o'zi oladi.

Qanday ishlaydi:

- Sayt `/api`, `/uploads`, `/telegram` va `/health` so'rovlarini Render'ning ichki tarmog'i orqali API'ga o'tkazadi
  ([next.config.ts](apps/web/next.config.ts)): sayt, mobil ilova va Telegram bot bitta `https://avgo.uz` manzilidan
  foydalanadi.
- Render'ning diski har yangilanishda tozalanadi, shuning uchun rasmlar bazada saqlanadi (`UPLOAD_STORAGE=db`).
  Bazaning nusxasi rasmlarni ham o'z ichiga oladi.
- So'rovlar cheklovi tashrif buyuruvchini Render qo'yadigan `True-Client-IP` sarlavhasidan taniydi
  (`CLIENT_IP_HEADER`); saytning o'z serveridan kelgan so'rovlar cheklanmaydi.
- Yangilash o'zi bo'ladi: `main` ga push → GitHub CI o'tgach (`autoDeployTrigger: checksPass`) Render yangi
  versiyani yig'adi; u `/health` dan o'tmaguncha eskisi ishlab turadi. Faqat hujjatlar o'zgarsa, hech narsa
  yig'ilmaydi. Baza migratsiyalari API ishga tushganda qo'llanadi.
- Sozlamani o'zgartirish: xizmat → **Environment** → qiymat → **Save and deploy**. Loglar: xizmat → **Logs**.
- Zaxira: pullik bazani Render oxirgi 3 kunning istalgan daqiqasiga tiklay oladi (point-in-time recovery, Hobby ish
  maydonida), avgo-db sahifasida qo'lda olingan nusxalar (Export) 7 kun turadi. Ikkalasi ham maxfiylik siyosatidagi
  30 kunlik va'dadan oshmaydi.
- Kuzatuv: ishdan chiqqan xizmatni Render qayta ishga tushiradi va muvaffaqiyatsiz yangilanish haqida pochtaga
  yozadi.

**Qonun:** bu yo'lda shaxsiy ma'lumotlar Germaniyada turadi, «Shaxsga doir ma'lumotlar to'g'risida»gi Qonunning
27¹-moddasi esa fuqarolar ma'lumotlarini O'zbekistondagi serverlarda saqlashni talab qiladi. Maxfiylik siyosatida
saqlash joyi ochiq yozilgan. Mijozlar ko'paygach xizmat O'zbekistondagi serverga ko'chiriladi (quyidagi bo'lim).

## O'z serverga joylash (O'zbekiston, keyinroq)

Kerak: O'zbekistondagi data-markazda Ubuntu 24.04 server (2 vCPU, 2–4 GB RAM, 40 GB disk; shaxsiy
ma'lumotlar qonuni talabi) va domen (A yozuvi server IP'siga).

```bash
apt install -y git
git clone https://github.com/ShamsQamar2016/AVGO.git /opt/avgo
sudo bash /opt/avgo/deploy/setup-server.sh
```

`deploy/setup-server.sh` domen, admin telefoni va aloqa ma'lumotlarini so'raydi, qolganini o'zi qiladi:
Toshkent vaqti, Docker, rsync, firewall (faqat SSH, HTTP, HTTPS), avtomatik xavfsizlik yangilanishlari
(kerak bo'lsa tunda 04:30 da qayta yuklash), 2 GB swap, tasodifiy maxfiy kalitlar bilan `.env`, har kuni
03:30 da zaxira, har 5 daqiqada kuzatuv va `docker compose up -d --build`. Qayta ishga tushirish xavfsiz:
bor `.env` ga tegmaydi.

Shundan keyin `https://DOMEN` ishlaydi: Caddy HTTPS sertifikatini o'zi oladi, `/api`, `/uploads`,
`/telegram` va `/health` so'rovlarini API'ga, qolganini saytga yuboradi. Baza migratsiyalari API ishga
tushganda avtomatik qo'llanadi.

| Vazifa | Buyruq |
|---|---|
| Loglar | `docker compose logs -f api` (har xizmatga 5 × 10 MB, eskilari o'zi o'chadi) |
| Yangilash (GitHub'dagi oxirgi kod) | `sudo bash deploy/update.sh` |
| Sozlamani o'zgartirish | `nano .env`, keyin `docker compose up -d` |
| Zaxira nusxa qo'lda (baza va rasmlar) | `sudo bash deploy/backup.sh` (har kuni 03:30 da o'zi ishlaydi) |
| Zaxiradan tiklash | `sudo bash deploy/restore.sh` (kunlar ro'yxati), keyin `sudo bash deploy/restore.sh 2026-12-08` |
| Sayt va diskni tekshirish | `sudo bash deploy/monitor.sh` (har 5 daqiqada o'zi ishlaydi) |
| Demo ma'lumot (faqat sinov serverida) | `docker compose exec api node dist/cli/seed.js --allow-production` |

Buyruqlar `/opt/avgo` papkasida bajariladi. Zaxiralar `/var/backups/avgo` da (`BACKUP_DIR`) 14 kun turadi
(`.env` dagi `BACKUP_KEEP_DAYS`, ko'pi bilan 30: maxfiylik siyosatidagi va'da). Rasmlar nusxasida
o'zgarmagan fayllar oldingi kunga qattiq havola (hard link), shuning uchun har kun faqat yangi rasmlar joy
oladi.

### Kuzatuv va ogohlantirish

`deploy/monitor.sh` har 5 daqiqada `https://DOMEN/health` (API va baza), bosh sahifa va diskni (90% dan
ortiq to'lsa) tekshiradi va natijani [Healthchecks.io](https://healthchecks.io) ga yuboradi (bepul).
Muammo bo'lsa yoki xabarlar kelmay qolsa (server o'chgan, internet yo'q), Healthchecks Telegram'ga yoki
pochtaga yozadi. Tungi zaxira ham o'z natijasini yuboradi. Sozlash: Healthchecks'da ikkita tekshiruv —
«sayt» (har 5 daqiqa, kutish 10 daqiqa) va «zaxira» (har kuni, kutish 2 soat); ularning ping manzillari
`.env` dagi `MONITOR_PING_URL` va `BACKUP_PING_URL` ga. Healthchecks'ga shaxsiy ma'lumot yuborilmaydi.
Muammolar jurnali: `/var/log/avgo-monitor.log`.

### Render'dan ko'chish

1. Server yuqoridagidek tayyorlanadi. `.env` ga Render'dagi qiymatlar ko'chiriladi, `JWT_SECRET` ham (aks holda
   hamma qayta kiradi), va `UPLOAD_STORAGE=db`: rasmlar baza bilan birga keladi.
2. Ko'chish kuni: Render'da `avgo-api` vaqtincha to'xtatiladi (Suspend), bazaning nusxasi olinadi
   (`pg_dump -Fc`, avgo-db sahifasidagi External Database URL bilan; buning uchun `render.yaml` dagi `ipAllowList`
   ga serverning IP'si qo'shiladi) va serverdagi bazaga tiklanadi (`pg_restore`).
3. DNS: `avgo.uz` va `www.avgo.uz` ning `A` yozuvlari serverning IP'siga. Maxfiylik siyosatida saqlash joyi
   O'zbekistonga qaytariladi (`apps/web/src/content/privacy.ts`, `PRIVACY_UPDATED`).
4. Hammasi ishlagach Render'dagi xizmatlar va baza o'chiriladi (bazani o'chirishdan oldin oxirgi nusxani saqlab
   qo'ying: Render o'chirilgan bazaning nusxalarini saqlamaydi).

### Disk to'lsa

- `docker builder prune -af && docker image prune -af`: eski yig'ish keshi va ishlatilmayotgan obrazlar
  (sayt ishlashda davom etadi; `update.sh` ham har safar tozalaydi).
- Zaxiralarni kamroq kun saqlash: `.env` da `BACKUP_KEEP_DAYS=7`, ortiqchasi keyingi tungi zaxirada o'chadi.
- Bo'lmasa provayderda diskni kattalashtiring.

### Sozlamalar (`.env` yoki Render'dagi Environment)

| O'zgaruvchi | Nima uchun |
|---|---|
| `UPLOAD_STORAGE` | Rasmlar qayerda: `disk` (standart, `UPLOAD_DIR` papkasi) yoki `db` (bazada: Render va undan ko'chgan server) |
| `CLIENT_IP_HEADER` | Tashrif buyuruvchi manzilini beradigan sarlavha (Render: `true-client-ip`); bo'sh bo'lsa `X-Forwarded-For` (Caddy) |
| `DOMAIN` | Sayt domeni, masalan `avgo.uz` |
| `POSTGRES_PASSWORD` | Baza paroli (uzun, tasodifiy: `openssl rand -hex 24`) |
| `JWT_SECRET` | Kirish sessiyalari kaliti, kamida 32 belgi (`openssl rand -hex 32`) |
| `ADMIN_PHONES` | Admin panelga kira oladigan telefonlar, vergul bilan |
| `CORS_ORIGINS` | API'ga brauzerdan murojaat qila oladigan manzillar (standart: `https://DOMEN`) |
| `SUPPORT_EMAIL`, `SUPPORT_PHONE` | Aloqa: maxfiylik siyosati va hisobni o'chirish sahifasida ko'rinadi (do'konlar talab qiladi) |
| `SMS_PROVIDER` | `eskiz` — haqiqiy SMS; `console` — kodlar faqat API logiga (Eskiz tayyor bo'lguncha). Bo'sh bo'lsa: `ESKIZ_EMAIL` va `ESKIZ_PASSWORD` bor bo'lsa `eskiz`, aks holda `console` |
| `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, `ESKIZ_FROM` | Eskiz.uz hisobi va jo'natuvchi raqami |
| `SMS_TEMPLATE` | SMS matni; Eskiz'da tasdiqlangan shablon bilan aynan bir xil bo'lishi shart |
| `SMS_DEV_MODE` | `true` bo'lsa kod API javobida ko'rinadi — **ochiq serverda doim `false`** |
| `SMS_DAILY_LIMIT` | Sutkada yuboriladigan SMS kodlar, hamma raqamlar uchun (standart 300). Tugasa, kirish Telegram orqali davom etadi, adminlarga Telegram'da xabar keladi |
| `REVIEW_PHONE`, `REVIEW_CODE` | Google Play va App Store tekshiruvchilari uchun kirish: shu raqam shu doimiy kod bilan kiradi, unga SMS ketmaydi. Raqam sizniki bo'lsin, kod — tasodifiy 6 raqam ([docs/play-store](docs/play-store/README.md)) |
| `ANDROID_APP_URL` | Android ilovasi havolasi (Google Play sahifasi yoki APK fayli). To'ldirilsa, sayt Android telefondan kirganlarga ilovani taklif qiladi |
| `BACKUP_KEEP_DAYS` | Zaxiralar necha kun saqlanadi: 1–30 (standart 14) |
| `MONITOR_PING_URL`, `BACKUP_PING_URL` | Healthchecks.io ping manzillari: sayt va zaxira haqida Telegram'ga ogohlantirish |
| `ANTHROPIC_API_KEY` | Claude kaliti; bo'lmasa AI o'chiq, qolgan hammasi ishlaydi |
| `AI_MODEL` | Model (standart: `claude-opus-5-5`) |
| `AI_HOURLY_LIMIT` | Bir foydalanuvchining soatiga AI so'rovlari (standart 40) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` | @BotFather bergan bot ma'lumotlari |
| `TELEGRAM_MODE`, `TELEGRAM_WEBHOOK_SECRET` | Serverda `webhook` va tasodifiy maxfiy kalit |
| `WEBAPP_URL` | Mini App manzili (standart: `https://DOMEN`) |

## Maxfiylik va hisobni o'chirish

- Maxfiylik siyosati: `/privacy` (matn: `apps/web/src/content/privacy.ts`; o'zgartirganda `PRIVACY_UPDATED`
  sanasini ham yangilang). Kirish oynasida siyosatga havola bor.
- Hisobni o'chirish: ilovada Kabinet → «Hisobni o'chirish», saytda `/me` va `/delete-account` (do'konlar
  so'raydigan havola). Hisob bilan birga mashinalar, so'rovlar, sharhlar, bizneslar, e'lonlar va rasmlar
  o'chadi; kelgusi navbat va ochiq buyurtmalar bekor bo'ladi, qism qoldig'i qaytadi, ikkinchi tomon xabar oladi.
- AI'ga mijozlarning ismi va telefoni yuborilmaydi.

## Telegram bot va Mini App

1. @BotFather → `/newbot` → token va username: Render'da `avgo-api` → Environment (`TELEGRAM_BOT_TOKEN`,
   `TELEGRAM_BOT_USERNAME`) → Save and deploy; o'z serverda `.env` ga, `TELEGRAM_MODE=webhook` va
   `TELEGRAM_WEBHOOK_SECRET` bilan, keyin `docker compose up -d`.
2. API ishga tushganda webhook'ni va bot menyusidagi «AVGO» (Mini App) tugmasini o'zi o'rnatadi. Domen hali bu
   serverga ulanmagan bo'lsa (yangi hosting), Telegram webhook'ni qabul qilmaydi: API 1, 2, 4, 8 va keyin har
   10 daqiqada qayta urinadi, domen ishlashi bilan bot o'zi ulanadi.
3. Bot orqali: kirish (sayt va ilovada «Telegram orqali kirish»), buyurtma, navbat va takliflar haqida
   xabarlar, Mini App. Telegram'da sayt avtomatik Mini App ko'rinishida ochiladi va foydalanuvchini taniydi.

## SMS (Eskiz.uz)

Eskiz'da ro'yxatdan o'ting, shartnoma tuzing va SMS shablonini tasdiqlating. Shablon matni `SMS_TEMPLATE`
bilan bir xil bo'lishi kerak (`{code}` o'rniga kod qo'yiladi). Tasdiqlanguncha foydalanuvchilar Telegram
orqali kira oladi.

Cheklovlar (SMS puli va begona raqamlarni kod bilan bosib tashlashdan himoya):

- bitta raqamga: 60 soniyada 1 ta, soatiga 5 ta, sutkasiga 10 ta kod;
- bitta IP manzildan: 10 daqiqada 10 ta so'rov;
- hamma raqamlarga birga: sutkasiga `SMS_DAILY_LIMIT` ta (standart 300). Bu chegaraga yetilsa, adminlarga
  Telegram'da xabar keladi; hujum bo'lmasa, limitni oshiring (Render'da Environment → Save and deploy, o'z serverda
  `.env` va `docker compose up -d`).

Bir vaqtda kelgan so'rovlar navbat bilan tekshiriladi. Kod so'rovlari (raqam va vaqt) 2 kundan keyin
bazadan o'chiriladi.

Do'kon tekshiruvchilari O'zbekiston raqamiga SMS ololmaydi, shuning uchun `REVIEW_PHONE` raqami SMS'siz,
doimiy `REVIEW_CODE` kodi bilan kiradi. Bitta raqam uchun cheklovlar unga ham amal qiladi (sutkasiga 10 ta kod,
har biriga 5 urinish), shuning uchun kodni topib bo'lmaydi; bu kodlar `SMS_DAILY_LIMIT` ga kirmaydi va
undan to'xtamaydi. Server noto'g'ri sozlamani (bittasi bo'sh, oson kod, admin raqami) qabul qilmaydi va ishga
tushmaydi: sababi loglarda (Render: `avgo-api` → Logs, eski versiya ishlashda davom etadi; o'z serverda
`docker compose logs api`).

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

Expo (React Native), bundle ID: `uz.avgo.app`. Qurish EAS orqali:

```bash
npm i -g eas-cli && eas login
cd apps/mobile && eas init                       # Expo loyihasini bog'laydi (bir marta)
eas build -p android --profile preview           # sinov uchun APK
eas build -p android --profile production        # Google Play uchun AAB
eas build -p ios --profile production            # App Store (Apple Developer hisobi kerak)
eas submit -p android                            # do'konga yuborish
```

`apps/mobile/eas.json` dagi `EXPO_PUBLIC_API_URL` va `EXPO_PUBLIC_WEB_URL` haqiqiy domen bo'lishi kerak.

### Ilovani saytda taklif qilish

`ANDROID_APP_URL` to'ldirilsa (Render'da `avgo-api` → Environment), sayt Android telefondan kirganlarga ilovani taklif qiladi: sahifa
tepasida banner (yopilsa 2 hafta chiqmaydi, Telegram Mini App ichida chiqmaydi) va `/download` sahifasi.

- Google Play'ga chiqquncha — APK: `eas build -p android --profile preview` → GitHub → Actions → **Publish APK**
  (Expo havolasi va versiya) → `ANDROID_APP_URL=https://github.com/ShamsQamar2016/AVGO/releases/latest/download/avgo.apk`
  (Render: Save and deploy; o'z serverda: `docker compose up -d`). `/download` sahifasi o'rnatish qadamlarini ko'rsatadi.
- Google Play'da chiqqach: `ANDROID_APP_URL=https://play.google.com/store/apps/details?id=uz.avgo.app`.
- APK saytda tarqatilgan bo'lsa, Google Play'ga birinchi yuklashda ilova imzolash kaliti (Play App Signing)
  EAS kaliti bilan bir xil qilinadi. Aks holda saytdan o'rnatganlar ilovani Play'dan yangilay olmaydi.

## Ishga tushirish rejasi

Birgalikda bajariladigan qadamlar (GitHub, server, domen, kalitlar, do'konlar): [docs/ishga-tushirish.md](docs/ishga-tushirish.md).

## Litsenziya

Barcha huquqlar himoyalangan: [LICENSE](LICENSE). Repozitoriy ochiq bo'lgani koddan foydalanishga ruxsat
bermaydi; nusxalash, o'zgartirish yoki ishga tushirish uchun egasining yozma ruxsati kerak.
