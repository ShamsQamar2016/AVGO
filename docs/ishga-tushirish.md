# AVGO'ni ishga tushirish rejasi

Kod tayyor va sinovdan o'tgan. Quyidagi qadamlar sizning hisoblaringiz, to'lovlaringiz, hujjatlaringiz yoki
tasdig'ingizni talab qiladi. Har qadamda kim bajarishi yozilgan:

- **Siz** — faqat siz qila olasiz (hisob ochish, to'lov, hujjat);
- **Men** — Claude bajaradi;
- **Birga** — chatda bosqichma-bosqich birga qilamiz.

> **Muhim:** parol, token va API kalitlarni chatga yozmang. Ular faqat serverdagi `.env` fayliga yoziladi
> (2-bosqichda birga qilamiz). Server IP manzili, bot nomi, Expo foydalanuvchi nomini yozish mumkin.

## Umumiy ko'rinish

| Bosqich | Nima | Kim | Taxminiy vaqt |
|---|---|---|---|
| 0 | Qarorlar | Siz | bugun |
| 1 | Hisoblar va xaridlar (bir vaqtda) | Siz | 1–3 kun |
| 2 | Server va sayt | Birga | 1–2 soat |
| 3 | Sinov rejimi: tanishlar, birinchi bizneslar | Birga | 1–2 hafta |
| 4 | Huquqiy: shaxsiy ma'lumotlar reyestri | Siz, men yordam beraman | 1-bosqich bilan bir vaqtda boshlanadi |
| 5 | Mobil ilova: Google Play | Birga | 3–4 hafta (14 kunlik yopiq sinov tufayli) |
| 6 | Ochiq ishga tushirish | Birga | 3- va 4-bosqichdan keyin |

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
  serverdagi `.env` ga (`SUPPORT_EMAIL`, `SUPPORT_PHONE`) yoziladi. Ular maxfiylik siyosati, hisobni o'chirish
  sahifasi va do'kon sahifasida ko'rinadi. Keyinchalik domen pochtasiga (`support@avgo.uz`) o'tish mumkin:
  `.env` dagi bitta qatorni o'zgartirish kifoya.

## 1. Hisoblar va xaridlar (Siz, bir vaqtda, 1–3 kun)

- [x] Domen `avgo.uz` — TuronCloud (my.tdc.uz) orqali olingan: avto-uzaytirish va WHOIS himoyasi yoqilgan.
- [ ] **GitHub:** Settings → Advanced Security (eski ko'rinishda Code security) → **Dependabot alerts** yonidagi
  Enable. Kutubxonalarda yangi zaiflik topilsa, GitHub pochtaga xabar beradi.
- [ ] **Server (VPS)** — **O'zbekistondagi data-markazda** bo'lishi shart: «Shaxsga doir ma'lumotlar
  to'g'risida»gi Qonunga ko'ra fuqarolarning shaxsiy ma'lumotlari O'zbekiston hududidagi serverlarda
  saqlanadi (maxfiylik siyosatida ham shunday yozilgan). Talab: Ubuntu 24.04, 2 vCPU, kamida 2 GB RAM
  (4 GB qulayroq; boshlashga 2 GB yetadi, mijozlar ko'paysa tarifni panelda oshiramiz), 40 GB SSD, ochiq IPv4,
  oylik to'lov. Tarif tanlashda ikkilansangiz, tariflar skrinshotini yuboring.
  Menga yuborasiz: **server IP manzili**. Root parolini chatga yozmang.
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

  Eskiz kod o'rnini boshqacha belgilashni so'rasa, ayting: serverdagi `SMS_TEMPLATE` ni shunga moslaymiz
  (ikkalasi aynan bir xil bo'lishi kerak). Shablon tasdiqlanguncha kirish Telegram orqali ishlaydi.
- [ ] **Google Play Console:** play.google.com/console → ro'yxatdan o'tish (bir martalik $25) → shaxsni
  tasdiqlash. Tasdiqlash bir necha kun olishi mumkin, shuning uchun hozir boshlang.
- [ ] **Sinovchilar (shaxsiy Play akkaunt uchun):** Android telefoni va Gmail'i bor kamida 12 kishi (oila,
  do'stlar, tanish ustalar). Zaxira bilan 15–20 kishi yig'ing: kimdir chiqib ketsa, 14 kun qaytadan boshlanmasin.
  Gmail manzillarini Play Console'ga o'zingiz kiritasiz, menga yuborish shart emas.
- [ ] **Expo** (expo.dev, bepul): hisob oching. Menga yuborasiz: **Expo foydalanuvchi nomi**.

## 2. Server va sayt (Birga, 1–2 soat)

Kerak: server IP, bot token, Anthropic kaliti (Eskiz keyin qo'shilsa ham bo'ladi).

- [ ] **DNS:** TuronCloud'ning DNS-hostingida ikkita `A` yozuvi: `avgo.uz` → server IP va `www.avgo.uz` → server IP.
  Yozuvlar bir necha daqiqadan bir necha soatgacha tarqaladi; HTTPS sertifikati shundan keyin o'zi olinadi.
- [ ] **Serverga kirish:** Windows'da PowerShell, Mac'da Terminal → `ssh root@SERVER_IP`. Keyin uchta buyruq:

  ```bash
  apt install -y git
  git clone https://github.com/ShamsQamar2016/AVGO.git /opt/avgo
  sudo bash /opt/avgo/deploy/setup-server.sh
  ```

  Skript domen, admin telefoni va aloqa ma'lumotlarini so'raydi, qolganini o'zi qiladi: Toshkent vaqti,
  Docker, firewall (faqat SSH, HTTP, HTTPS), avtomatik xavfsizlik yangilanishlari (kerak bo'lsa server
  tunda 04:30 da qayta yuklanadi), swap, tasodifiy maxfiy kalitlar bilan `.env`, har kuni 03:30 da zaxira
  nusxa, har 5 daqiqada kuzatuv va saytni ishga tushirish. Qayta ishga tushirish xavfsiz: bor sozlamalarga tegmaydi.
- [ ] **Kalitlar:** `nano /opt/avgo/.env` → `ANTHROPIC_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`
  (Eskiz tayyor bo'lgach: `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, `SMS_PROVIDER=eskiz`). Qo'shimcha admin telefonlari:
  `ADMIN_PHONES` ga vergul bilan. Keyin `cd /opt/avgo && docker compose up -d`.
  `SMS_DEV_MODE` doim `false` qoladi. Sutkasiga ko'pi bilan `SMS_DAILY_LIMIT` ta SMS ketadi (standart 300):
  Eskiz balansini shunga qarab to'ldiramiz, limitga yetilsa adminlarga Telegram'da xabar keladi.
- [ ] **Tekshiruv:**
  - `https://avgo.uz` ochiladi, `https://avgo.uz/health` `{"ok":true}` qaytaradi.
  - `https://avgo.uz/privacy` va `https://avgo.uz/delete-account` da aloqa ma'lumotlari to'g'ri.
  - Admin telefoni bilan kirish → `/admin` ochiladi.
  - Telegram'da botga `/start` → «AVGO» tugmasi Mini App'ni ochadi.
  - Sinov: biznes qo'shish → admin'da tasdiqlash → rasmdan e'lon → boshqa hisobdan buyurtma va navbat.
- [ ] **Zaxira:** `sudo bash /opt/avgo/deploy/backup.sh` qo'lda bir marta. Hali haqiqiy foydalanuvchilar yo'qligida
  tiklashni ham sinab ko'ramiz: `sudo bash /opt/avgo/deploy/restore.sh` (kunlar ro'yxati) →
  `sudo bash /opt/avgo/deploy/restore.sh KUN`.
  Zaxiralar `/var/backups/avgo` da 14 kun saqlanadi. Maxfiylik siyosatida o'chirilgan ma'lumot zaxiradan 30 kun
  ichida yo'qolishi va'da qilingan, shuning uchun muddat 30 kundan oshmaydi (skript bunga yo'l qo'ymaydi).
  Provayderda server zaxirasi (snapshot) xizmati bo'lsa, uni ham yoqamiz; u yerda ham muddat 30 kundan oshmasin.
- [ ] **Kuzatuv** (bepul [healthchecks.io](https://healthchecks.io)): hisob ochamiz → Integrations → Telegram'ni
  ulaymiz → ikkita tekshiruv: «AVGO sayt» (Period 5 minutes, Grace 10 minutes) va «AVGO zaxira» (Period 1 day,
  Grace 2 hours). Ularning ping manzillari `.env` dagi `MONITOR_PING_URL` va `BACKUP_PING_URL` ga, keyin
  `sudo bash /opt/avgo/deploy/monitor.sh` «Hammasi joyida» deydi va Healthchecks'da tekshiruv yashil bo'ladi.
  Shundan keyin sayt ishlamay qolsa, disk to'lsa yoki tungi zaxira bo'lmasa, Telegram'ga xabar keladi.
- Yangilash (GitHub'dagi oxirgi kod): `sudo bash /opt/avgo/deploy/update.sh`.

## 3. Sinov rejimi (Birga, 1–2 hafta)

- [ ] Tanish servislar va do'konlar (birinchi 20–30 ta) sayt, Telegram yoki ilova orqali o'zlari biznes ochadi,
  siz admin panelda tasdiqlaysiz va birinchi xizmat va e'lonlarni joylashda yordam berasiz.
  Kamchiliklarni men tuzataman.
- [ ] Eskiz shabloni tasdiqlangach SMS orqali kirishni yoqamiz va o'z raqamingizda sinaymiz.

## 4. Shaxsiy ma'lumotlar reyestri (Siz, men yordam beraman; ochiq ishga tushirishdan oldin)

- [ ] Qonunga ko'ra shaxsiy ma'lumotlar bazasining egasi uni **Shaxsga doir ma'lumotlar bazalari davlat
  reyestri**dan o'tkazadi: xabardor qilish tartibida, egasining arizasi bilan, pd.gov.uz tizimi orqali
  (Vazirlar Mahkamasining 2020-yil 8-fevraldagi 71-son qarori). Ariza 0-bosqichdagi YaTT yoki MChJ nomidan
  beriladi. Saytdagi joriy tartib yoki savollar bo'yicha skrinshot yuboring, arizani birga to'ldiramiz.
- [ ] Shundan keyin maxfiylik siyosatiga xizmat egasining nomi va STIR raqamini qo'shaman.

## 5. Mobil ilova (Birga, 3–4 hafta)

- [x] **Men:** do'kon materiallari tayyor — [play-store/README.md](play-store/README.md): ikonka 512×512, banner
  1024×500, 7 tadan skrinshot (o'zbekcha va ruscha), tavsiflar, «Data safety» va boshqa anketalar uchun javoblar.
- [ ] **Siz:** Google tekshiruvchilari uchun test kirishi: serverdagi `.env` ga `REVIEW_PHONE` (o'zingizning,
  boshqa hech kim ishlatmaydigan raqam) va `REVIEW_CODE` (tasodifiy 6 raqam), keyin `docker compose up -d`.
  Bu raqamga SMS ketmaydi, kodi doim bir xil. Batafsil: play-store/README.md → «App access».
- [ ] **Birga:** Expo'ga ulanish (kalitni xavfsiz forma orqali so'rayman), `cd apps/mobile && eas init`.
- [ ] Sinov APK: `eas build -p android --profile preview` → telefoningizga o'rnatib tekshiramiz.
- [x] **Men:** sayt Android telefondan kirganlarga ilovani taklif qiladi (tepada banner va `/download` sahifasi).
  `ANDROID_APP_URL` bo'sh turguncha o'chiq.
- [ ] **Birga:** APK'ni saytda tarqatish (Google Play'ni kutmasdan): GitHub → Actions → **Publish APK** → serverdagi
  `.env` ga `ANDROID_APP_URL=https://github.com/ShamsQamar2016/AVGO/releases/latest/download/avgo.apk` →
  `docker compose up -d`. Google Play'da chiqqach havolani Play sahifasiga almashtiramiz.
  Muhim: APK tarqatilgan bo'lsa, Play'ga birinchi yuklashda imzolash kalitini EAS kaliti bilan bir xil qilamiz,
  aks holda saytdan o'rnatganlar ilovani Play'dan yangilay olmaydi.
- [ ] Play Console'da ilova sahifasi: maxfiylik siyosati — `https://avgo.uz/privacy`; hisobni o'chirish —
  `https://avgo.uz/delete-account` (ilovada: Kabinet → «Hisobni o'chirish»). App access, kontent reytingi,
  maqsadli auditoriya va «Data safety» anketalarini play-store/README.md dagi javoblar bilan birga to'ldiramiz.
- [ ] `eas build -p android --profile production` → yopiq sinov (closed testing) treki → 12+ sinovchini taklif
  qilish → **14 kun** (sinovchilar ilovadan haqiqatan foydalansin).
- [ ] Production'ga ariza → Google ko'rib chiqadi (odatda bir necha kun) → hammaga chiqadi.
- [ ] **Apple Developer** ($99/yil, ixtiyoriy keyinroq): `eas build -p ios --profile production` → `eas submit -p ios`.

## 6. Keyingi bosqichda (ixtiyoriy)

- Foydalanish shartlari (oferta): buyurtma, navbat va e'lonlar qoidalari.
- Biznes egalari uchun qisqa video-qo'llanma.
- Analitika (masalan Yandex Metrica) va xatolar monitoringi: qo'shilsa, maxfiylik siyosatiga ham yozamiz.
- Push-bildirishnomalar mobil ilovada (Expo Notifications).
- Foydalanuvchilar ko'paygach: zaxiralarning shifrlangan nusxasini O'zbekistondagi boshqa serverga yoki
  provayderning alohida xotirasiga ham yuborish (muddati yana 30 kundan oshmasin).
- Repozitoriyni yopish: Settings → General → Danger Zone → Change visibility → Private. Shundan keyin server
  `git pull` uchun GitHub'ga kirishi kerak bo'ladi (deploy key), buni birga sozlaymiz.

## Bajarilgan

- [x] Repozitoriy: [github.com/ShamsQamar2016/AVGO](https://github.com/ShamsQamar2016/AVGO), kod `main` tarmog'ida.
  Hozircha **ochiq (public)**: maxfiy kalitlar kodda yo'q, ular faqat serverdagi `.env` faylida turadi; tarix
  ham tekshirilgan. Ochiq bo'lgani uchun server kodni parolsiz oladi. Kod litsenziyasi: barcha huquqlar
  himoyalangan ([LICENSE](../LICENSE)).
- [x] Har push'da GitHub Actions (CI) turlarni, ESLint'ni, testlarni, kutubxonalardagi ma'lum zaifliklarni va Docker
  yig'ilishini tekshiradi; dushanba kunlari ham o'zi ishlaydi. Natija: repozitoriydagi **Actions** bo'limi.
- [x] Domen `avgo.uz`.
- [x] Google Play uchun: tekshiruvchilarga SMS'siz test kirishi (`REVIEW_PHONE`, `REVIEW_CODE`) va ilovaning
  keraksiz «boshqa ilovalar ustida chiqish» ruxsati o'chirildi.
