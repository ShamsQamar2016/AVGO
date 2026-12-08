# AVGO'ni ishga tushirish: birgalikda bajariladigan qadamlar

Kod tayyor va sinovdan o'tgan. Quyidagilar sizning hisoblaringiz, to'lovlaringiz yoki tasdig'ingizni
talab qiladi, shuning uchun ularni birga bajaramiz. Tartib muhim: har qadam keyingisiga kerak bo'ladi.

## 1. GitHub repozitoriy

- [x] Repozitoriy: [github.com/ShamsQamar2016/AVGO](https://github.com/ShamsQamar2016/AVGO), kod `main` tarmog'ida.
- [ ] Repozitoriy hozir **public**: kodni hamma ko'ra oladi (maxfiy kalitlar kodda yo'q, ular faqat serverdagi
  `.env` faylida turadi). Yopiq qilish uchun: Settings → General → Danger Zone → Change visibility → Private.
  Yopiq repozitoriyni serverga olishda GitHub'ga kirish kerak bo'ladi (`gh auth login` yoki deploy key).

## 2. Domen

- [ ] Domen tanlash va sotib olish (masalan `avgo.uz`; band bo'lsa — muqobil variant).
- [ ] DNS: `A` yozuvi `avgo.uz` → server IP, `A` yozuvi `www.avgo.uz` → server IP.
- [ ] Domen boshqacha bo'lsa: `.env` dagi `DOMAIN` va `apps/mobile/eas.json` dagi manzillarni almashtiramiz.

## 3. Server

- [ ] VPS: Ubuntu 24.04, 2 vCPU, 4 GB RAM, 40 GB SSD (O'zbekistondagi yoki yaqin data-markaz).
- [ ] Docker o'rnatish: `curl -fsSL https://get.docker.com | sh`.
- [ ] 80 va 443 portlar ochiq bo'lsin (22 — faqat SSH uchun).
- [ ] Kodni serverga olish va `.env` ni to'ldirish (`cp .env.example .env`).
  Maxfiy qiymatlar: `openssl rand -hex 32` (JWT_SECRET), `openssl rand -hex 24` (POSTGRES_PASSWORD,
  TELEGRAM_WEBHOOK_SECRET).

## 4. Kalitlar va hisoblar

- [ ] **Anthropic (Claude)**: console.anthropic.com → hisob → to'lov usuli → API Keys → kalit
  `ANTHROPIC_API_KEY` ga. Oylik xarajat limitini (spend limit) qo'yish tavsiya etiladi.
- [ ] **Telegram bot**: @BotFather → `/newbot` → nomi «AVGO», username (masalan `avgo_uz_bot`) →
  token `TELEGRAM_BOT_TOKEN` ga, username `TELEGRAM_BOT_USERNAME` ga. Bot rasmi uchun
  `apps/mobile/assets/icon.png` (`/setuserpic`), tavsif uchun `/setdescription`.
- [ ] **Eskiz.uz (SMS)**: ro'yxatdan o'tish, shartnoma, jo'natuvchi nomi, SMS shablonini tasdiqlatish.
  Shablon matni `.env` dagi `SMS_TEMPLATE` bilan aynan bir xil bo'lishi kerak. Tayyor bo'lgach
  `SMS_PROVIDER=eskiz` qilamiz. Ungacha kirish Telegram orqali ishlaydi (kodlar faqat API logiga
  yoziladi); `SMS_DEV_MODE` doim `false` qoladi.
- [ ] **Admin telefon(lar)i**: `ADMIN_PHONES` ga yozamiz.

## 5. Ishga tushirish va tekshiruv

- [ ] `docker compose up -d --build`
- [ ] `https://avgo.uz` ochiladi, `https://avgo.uz/api/v1/meta` javob beradi.
- [ ] Admin telefoni bilan kirish → `/admin` ochiladi.
- [ ] Telegram'da botga `/start` → «AVGO» tugmasi Mini App'ni ochadi.
- [ ] Sinov: biznes qo'shish → admin'da tasdiqlash → rasmdan e'lon → boshqa hisobdan buyurtma va navbat.
- [ ] Zaxira nusxalar uchun cron (har kuni baza va rasmlar; buyruqlar README'da).

## 6. Mobil ilova do'konlarga

- [ ] **Expo** hisobi (bepul) → `eas login` → `cd apps/mobile && eas init`.
- [ ] Sinov APK: `eas build -p android --profile preview` → telefonga o'rnatib tekshiramiz.
- [ ] **Google Play Console** (bir martalik $25): ilova sahifasi, skrinshotlar, maxfiylik siyosati havolasi →
  `eas build -p android --profile production` → `eas submit -p android`.
- [ ] **Apple Developer** ($99/yil, ixtiyoriy keyinroq): `eas build -p ios --profile production` →
  `eas submit -p ios`.

## 7. Keyingi bosqichda (ixtiyoriy)

- Biznes egalari uchun qisqa video-qo'llanma va birinchi 20–30 servis/do'konni qo'lda qo'shish.
- Analitika (masalan Yandex Metrica) va xatolar monitoringi.
- Push-bildirishnomalar mobil ilovada (Expo Notifications).
