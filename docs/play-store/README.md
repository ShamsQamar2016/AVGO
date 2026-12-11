# Google Play materiallari

AVGO'ni Google Play'ga joylash uchun kerakli hamma narsa shu papkada: rasmlar, matnlar va Play Console
shakllariga javoblar. Ishlar tartibi [ishga-tushirish.md](../ishga-tushirish.md) faylining 5-bosqichida.

## Fayllar

| Fayl | Play Console'da qayerga | O'lchami |
|---|---|---|
| `icon-512.png` | Store listing → App icon | 512×512, PNG (32-bit, alpha bilan) |
| `feature-graphic-uz.png`, `feature-graphic-ru.png` | Store listing → Feature graphic | 1024×500, PNG (alpha'siz) |
| `screenshots/uz/*.jpg`, `screenshots/ru/*.jpg` | Store listing → Phone screenshots, 01 dan 07 gacha tartib bilan | 1080×1920, JPEG |

Rasmlar mobil ilovaning o'zidan, demo ma'lumotlar bilan olingan. Ilova ko'rinishi sezilarli o'zgarsa, ularni
yangilash kerak: Google rasmlar ilovani to'g'ri ko'rsatishini talab qiladi.

## Asosiy ma'lumotlar

| Maydon | Qiymat |
|---|---|
| App or game | App |
| Free or paid | Free. Bepul ilovani keyinchalik pullik qilib bo'lmaydi. |
| Category | Auto & Vehicles |
| Contact email | `.env` dagi `SUPPORT_EMAIL` bilan bir xil |
| Phone | Ixtiyoriy: `SUPPORT_PHONE` |
| Website | https://avgo.uz |
| Privacy policy | https://avgo.uz/privacy |
| Delete account URL | https://avgo.uz/delete-account |
| Ads | No, my app does not contain ads |
| Countries | Uzbekistan (keyin boshqa davlatlar qo'shilishi mumkin) |

## Tavsif tili

Play Console'da Store listing → **Manage translations** ro'yxatida o'zbek tili bor-yo'qligini tekshiring. Buni
bu yerdan tekshirib bo'lmadi; bitta dasturchining yozishicha, o'zbek tili ro'yxatda yo'q.

- **O'zbek tili bo'lsa:** asosiy til o'zbekcha, qo'shimcha til rus (ru-RU). Har bir tilga o'z matni, banneri
  va rasmlarini qo'ying.
- **O'zbek tili bo'lmasa:** asosiy til rus (ru-RU). Nom va qisqa tavsif ruscha bo'ladi, to'liq tavsifga
  pastdagi ikki tilli matnni qo'ying. Ilova o'zbekcha ochiladi va foydalanuvchilarning ko'pchiligi o'zbek
  tilida gaplashadi, shuning uchun o'zbekcha banner va rasmlarni tavsiya qilaman. Ruscha to'plam ham tayyor.

## O'zbekcha matn

Nomi (30 belgigacha):

```text
AVGO: avtoservis, ehtiyot qism
```

Qisqa tavsif (80 belgigacha):

```text
Servisga onlayn yoziling, ehtiyot qism toping, AI yordamchidan maslahat oling
```

To'liq tavsif (4000 belgigacha):

```text
AVGO — avtoservislar, ehtiyot qismlar va ustalarni bir joyga jamlagan ilova. Mashinangizga kerakli servisni toping, navbatga yoziling va ehtiyot qism buyurtma qiling.

Avtoservislar
• Yaqin atrofdagi servislar: masofa, reyting, sharhlar, ish vaqti va narxlar
• Xizmat bo'yicha qidiruv: moy almashtirish, shinomontaj, kompyuter diagnostikasi, avtomoyka va boshqalar
• Onlayn navbat: xizmat, kun va vaqtni tanlaysiz, servis tasdiqlaydi
• Navbatlaringiz bir joyda, kerak bo'lsa bekor qilasiz

Ehtiyot qismlar
• Yangi va ishlatilgan ehtiyot qismlar e'lonlari
• «Mening mashinamga» filtri: faqat mashinangizga mos qismlar
• Buyurtma: yetkazib berish yoki olib ketish

So'rov qoldiring
Kerakli qismni topa olmadingizmi? Rasm va izoh bilan so'rov qoldiring: sotuvchilar narx taklif qiladi, siz ma'qulini tanlaysiz.

AI yordamchi
• Nosozlikni tasvirlang va ehtimoliy sabablari haqida maslahat oling
• Ehtiyot qismni rasmidan aniqlang
• Savolingizga mos servis va qismlarni toping

Biznes uchun
Servis egalari va sotuvchilar uchun kabinet: e'lonlar, buyurtmalar, navbatlar, ko'rishlar soni va sharhlar. Qismni rasmga olasiz, e'lonni AI to'ldiradi.

Qulayliklar
• O'zbek (lotin va kirill) va rus tillari
• Telefon raqami yoki Telegram orqali kirish
• Bildirishnomalar ilovada va Telegram'da
```

## Ruscha matn (ru-RU)

Nomi:

```text
AVGO: автосервис и запчасти
```

Qisqa tavsif:

```text
Онлайн-запись в автосервис, поиск запчастей и советы AI помощника
```

To'liq tavsif:

```text
AVGO — приложение, которое объединяет автосервисы, запчасти и мастеров. Найдите сервис для своей машины, запишитесь онлайн и закажите запчасти.

Автосервисы
• Сервисы поблизости: расстояние, рейтинг, отзывы, часы работы и цены
• Поиск по услуге: замена масла, шиномонтаж, компьютерная диагностика, автомойка и другие
• Онлайн-запись: вы выбираете услугу, день и время, сервис подтверждает
• Все записи в одном месте, при необходимости их можно отменить

Запчасти
• Объявления о новых и б/у запчастях
• Фильтр «Для моей машины»: только подходящие запчасти
• Заказ с доставкой или самовывозом

Оставьте запрос
Не нашли нужную запчасть? Оставьте запрос с фото и описанием: продавцы предложат цену, а вы выберете подходящее предложение.

AI помощник
• Опишите неисправность и получите совет о возможных причинах
• Определите запчасть по фото
• Найдите сервисы и запчасти по своему вопросу

Для бизнеса
Кабинет для владельцев сервисов и продавцов: объявления, заказы, записи, просмотры и отзывы. Сфотографируйте деталь, и AI заполнит объявление.

Удобство
• Узбекский (латиница и кириллица) и русский языки
• Вход по номеру телефона или через Telegram
• Уведомления в приложении и в Telegram
```

## Ikki tilli to'liq tavsif

O'zbek tili ro'yxatda bo'lmasa, asosiy (ruscha) tavsif o'rniga shuni qo'ying: yuqoridagi o'zbekcha matn,
`———` qatori va ruscha matn. Uzunligi taxminan 2500 belgi (chegara 4000).

## What's new (birinchi versiya)

```text
AVGO'ning birinchi versiyasi: servislarga navbat, ehtiyot qismlar va so'rovlar, AI yordamchi va biznes kabineti.
```

```text
Первая версия AVGO: запись в сервисы, запчасти и запросы, AI помощник и кабинет бизнеса.
```

## App access: tekshiruvchilar uchun kirish

Google tekshiruvchilari O'zbekiston raqamiga SMS ololmaydi, Google esa har doim ishlaydigan kirishni talab
qiladi. Buning uchun serverda alohida test raqami bor: unga SMS ketmaydi, kodi doim bir xil.

1. Serverda `nano /opt/avgo/.env`: `REVIEW_PHONE` ga o'zingizning, boshqa hech kim ishlatmaydigan raqamni
   (masalan ikkinchi SIM karta), `REVIEW_CODE` ga tasodifiy 6 raqamni yozing (000000, 123456 kabilarni server
   qabul qilmaydi). Keyin `cd /opt/avgo && docker compose up -d`.
2. Ilovada shu raqam va kod bilan kirib ko'ring. Ismni `Google Play Review` deb yozing: shunda bu hisobdan
   navbat yoki buyurtma kelsa, servislar test ekanini biladi.
3. Play Console → App content → **App access** → *All or some functionality in my app is restricted* →
   *Add instructions*:
   - Instruction name: `Reviewer sign-in`
   - Username: test raqami, masalan `90 123 45 67`
   - Password: test kodi
   - Any other information required to access your app (inglizcha bo'lishi shart):

```text
AVGO is a marketplace for car services and auto parts in Uzbekistan. The interface is in Uzbek; Russian can be chosen in the "Kabinet" tab under "Til" (Language).
Signing in is needed for bookings, orders, part requests, the AI assistant and the business cabinet:
1. Open the "Kabinet" tab and tap "Kirish" (Sign in).
2. Enter the phone number given above (+998 is already shown).
3. Tap "Kod olish" (Get code). No SMS is sent to this test number: its code is always the password above.
4. Enter the code: it is checked as soon as six digits are typed. If a name is asked, enter any name or tap "O'tkazib yuborish" (Skip).
Account deletion: "Kabinet" tab, "Hisobni o'chirish" (Delete account), or https://avgo.uz/delete-account. Signing in again with the same number and code then creates a new account.
```

Tekshiruvdan keyin admin panelda test hisobidan kelgan navbat, buyurtma yoki yangi biznes bo'lsa, ularni bekor
qiling yoki rad eting.

## Data safety javoblari

Javoblar maxfiylik siyosatiga (https://avgo.uz/privacy) va koddagi haqiqiy ishga mos. Ilova yoki siyosat
o'zgarsa, bu shaklni ham yangilash kerak.

**Umumiy savollar**

| Savol | Javob |
|---|---|
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data collected by your app encrypted in transit? | Yes (hamma aloqa HTTPS orqali) |
| Account creation methods | Username and other authentication (telefon raqami va bir martalik kod) va OAuth (Telegram orqali kirish) |
| Delete account URL | https://avgo.uz/delete-account |
| Can users request that some data is deleted without deleting the account? | No (ixtiyoriy savol) |

**Data shared (uchinchi tomonga uzatish):** hamma turlar uchun **No**. Eskiz (SMS), Telegram va Anthropic
(AI) ma'lumotni AVGO nomidan, uning topshirig'i bo'yicha qayta ishlaydi: Google qoidasida bu "service
provider" va "sharing" hisoblanmaydi. Navbat yoki buyurtmada servisga ism va telefon ketishi ham "sharing"
emas: uni foydalanuvchining o'zi boshlaydi ("user-initiated action").

**Yig'iladigan ma'lumotlar** (hammasi uchun: Collected — Yes, Shared — No):

| Bo'lim → tur | Majburiymi | Maqsad (purpose) | Izoh |
|---|---|---|---|
| Location → Approximate location | Optional | App functionality | "Yaqin atrofda" qidiruvi |
| Location → Precise location | Optional | App functionality | Biznesni xaritaga qo'yish (aniq joylashuv) |
| Personal info → Name | Optional | App functionality, Account management | |
| Personal info → Phone number | Required | App functionality, Account management, Fraud prevention, security, and compliance | Kirish SMS kodi va cheklovlar |
| Personal info → Address | Optional | App functionality | Yetkazib berish va biznes manzili |
| Personal info → User IDs | Optional | App functionality, Account management | Telegram ID va foydalanuvchi nomi |
| Financial info → Purchase history | Optional | App functionality | Ehtiyot qism buyurtmalari |
| Messages → Other in-app messages | Optional | App functionality | AI yordamchiga yozilgan xabarlar. *Processed ephemerally:* Yes (serverda saqlanmaydi) |
| Photos and videos → Photos | Optional | App functionality | E'lon, so'rov, biznes rasmlari, AI orqali aniqlash |
| App activity → In-app search history | Optional | App functionality | Qidiruv so'rovlari. *Processed ephemerally:* Yes (saqlanmaydi) |
| App activity → Other user-generated content | Optional | App functionality | Avtomobillar, sharhlar, izohlar, so'rovlar, e'lonlar |

Belgilanmaydigan turlar: Email, Health, Contacts, Calendar, Audio, Files, Web browsing, Crash logs,
Diagnostics, Device or other IDs. Ilovada reklama, analitika va crash-report vositalari yo'q.

## Boshqa App content shakllari

| Shakl | Javob |
|---|---|
| Ads | No |
| Content rating (IARC) | Kategoriya: All other app types. Zo'ravonlik, kattalar uchun mavzu, qimor, giyohvand moddalar — hammasi No. "Users can interact or exchange content" — **Yes** (sharhlar, so'rovlar, e'lonlar). "Shares user location with other users" — No. "Digital purchases" — No. |
| Target audience | 18 and over. Appeals to children — No. |
| News app | No |
| Government app | No |
| Financial features | My app doesn't provide any financial features |
| Health | No health features |
| Advertising ID | No (ilova reklama identifikatoridan foydalanmaydi) |

## Android ruxsatlari

Ilova faqat shularni so'raydi: joylashuv (faqat ilova ochiq paytda) va kamera; galereya ruxsati faqat Android 12
va undan eskilarida so'raladi. Fondagi joylashuv, mikrofon, SMS, kontaktlar va boshqa ilovalar ustida chiqish
ruxsatlari yo'q (oxirgisi `app.json` da `blockedPermissions` bilan o'chirilgan), shuning uchun Play Console'da
qo'shimcha ruxsat deklaratsiyalari kerak bo'lmaydi.
