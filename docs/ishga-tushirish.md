# AVGO'ni ishga tushirish: birgalikda bajariladigan qadamlar

Kod tayyor va sinovdan o'tgan. Quyidagilar sizning hisoblaringiz, to'lovlaringiz yoki tasdig'ingizni
talab qiladi, shuning uchun ularni birga bajaramiz. Tartib muhim: har qadam keyingisiga kerak bo'ladi.

## 1. GitHub repozitoriy

- [x] Repozitoriy: [github.com/ShamsQamar2016/AVGO](https://github.com/ShamsQamar2016/AVGO), kod `main` tarmog'ida.
- [x] Repozitoriy hozircha **ochiq (public)** qoladi: kodni hamma ko'ra oladi. Maxfiy kalitlar kodda yo'q, ular
  faqat serverdagi `.env` faylida turadi; tarix ham tekshirilgan. Ochiq bo'lgani uchun server kodni
  parolsiz oladi.
- [x] Har push'da GitHub Actions (CI) turlarni, ESLint'ni, testlarni, kutubxonalardagi ma'lum zaifliklarni va Docker
  yig'ilishini tekshiradi; dushanba kunlari ham o'zi ishlaydi. Natija: repozitoriydagi **Actions** bo'limi.
- [ ] Settings → Advanced Security (eski ko'rinishda Code security) → **Dependabot alerts** yonidagi Enable: kutubxonalarda yangi zaiflik topilsa,
  GitHub pochtaga xabar beradi.
- [ ] Keyinchalik yopmoqchi bo'lsangiz: Settings → General → Danger Zone → Change visibility → Private.
  Shundan keyin server `git pull` uchun GitHub'ga kirishi kerak bo'ladi (deploy key), buni birga sozlaymiz.

## 2. Domen

- [x] `avgo.uz` — TuronCloud (my.tdc.uz) orqali sotib olindi: avto-uzaytirish va WHOIS himoyasi yoqilgan,
  NS-serverlar provayderniki.
- [ ] Server IP ma'lum bo'lgach, TuronCloud'ning DNS-hostingida ikkita `A` yozuvi: `avgo.uz` → server IP va
  `www.avgo.uz` → server IP. Yozuvlar bir necha daqiqadan bir necha soatgacha tarqaladi; HTTPS sertifikati
  shundan keyin o'zi olinadi.

## 3. Server

- [ ] VPS **O'zbekistondagi data-markazda** bo'lishi shart: «Shaxsga doir ma'lumotlar to'g'risida»gi Qonunga
  ko'ra fuqarolarning shaxsiy ma'lumotlari O'zbekiston hududidagi serverlarda saqlanadi (maxfiylik
  siyosatida ham shunday yozilgan). Tavsiya: Ubuntu 24.04, 2 vCPU, 4 GB RAM, 40 GB SSD, ochiq IPv4.
- [ ] Aloqa uchun email va telefon tayyorlab qo'ying: ular maxfiylik siyosati va hisobni o'chirish
  sahifasida ko'rinadi, do'konlar ham aloqa manzilini so'raydi. `support@avgo.uz` kabi manzil uchun domen
  pochtasi kerak (TuronCloud pochta xizmati yoki Yandex 360); bo'lmasa mavjud pochtangizni yozamiz.
- [ ] Serverga SSH orqali kirib, uchta buyruq:

  ```bash
  apt install -y git
  git clone https://github.com/ShamsQamar2016/AVGO.git /opt/avgo
  sudo bash /opt/avgo/deploy/setup-server.sh
  ```

  Skript domen, admin telefoni va aloqa ma'lumotlarini so'raydi, qolganini o'zi qiladi: Toshkent vaqti,
  Docker, firewall (faqat SSH, HTTP, HTTPS), avtomatik xavfsizlik yangilanishlari (kerak bo'lsa server
  tunda 04:30 da qayta yuklanadi), swap, tasodifiy maxfiy kalitlar bilan `.env`, har kuni 03:30 da zaxira
  nusxa va saytni ishga tushirish. Qayta ishga tushirish xavfsiz: bor sozlamalarga tegmaydi.
- [ ] Zaxiralar `/var/backups/avgo` da 14 kun saqlanadi. Maxfiylik siyosatida o'chirilgan ma'lumot
  zaxiradan 30 kun ichida yo'qolishi va'da qilingan, shuning uchun muddat 30 kundan oshmaydi (skript bunga
  yo'l qo'ymaydi). Provayderda server zaxirasi (snapshot) xizmati bo'lsa, uni ham yoqamiz: server butunlay
  ishdan chiqsa ham nusxa qoladi. U yerda ham muddat 30 kundan oshmasin.
- [ ] Yangilash (GitHub'dagi oxirgi kod): `sudo bash /opt/avgo/deploy/update.sh`.

## 4. Shaxsiy ma'lumotlar bazasini ro'yxatdan o'tkazish

- [ ] Qonunga ko'ra shaxsiy ma'lumotlar bazasining egasi uni ishlatishdan oldin **Shaxsga doir ma'lumotlar
  bazalari davlat reyestri**dan o'tkazadi (Vazirlar Mahkamasining 2020-yil 8-fevraldagi 71-son qarori bilan
  tasdiqlangan Nizom; ariza Personallashtirish markaziga beriladi). Ariza YaTT yoki MChJ nomidan beriladi.
  Joriy tartib va onlayn ariza sahifasini birga tekshiramiz.
- [ ] Shundan keyin maxfiylik siyosatiga xizmat egasining nomi va STIR raqamini qo'shamiz.

## 5. Kalitlar va hisoblar

- [ ] **Anthropic (Claude)**: console.anthropic.com → hisob → to'lov usuli → API Keys → kalit
  `ANTHROPIC_API_KEY` ga. Oylik xarajat limitini (spend limit) qo'yish tavsiya etiladi.
- [ ] **Telegram bot**: @BotFather → `/newbot` → nomi «AVGO», username (masalan `avgo_uz_bot`) →
  token `TELEGRAM_BOT_TOKEN` ga, username `TELEGRAM_BOT_USERNAME` ga. Bot rasmi uchun
  `apps/mobile/assets/icon.png` (`/setuserpic`), tavsif uchun `/setdescription`.
- [ ] **Eskiz.uz (SMS)**: ro'yxatdan o'tish, shartnoma, jo'natuvchi nomi, SMS shablonini tasdiqlatish.
  Shablon matni `.env` dagi `SMS_TEMPLATE` bilan aynan bir xil bo'lishi kerak. Tayyor bo'lgach
  `SMS_PROVIDER=eskiz` qilamiz. Ungacha kirish Telegram orqali ishlaydi (kodlar faqat API logiga
  yoziladi); `SMS_DEV_MODE` doim `false` qoladi. Sutkasiga ko'pi bilan `SMS_DAILY_LIMIT` ta SMS ketadi
  (standart 300): Eskiz balansini shunga qarab to'ldiramiz, limitga yetilsa adminlarga Telegram'da
  xabar keladi.
- [ ] Kalitlarni serverdagi `.env` ga yozamiz (`nano /opt/avgo/.env`), keyin `cd /opt/avgo && docker compose up -d`.
  Qo'shimcha admin telefonlari ham shu yerda: `ADMIN_PHONES` ga vergul bilan.

## 6. Ishga tushirish va tekshiruv

- [ ] `https://avgo.uz` ochiladi, `https://avgo.uz/api/v1/meta` javob beradi.
- [ ] `https://avgo.uz/privacy` va `https://avgo.uz/delete-account` da aloqa ma'lumotlari to'g'ri.
- [ ] Admin telefoni bilan kirish → `/admin` ochiladi.
- [ ] Telegram'da botga `/start` → «AVGO» tugmasi Mini App'ni ochadi.
- [ ] Sinov: biznes qo'shish → admin'da tasdiqlash → rasmdan e'lon → boshqa hisobdan buyurtma va navbat.
- [ ] Zaxira: `sudo bash /opt/avgo/deploy/backup.sh` qo'lda bir marta. Hali haqiqiy foydalanuvchilar yo'qligida
  tiklashni ham sinab ko'ramiz: `sudo bash /opt/avgo/deploy/restore.sh` (kunlar ro'yxati) →
  `sudo bash /opt/avgo/deploy/restore.sh KUN`.
- [ ] **Kuzatuv** (bepul [healthchecks.io](https://healthchecks.io)): hisob ochamiz → Integrations →
  Telegram'ni ulaymiz → ikkita tekshiruv: «AVGO sayt» (Period 5 minutes, Grace 10 minutes) va «AVGO zaxira»
  (Period 1 day, Grace 2 hours). Ularning ping manzillari `.env` dagi `MONITOR_PING_URL` va
  `BACKUP_PING_URL` ga, keyin `sudo bash /opt/avgo/deploy/monitor.sh` «Hammasi joyida» deydi va
  Healthchecks'da tekshiruv yashil bo'ladi. Shundan keyin sayt ishlamay qolsa, disk to'lsa yoki tungi zaxira
  bo'lmasa, Telegram'ga xabar keladi.

## 7. Mobil ilova do'konlarga

- [ ] **Expo** hisobi (bepul) → `eas login` → `cd apps/mobile && eas init`.
- [ ] Sinov APK: `eas build -p android --profile preview` → telefonga o'rnatib tekshiramiz.
- [ ] **Google Play Console** (bir martalik $25). Akkaunt turi muhim:
  - **shaxsiy** akkauntda ilovani hammaga chiqarishdan oldin yopiq sinov shart: kamida 12 sinovchi 14 kun
    uzluksiz qatnashadi, keyin production'ga ariza beriladi. Shuning uchun akkauntni erta ochamiz va
    sinovchilarni (oila, do'stlar, tanish ustalar) oldindan yig'amiz;
  - **tashkilot** akkauntida bu talab yo'q, lekin MChJ va D-U-N-S raqami kerak (bepul, olish bir necha
    hafta).
- [ ] Do'kon sahifasi: maxfiylik siyosati — `https://avgo.uz/privacy`; hisobni o'chirish —
  `https://avgo.uz/delete-account` (ilovada: Kabinet → «Hisobni o'chirish»). «Data safety» anketasini
  maxfiylik siyosati asosida birga to'ldiramiz.
- [ ] `eas build -p android --profile production` → `eas submit -p android`.
- [ ] **Apple Developer** ($99/yil, ixtiyoriy keyinroq): `eas build -p ios --profile production` →
  `eas submit -p ios`.

## 8. Keyingi bosqichda (ixtiyoriy)

- Foydalanish shartlari (oferta): buyurtma, navbat va e'lonlar qoidalari.
- Biznes egalari uchun qisqa video-qo'llanma va birinchi 20–30 servis/do'konni qo'lda qo'shish.
- Analitika (masalan Yandex Metrica) va xatolar monitoringi: qo'shilsa, maxfiylik siyosatiga ham yozamiz.
- Push-bildirishnomalar mobil ilovada (Expo Notifications).
- Foydalanuvchilar ko'paygach: zaxiralarning shifrlangan nusxasini O'zbekistondagi boshqa serverga yoki
  provayderning alohida xotirasiga ham yuborish (muddati yana 30 kundan oshmasin).
