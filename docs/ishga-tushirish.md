# AVGO'ni ishga tushirish rejasi

Kod tayyor va sinovdan o'tgan. Quyidagi qadamlar sizning hisoblaringiz, to'lovlaringiz, hujjatlaringiz yoki
tasdig'ingizni talab qiladi. Har qadamda kim bajarishi yozilgan:

- **Siz** — faqat siz qila olasiz (hisob ochish, to'lov, hujjat);
- **Men** — Claude bajaradi;
- **Birga** — chatda bosqichma-bosqich birga qilamiz.

> **Muhim:** parol, token va API kalitlarni chatga yozmang. Ular faqat Render'dagi sozlamalarga (**Environment**)
> yoziladi (2-bosqichda birga qilamiz), o'z serverga ko'chgach — serverdagi `.env` fayliga. Bot nomi, Expo
> foydalanuvchi nomi va server IP manzilini yozish mumkin. Skrinshot yuborishdan oldin unda kalit yoki parol
> ko'rinmayotganini tekshiring.

## Umumiy ko'rinish

| Bosqich | Nima | Kim | Taxminiy vaqt |
|---|---|---|---|
| 0 | Qarorlar | Siz | bugun |
| 1 | Hisoblar va xaridlar (bir vaqtda) | Siz | 1–3 kun |
| 2 | Render'da sayt va server | Birga | 1–2 soat |
| 3 | Sinov rejimi: tanishlar, birinchi bizneslar | Birga | 1–2 hafta |
| 4 | Huquqiy: shaxsiy ma'lumotlar reyestri | Siz, men yordam beraman | 1-bosqich bilan bir vaqtda boshlanadi |
| 5 | Mobil ilova: Google Play | Birga | 3–4 hafta (14 kunlik yopiq sinov tufayli) |
| 6 | Ochiq ishga tushirish | Birga | 3- va 4-bosqichdan keyin |
| 7 | O'zbekistondagi o'z serverga ko'chish | Birga | mijozlar ko'paygach yoki 4-bosqich talab qilsa |

Eng uzun yo'l Google Play: akkauntni tasdiqlash, 14 kunlik yopiq sinov va ko'rib chiqish. Shuning uchun
Play akkauntini 1-bosqichdayoq ochamiz.

## 0. Qarorlar (Siz, bugun)

- [x] **Xizmat kimning nomidan ishlaydi:** mavjud MChJ nomidan. Shaxsiy ma'lumotlar reyestriga ariza, Eskiz
  shartnomasi va maxfiylik siyosatidagi xizmat egasi nomi shunga bog'liq (nomi va STIR 4-bosqichda kerak).
- [x] **Google Play akkaunt turi:** shaxsiy.
  - **shaxsiy** — tez ochiladi, lekin ilovani hammaga chiqarishdan oldin yopiq sinov shart: kamida 12 sinovchi
    14 kun uzluksiz qatnashadi, keyin production'ga ariza beriladi;
  - **tashkilot** — bu talab yo'q, lekin MChJ va D-U-N-S raqami kerak (bepul, olish bir necha hafta).
  - Tavsiya: MChJ va D-U-N-S tayyor bo'lmasa — shaxsiy akkaunt.
- [x] **Aloqa ma'lumotlari:** qo'llab-quvvatlash emaili va telefoni tanlandi; ular repozitoriyga emas, 2-bosqichda
  Render sozlamalariga (`SUPPORT_EMAIL`, `SUPPORT_PHONE`) yoziladi. Ular maxfiylik siyosati, hisobni o'chirish
  sahifasi va do'kon sahifasida ko'rinadi. Keyinchalik domen pochtasiga (`support@avgo.uz`) o'tish mumkin:
  bitta qiymatni o'zgartirish kifoya.
- [x] **Hosting:** hozircha [Render](https://render.com) (serverlar Germaniyada, Frankfurtda): tez ishga tushadi,
  server bilan shug'ullanish shart emas, oyiga taxminan $22–25. Mijozlar ko'paygach O'zbekistondagi o'z serverga
  ko'chamiz (7-bosqich; kod bunga tayyor).
  **Xavf:** «Shaxsga doir ma'lumotlar to'g'risida»gi Qonunning 27¹-moddasi fuqarolarning shaxsiy ma'lumotlarini
  O'zbekistondagi serverlarda saqlashni talab qiladi. Maxfiylik siyosatida saqlash joyi (Germaniya) ochiq yozilgan;
  tekshiruv yoki 4-bosqichdagi reyestr buni talab qilsa, ko'chishni tezlashtiramiz.

## 1. Hisoblar va xaridlar (Siz, bir vaqtda, 1–3 kun)

- [x] Domen `avgo.uz` — TuronCloud (my.tdc.uz) orqali olingan: avto-uzaytirish va WHOIS himoyasi yoqilgan.
- [ ] **GitHub:** Settings → Advanced Security (eski ko'rinishda Code security) → **Dependabot alerts** yonidagi
  Enable. Kutubxonalarda yangi zaiflik topilsa, GitHub pochtaga xabar beradi.
- [ ] **Render:** [dashboard.render.com/register](https://dashboard.render.com/register) → **GitHub** tugmasi bilan
  (repozitoriy turgan hisob bilan) ro'yxatdan o'ting. Render GitHub'dan ruxsat so'raganda **Only select
  repositories** → `AVGO` ni tanlang: Render yangi kodni o'zi oladi va GitHub tekshiruvlari (CI) o'tgandan keyingina
  yangilaydi. Keyin **Billing** → karta (pullik xizmatlar kartasiz yaratilmaydi). Ish maydoni (workspace) tarifi
  **Hobby** (bepul) qoladi: to'lov faqat xizmatlar uchun.
- [ ] **Telegram bot:** @BotFather → `/newbot` → nomi `AVGO` → username (oxiri `bot` bilan, masalan
  `avgo_uz_bot`). Token'ni saqlab qo'ying, chatga yozmang. Menga yuborasiz: **bot username**.
  Buyruqlar, «AVGO» menyu tugmasi va bot tavsifini server o'zi o'rnatadi. Bot rasmi: `/setuserpic` →
  `apps/mobile/assets/icon.png`.
- [ ] **Anthropic (AI):** platform.claude.com (avvalgi console.anthropic.com) → hisob → Billing'da karta →
  oylik xarajat limiti (spend limit) → API Keys → kalit yaratish. Kalitni chatga yozmang.
  O'zbekiston qo'llab-quvvatlanadigan davlatlar ro'yxatida bor.
- [ ] **Eskiz.uz (SMS):** ro'yxatdan o'tish, shartnoma (0-bosqichdagi YaTT yoki MChJ nomidan), balans, jo'natuvchi
  nomi (standart `4546`) va SMS shablonini tasdiqlatish. Shablon matni:

  ```text
  AVGO: tasdiqlash kodi {code}. Kodni hech kimga bermang.
  ```

  Eskiz kod o'rnini boshqacha belgilashni so'rasa, ayting: Render sozlamasidagi `SMS_TEMPLATE` ni shunga moslaymiz
  (ikkalasi aynan bir xil bo'lishi kerak). Shablon tasdiqlanguncha kirish Telegram orqali ishlaydi.
- [ ] **Google Play Console:** play.google.com/console → ro'yxatdan o'tish (bir martalik $25) → shaxsni
  tasdiqlash. Tasdiqlash bir necha kun olishi mumkin, shuning uchun hozir boshlang.
- [ ] **Sinovchilar (shaxsiy Play akkaunt uchun):** Android telefoni va Gmail'i bor kamida 12 kishi (oila,
  do'stlar, tanish ustalar). Zaxira bilan 15–20 kishi yig'ing: kimdir chiqib ketsa, 14 kun qaytadan boshlanmasin.
  Gmail manzillarini Play Console'ga o'zingiz kiritasiz, menga yuborish shart emas.
- [ ] **Expo** (expo.dev, bepul): hisob oching. Menga yuborasiz: **Expo foydalanuvchi nomi**.

## 2. Render'da sayt va server (Birga, 1–2 soat)

Kerak: Render hisobi (karta bilan), bot token va username, Anthropic kaliti (Eskiz keyin qo'shilsa ham bo'ladi).
Hamma narsani [render.yaml](../render.yaml) tasvirlaydi (Blueprint): Render uni o'qib baza va ikki xizmatni o'zi yaratadi.

- [ ] **Blueprint:** [shu havola](https://dashboard.render.com/blueprint/new?repo=https%3A%2F%2Fgithub.com%2FShamsQamar2016%2FAVGO)
  (yoki Render → **New** → **Blueprint** → `ShamsQamar2016/AVGO`). Blueprint nomi: `avgo`, tarmoq (branch): `main`.
  Render yaratiladigan uchta narsani ko'rsatadi: `avgo-db` (baza), `avgo-api` (server va bot), `avgo-web` (sayt).
- [ ] **Qiymatlar:** Render ularni bir marta so'raydi. Chatga emas, o'sha formaga o'zingiz yozasiz:

  | Kalit | Nima yoziladi |
  |---|---|
  | `TELEGRAM_BOT_TOKEN` | @BotFather bergan token |
  | `TELEGRAM_BOT_USERNAME` | bot nomi, `@` belgisisiz (masalan `avgo_uz_bot`) |
  | `ADMIN_PHONES` | admin telefoni, masalan `+998901234567`; bir nechta bo'lsa vergul bilan |
  | `SUPPORT_EMAIL`, `SUPPORT_PHONE` | 0-bosqichda tanlangan aloqa ma'lumotlari |
  | `ANTHROPIC_API_KEY` | Anthropic kaliti |
  | `ESKIZ_EMAIL`, `ESKIZ_PASSWORD` | hozircha **bo'sh**: Eskiz shartnomasidan keyin qo'shamiz, shungacha kirish Telegram orqali |

  Tayyor bo'lmaganini bo'sh qoldiring: keyin xizmatning **Environment** sahifasida qo'shiladi. `JWT_SECRET` va
  `TELEGRAM_WEBHOOK_SECRET` ni Render o'zi yaratadi, `DATABASE_URL` ni bazadan o'zi oladi.
- [ ] **Apply** → baza va ikki xizmat yaratiladi; birinchi yig'ish 10–15 daqiqa. Uchalasi yashil (**Available**,
  **Live**) bo'lgach Dashboard skrinshotini yuboring (Environment sahifasini emas: u yerda kalitlar ko'rinadi).
  Shu paytdan sayt `https://avgo-web.onrender.com` manzilida ochiladi.
- [ ] **Domen:** Render → `avgo-web` → **Settings** → **Custom Domains** → **Add Custom Domain** → `avgo.uz`.
  Render `www.avgo.uz` ni ham o'zi qo'shadi va kerakli DNS yozuvlarini ko'rsatadi. TuronCloud (my.tdc.uz) → domen →
  DNS boshqaruvi:
  - `A` yozuvi: nom `@` (yoki bo'sh) → `216.24.57.1` (Render ko'rsatgan IP bilan solishtiring);
  - `CNAME` yozuvi: nom `www` → Render ko'rsatgan nom (`avgo-web.onrender.com` ga o'xshash);
  - `avgo.uz` uchun boshqa `A` va hamma `AAAA` yozuvlari o'chiriladi.

  Keyin Render'da **Verify**. DNS bir necha daqiqadan bir necha soatgacha tarqaladi; HTTPS sertifikatini Render o'zi
  oladi. TuronCloud DNS sahifasining skrinshotini yuborsangiz, yozuvlarni birga tekshiramiz. Telegram bot domen
  ishlagach o'zi ulanadi: server 10 daqiqagacha kutib qayta urinadi.
- [ ] **Tekshiruv** (domen ishlagach):
  - `https://avgo.uz` ochiladi, `https://avgo.uz/health` `{"ok":true}` qaytaradi.
  - `https://avgo.uz/privacy` va `https://avgo.uz/delete-account` da aloqa ma'lumotlari to'g'ri.
  - Saytda «Telegram orqali kirish» → botda telefon raqamini ulashing → admin raqami bo'lsa `/admin` ochiladi.
  - Telegram'da botga `/start` → «AVGO» tugmasi Mini App'ni ochadi.
  - Sinov: biznes qo'shish → admin'da tasdiqlash → rasm bilan e'lon → boshqa hisobdan buyurtma va navbat.
- [ ] **Zaxira:** avgo-db → **Recovery**: Render pullik bazani oxirgi 3 kunning istalgan daqiqasiga tiklay oladi,
  qo'lda olingan nusxa (Export) esa 7 kun turadi. Ikkalasi ham maxfiylik siyosatidagi 30 kunlik va'dadan oshmaydi.
  Muhim o'zgarishdan oldin qo'lda nusxa olamiz.
- [ ] **Kuzatuv:** Render ishdan chiqqan xizmatni o'zi qayta ishga tushiradi va muvaffaqiyatsiz yangilanish haqida
  pochtaga yozadi (sozlamalardagi **Notifications** bo'limida pochta yoqilganini tekshiring). Loglar: xizmat →
  **Logs**. Tashqaridan kuzatuv (bepul [healthchecks.io](https://healthchecks.io)) o'z serverga ko'chganda
  qo'shiladi (`deploy/monitor.sh`).
- Yangilash o'zi bo'ladi: men `main` ga kod yuboraman → GitHub tekshiruvlari o'tadi → Render yangi versiyani yig'adi;
  u ishga tushmaguncha eskisi ishlab turadi. Sozlamani o'zgartirish: xizmat → **Environment** → qiymat → **Save and
  deploy**.
- Narx: ikki xizmat (~$7 dan) va baza (~$6 + 5 GB xotira ~$1,5) — oyiga taxminan $22. Hobby ish maydoniga oyiga 5 GB
  trafik va 500 daqiqa yig'ish kiradi, ortig'i alohida (trafik $0,15/GB): oyiga bir necha dollar qo'shilishi mumkin.
  Render → **Billing** da kuzatib boramiz.

## 3. Sinov rejimi (Birga, 1–2 hafta)

- [ ] Tanish servislar va do'konlar (birinchi 20–30 ta) sayt, Telegram yoki ilova orqali o'zlari biznes ochadi,
  siz admin panelda tasdiqlaysiz va birinchi xizmat va e'lonlarni joylashda yordam berasiz.
  Kamchiliklarni men tuzataman.
- [ ] Eskiz shabloni tasdiqlangach SMS orqali kirishni yoqamiz: Render → `avgo-api` → **Environment** →
  `ESKIZ_EMAIL` va `ESKIZ_PASSWORD` → **Save and deploy**, keyin o'z raqamingizda sinaymiz. Sutkasiga ko'pi bilan
  `SMS_DAILY_LIMIT` ta SMS ketadi (standart 300): Eskiz balansini shunga qarab to'ldiramiz, limitga yetilsa adminlarga
  Telegram'da xabar keladi.

## 4. Shaxsiy ma'lumotlar reyestri (Siz, men yordam beraman; ochiq ishga tushirishdan oldin)

- [ ] Qonunga ko'ra shaxsiy ma'lumotlar bazasining egasi uni **Shaxsga doir ma'lumotlar bazalari davlat
  reyestri**dan o'tkazadi: xabardor qilish tartibida, egasining arizasi bilan, pd.gov.uz tizimi orqali
  (Vazirlar Mahkamasining 2020-yil 8-fevraldagi 71-son qarori). Ariza 0-bosqichdagi YaTT yoki MChJ nomidan
  beriladi. Saytdagi joriy tartib yoki savollar bo'yicha skrinshot yuboring, arizani birga to'ldiramiz.
- [ ] Arizada baza qayerda turgani so'raladi. Hozir u Germaniyada (Render), Qonunning 27¹-moddasi esa O'zbekistonni
  talab qiladi, shuning uchun ariza qaytarilishi mumkin. Shunday bo'lsa, avval 7-bosqich (ko'chish), keyin ariza.
- [ ] Shundan keyin maxfiylik siyosatiga xizmat egasining nomi va STIR raqamini qo'shaman.

## 5. Mobil ilova (Birga, 3–4 hafta)

- [x] **Men:** do'kon materiallari tayyor — [play-store/README.md](play-store/README.md): ikonka 512×512, banner
  1024×500, 7 tadan skrinshot (o'zbekcha va ruscha), tavsiflar, «Data safety» va boshqa anketalar uchun javoblar.
- [ ] **Siz:** Google tekshiruvchilari uchun test kirishi: Render → `avgo-api` → **Environment** → ikkala qiymatni
  birga qo'shing: `REVIEW_PHONE` (o'zingizning, boshqa hech kim ishlatmaydigan raqam) va `REVIEW_CODE` (tasodifiy
  6 raqam) → **Save and deploy**. Bittasi bo'sh qolsa yoki kod oson bo'lsa, server ishga tushmaydi (eskisi ishlab
  turadi, sababi Logs'da). Bu raqamga SMS ketmaydi, kodi doim bir xil. Batafsil: play-store/README.md → «App access».
- [ ] **Birga:** Expo'ga ulanish (kalitni xavfsiz forma orqali so'rayman), `cd apps/mobile && eas init`.
- [ ] Sinov APK: `eas build -p android --profile preview` → telefoningizga o'rnatib tekshiramiz.
- [x] **Men:** sayt Android telefondan kirganlarga ilovani taklif qiladi (tepada banner va `/download` sahifasi).
  `ANDROID_APP_URL` bo'sh turguncha o'chiq.
- [ ] **Birga:** APK'ni saytda tarqatish (Google Play'ni kutmasdan): GitHub → Actions → **Publish APK** → Render →
  `avgo-api` → **Environment** → `ANDROID_APP_URL` =
  `https://github.com/ShamsQamar2016/AVGO/releases/latest/download/avgo.apk` → **Save and deploy**. Google Play'da
  chiqqach havolani Play sahifasiga almashtiramiz.
  Muhim: APK tarqatilgan bo'lsa, Play'ga birinchi yuklashda imzolash kalitini EAS kaliti bilan bir xil qilamiz,
  aks holda saytdan o'rnatganlar ilovani Play'dan yangilay olmaydi.
- [ ] Play Console'da ilova sahifasi: maxfiylik siyosati — `https://avgo.uz/privacy`; hisobni o'chirish —
  `https://avgo.uz/delete-account` (ilovada: Kabinet → «Hisobni o'chirish»). App access, kontent reytingi,
  maqsadli auditoriya va «Data safety» anketalarini play-store/README.md dagi javoblar bilan birga to'ldiramiz.
- [ ] `eas build -p android --profile production` → yopiq sinov (closed testing) treki → 12+ sinovchini taklif
  qilish → **14 kun** (sinovchilar ilovadan haqiqatan foydalansin).
- [ ] Production'ga ariza → Google ko'rib chiqadi (odatda bir necha kun) → hammaga chiqadi.
- [ ] **Apple Developer** ($99/yil, ixtiyoriy keyinroq): `eas build -p ios --profile production` → `eas submit -p ios`.

## 6. Ochiq ishga tushirish (Birga)

- [ ] 3-bosqichdagi kamchiliklar tuzatilgan va 4-bosqichdagi ariza berilgan bo'lsa, xizmatni hammaga e'lon qilamiz:
  Telegram kanal va guruhlar, tanish servislar va do'konlar; Google Play'da chiqqach — ilova havolasi.

## 7. O'zbekistondagi o'z serverga ko'chish (Birga, yarim kun)

Qachon: mijozlar ko'paygach (Render qimmatlashadi), reyestr (4-bosqich) yoki tekshiruv talab qilsa.

- [ ] **Siz:** O'zbekistondagi data-markazda VPS: Ubuntu 24.04, 2 vCPU, 2–4 GB RAM, 40 GB SSD, ochiq IPv4, oylik
  to'lov. Tarif tanlashda ikkilansangiz, tariflar skrinshotini yuboring. Menga yuborasiz: **server IP manzili**
  (root parolini chatga yozmang).
- [ ] **Birga:** serverni tayyorlash (`deploy/setup-server.sh`: Docker, firewall, xavfsizlik yangilanishlari, har
  kuni zaxira, har 5 daqiqada kuzatuv), Render'dagi qiymatlarni `.env` ga ko'chirish (`JWT_SECRET` ham, aks holda
  hamma qayta kiradi) va `UPLOAD_STORAGE=db`.
- [ ] **Birga, ko'chish kuni:** Render'dagi bazaning nusxasini serverga tiklash, DNS'da `avgo.uz` va `www` ni
  server IP'siga o'tkazish, maxfiylik siyosatida saqlash joyini O'zbekistonga qaytarish, zaxira va kuzatuvni
  (Healthchecks.io) sozlash.
- [ ] Hammasi ishlagach Render'dagi xizmatlar va baza o'chiriladi (oxirgi nusxa saqlab qo'yiladi).

Batafsil: README → «O'z serverga joylash» va «Render'dan ko'chish».

## 8. Keyingi bosqichda (ixtiyoriy)

- Foydalanish shartlari (oferta): buyurtma, navbat va e'lonlar qoidalari.
- Biznes egalari uchun qisqa video-qo'llanma.
- Analitika (masalan Yandex Metrica) va xatolar monitoringi: qo'shilsa, maxfiylik siyosatiga ham yozamiz.
- Push-bildirishnomalar mobil ilovada (Expo Notifications).
- O'z serverga ko'chgach: zaxiralarning shifrlangan nusxasini O'zbekistondagi boshqa serverga yoki provayderning
  alohida xotirasiga ham yuborish (muddati yana 30 kundan oshmasin).
- Repozitoriyni yopish: Settings → General → Danger Zone → Change visibility → Private. Render GitHub ilovasi
  orqali ulangani uchun u ishlashda davom etadi; o'z serverda esa `git pull` uchun GitHub'ga kirish (deploy key)
  kerak bo'ladi, buni birga sozlaymiz.

## Bajarilgan

- [x] Repozitoriy: [github.com/ShamsQamar2016/AVGO](https://github.com/ShamsQamar2016/AVGO), kod `main` tarmog'ida.
  Hozircha **ochiq (public)**: maxfiy kalitlar kodda yo'q, ular faqat Render sozlamalarida (o'z serverda `.env`
  faylida) turadi; tarix ham tekshirilgan. Kod litsenziyasi: barcha huquqlar himoyalangan ([LICENSE](../LICENSE)).
- [x] Har push'da GitHub Actions (CI) turlarni, ESLint'ni, testlarni, kutubxonalardagi ma'lum zaifliklarni va Docker
  yig'ilishini tekshiradi; dushanba kunlari ham o'zi ishlaydi. Natija: repozitoriydagi **Actions** bo'limi.
- [x] Domen `avgo.uz`.
- [x] Google Play uchun: tekshiruvchilarga SMS'siz test kirishi (`REVIEW_PHONE`, `REVIEW_CODE`) va ilovaning
  keraksiz «boshqa ilovalar ustida chiqish» ruxsati o'chirildi.
- [x] Render'ga tayyorlandi: [render.yaml](../render.yaml) (baza va ikki xizmat, Frankfurt), rasmlar bazada
  (Render diski har yangilanishda tozalanadi), sayt API'ga Render'ning ichki tarmog'i orqali ulanadi, so'rovlar
  cheklovi tashrif buyuruvchini Render bergan manzildan taniydi, bot domen ishlagach o'zi ulanadi, maxfiylik
  siyosatida saqlash joyi (Germaniya) yozildi. Render'ga o'xshash sharoitda sinab ko'rildi.
