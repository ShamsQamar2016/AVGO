import { latinToCyrillic, type Lang } from '@avgo/shared';

/** Local date of the current text; shown on the page. Change it with every edit of the policy. */
export const PRIVACY_UPDATED = '2026-12-14';

export interface PolicySection {
  title: string;
  paragraphs?: string[];
  items?: string[];
}

type Text = { uz: PolicySection[]; ru: PolicySection[] };

/**
 * The privacy policy. Uzbek Cyrillic is transliterated from the Latin text; names that must
 * stay Latin are listed in the transliterator. `{site}` is the site's public origin.
 */
const TEXT: Text = {
  uz: [
    {
      title: 'Umumiy qoidalar',
      paragraphs: [
        "Ushbu siyosat AVGO xizmati — {site} sayti, AVGO mobil ilovasi va Telegram'dagi AVGO Mini App (keyingi o'rinlarda — «Xizmat») foydalanuvchilarining shaxsiy ma'lumotlari qanday yig'ilishi, ishlatilishi va himoya qilinishini tushuntiradi.",
        "Ma'lumotlar O'zbekiston Respublikasining «Shaxsga doir ma'lumotlar to'g'risida»gi Qonuniga muvofiq qayta ishlanadi.",
        "Hisobga kirib, siz ma'lumotlaringiz shu siyosatda yozilgan tartibda qayta ishlanishiga rozilik bildirasiz. Rozilikni istalgan vaqtda hisobingizni o'chirib qaytarib olishingiz mumkin.",
      ],
    },
    {
      title: "Qanday ma'lumotlarni yig'amiz",
      items: [
        'Telefon raqamingiz — hisobga kirish uchun: unga SMS orqali tasdiqlash kodi yuboriladi.',
        'Ismingiz — agar kiritsangiz.',
        "Telegram ma'lumotlari — Telegram orqali kirsangiz yoki uni bog'lasangiz: Telegram ID, foydalanuvchi nomi, ismingiz va Telegram tili.",
        "Avtomobillaringiz — siz qo'shgan marka, model va yil.",
        "Xizmatdan foydalanishda paydo bo'ladigan ma'lumotlar: buyurtmalar (yetkazib berish manzili bilan), navbatlar, ehtiyot qism so'rovlari, takliflar, sharhlar va izohlar.",
        "Rasmlar — e'lon, so'rov, biznes sahifasi uchun yoki AI orqali aniqlash uchun yuklagan rasmlaringiz.",
        "Biznes ma'lumotlari — biznes qo'shsangiz: nomi, telefoni, Telegram manzili, manzili, xaritadagi joylashuvi, ish vaqti, xizmatlari, narxlari, e'lonlari va rasmlari. Bular hammaga ochiq ko'rsatiladi.",
        "Joylashuvingiz — faqat ruxsat bersangiz, yaqin atrofdagi servislarni topish uchun. U bazada saqlanmaydi: faqat qidiruv paytida masofani hisoblashga ishlatiladi va texnik jurnallarda qisqa muddat qolishi mumkin.",
        "AI yordamchiga yozgan xabarlaringiz va yuborgan rasmlaringiz. Suhbat tarixi faqat qurilmangizda saqlanadi; serverda suhbat matni saqlanmaydi, faqat so'rovlar soni hisobga olinadi.",
        "Texnik ma'lumotlar — IP manzil, brauzer yoki qurilma turi, so'rov vaqti: xavfsizlik va xatolarni tuzatish uchun server jurnallarida.",
        'Qurilmangizda faqat zarur texnik yozuvlar saqlanadi: til tanlovi va kirish sessiyasi. Reklama va kuzatuv vositalari ishlatilmaydi.',
      ],
    },
    {
      title: "Ma'lumotlardan nima uchun foydalanamiz",
      items: [
        'Hisobingizni yaratish va kirishni tasdiqlash.',
        "Sizni servislar va sotuvchilar bilan bog'lash: navbat, buyurtma, so'rov va takliflarni yetkazish.",
        "Bildirishnomalar yuborish: ilovada va, Telegram bog'langan bo'lsa, Telegram orqali.",
        "AI yordamchi orqali javob, qidiruv natijasi va e'lon qoralamasini tayyorlash.",
        "Firibgarlik va qoidabuzarliklarning oldini olish, Xizmat xavfsizligini ta'minlash.",
        "Xizmatni yaxshilash uchun umumiy, shaxsga bog'lanmagan statistika.",
        "Ma'lumotlaringiz reklama uchun ishlatilmaydi va hech kimga sotilmaydi.",
      ],
    },
    {
      title: "Ma'lumotlar kimga ko'rinadi va kimga uzatiladi",
      items: [
        "Biznesga: navbat yoki buyurtma qilganingizda o'sha servis yoki sotuvchi ismingiz, telefon raqamingiz, izohingiz, avtomobilingiz va (yetkazib berishda) manzilingizni ko'radi.",
        "Hammaga: ehtiyot qism so'rovingiz (rasmlari va izohi bilan) va ismingiz. Telefon raqamingiz yashirin bo'ladi va faqat taklifini qabul qilgan sotuvchiga to'liq ko'rinadi. Sharhlaringiz ismingiz bilan biznes sahifasida ko'rinadi.",
        "Render (AQSh) — Xizmatning serverlari va ma'lumotlar bazasi Render kompaniyasining Germaniyadagi (Frankfurt) ma'lumotlar markazida joylashgan. Render ma'lumotlarni faqat ularni saqlash va Xizmatni ishlatish uchun qayta ishlaydi.",
        "Eskiz (O'zbekiston) — tasdiqlash kodini SMS orqali yuborish uchun telefon raqamingiz.",
        "Telegram — Telegram'dan foydalansangiz: kirishni tasdiqlash va bildirishnomalar.",
        "Anthropic (AQSh) — AI yordamchi uchun: siz yozgan matn va yuborgan rasmlar javob tayyorlash uchun Anthropic kompaniyasining Claude xizmatiga uzatiladi. Servis egasi AI yordamchidan foydalansa, unga o'z navbatlari (vaqt, xizmat, avtomobil va mijoz izohi) ham uzatiladi. Profildagi ismlar, telefon raqamlari va aniq joylashuv yuborilmaydi. Anthropic bu ma'lumotlarni o'z modellarini o'qitishda ishlatmaydi. AI suhbatida shaxsiy ma'lumotlaringizni yozmasligingizni so'raymiz.",
        "OpenStreetMap — saytdagi xarita tasvirlari OpenStreetMap serverlaridan yuklanadi va ular IP manzilingizni ko'radi.",
        'Davlat organlari — faqat qonunda belgilangan hollarda va tartibda.',
      ],
    },
    {
      title: 'Saqlash joyi va muddati',
      items: [
        "Ma'lumotlar Render kompaniyasining Germaniyadagi (Frankfurt) serverlarida saqlanadi. Xizmat O'zbekistondagi serverga ko'chirilsa, bu bo'lim yangilanadi.",
        "Ma'lumotlar hisobingiz bor ekan saqlanadi. Hisobni o'chirsangiz, ular darhol o'chiriladi, zaxira nusxalardan esa 30 kun ichida o'chib ketadi.",
        "Tasdiqlash kodlari bir necha daqiqada eskiradi va ochiq holda saqlanmaydi. Kod so'ralgan raqam va vaqt SMS cheklovlari uchun 2 kun saqlanadi, so'ng o'chiriladi.",
        "Texnik jurnallar cheklangan hajmda saqlanadi va avtomatik o'chirib boriladi.",
      ],
    },
    {
      title: 'Xavfsizlik',
      items: [
        'Xizmat bilan aloqa HTTPS orqali shifrlanadi.',
        'Parol ishlatilmaydi: kirish bir martalik SMS kodi yoki Telegram orqali tasdiqlanadi.',
        "Ma'lumotlarga faqat Xizmatni yuritadigan vakolatli xodimlar kira oladi.",
      ],
    },
    {
      title: 'Huquqlaringiz',
      items: [
        "Ma'lumotlaringizni ko'rish va tuzatish — «Kabinet» bo'limida.",
        "Joylashuv, kamera va galereyaga ruxsatni istalgan vaqtda qurilma sozlamalarida o'chirish.",
        "Hisobingizni va barcha ma'lumotlaringizni o'chirish — «Kabinet» → «Hisobni o'chirish» yoki {site}/delete-account sahifasida.",
        "Ma'lumotlaringiz qanday ishlatilayotganini so'rash yoki shikoyat qilish — quyidagi aloqa orqali, shuningdek shaxsga doir ma'lumotlar sohasidagi vakolatli davlat organiga.",
      ],
    },
    {
      title: 'Yosh chegarasi',
      paragraphs: [
        "Xizmat 18 yoshga to'lgan foydalanuvchilar uchun mo'ljallangan. Voyaga yetmagan shaxsning ma'lumotlari bizga kelib qolganini bilsangiz, biz bilan bog'laning — ularni o'chiramiz.",
      ],
    },
    {
      title: "O'zgarishlar",
      paragraphs: [
        "Siyosat yangilanishi mumkin. Muhim o'zgarishlar haqida Xizmat orqali xabar beramiz; oxirgi yangilanish sanasi sahifa boshida ko'rsatiladi.",
      ],
    },
  ],
  ru: [
    {
      title: 'Общие положения',
      paragraphs: [
        'Эта политика объясняет, как сервис AVGO — сайт {site}, мобильное приложение AVGO и AVGO Mini App в Telegram (далее — «Сервис») — собирает, использует и защищает персональные данные пользователей.',
        'Данные обрабатываются в соответствии с Законом Республики Узбекистан «О персональных данных».',
        'Входя в аккаунт, вы соглашаетесь на обработку данных в порядке, описанном в этой политике. Согласие можно отозвать в любой момент, удалив аккаунт.',
      ],
    },
    {
      title: 'Какие данные мы собираем',
      items: [
        'Номер телефона — для входа: на него приходит SMS с кодом подтверждения.',
        'Имя — если вы его укажете.',
        'Данные Telegram — если вы входите через Telegram или привязываете его: Telegram ID, имя пользователя, имя и язык Telegram.',
        'Ваши автомобили — марка, модель и год, которые вы добавили.',
        'Данные, которые появляются при пользовании Сервисом: заказы (с адресом доставки), записи, запросы на запчасти, предложения, отзывы и комментарии.',
        'Фотографии — которые вы загружаете для объявлений, запросов, страницы бизнеса или распознавания с помощью AI.',
        'Данные бизнеса — если вы добавляете бизнес: название, телефон, Telegram, адрес, точка на карте, часы работы, услуги, цены, объявления и фотографии. Они показываются всем.',
        'Местоположение — только с вашего разрешения, чтобы найти сервисы поблизости. Оно не сохраняется в базе: используется только для расчёта расстояния во время поиска и может ненадолго остаться в технических журналах.',
        'Сообщения и фотографии, которые вы отправляете AI помощнику. История диалога хранится только на вашем устройстве; на сервере текст диалога не сохраняется, учитывается только число запросов.',
        'Технические данные — IP-адрес, тип браузера или устройства, время запроса: в журналах сервера для безопасности и исправления ошибок.',
        'На вашем устройстве хранятся только необходимые технические записи: выбранный язык и сессия входа. Рекламные и следящие инструменты не используются.',
      ],
    },
    {
      title: 'Зачем мы используем данные',
      items: [
        'Чтобы создать аккаунт и подтвердить вход.',
        'Чтобы связать вас с сервисами и продавцами: передать записи, заказы, запросы и предложения.',
        'Чтобы отправлять уведомления: в приложении и, если привязан Telegram, через Telegram.',
        'Чтобы AI помощник готовил ответы, результаты поиска и черновики объявлений.',
        'Чтобы предотвращать мошенничество и нарушения и обеспечивать безопасность Сервиса.',
        'Для общей, обезличенной статистики, чтобы улучшать Сервис.',
        'Ваши данные не используются для рекламы и никому не продаются.',
      ],
    },
    {
      title: 'Кто видит данные и кому они передаются',
      items: [
        'Бизнесу: когда вы записываетесь или делаете заказ, этот сервис или продавец видит ваше имя, номер телефона, комментарий, автомобиль и (при доставке) адрес.',
        'Всем: ваш запрос на запчасть (с фотографиями и описанием) и имя. Номер телефона скрыт и полностью виден только продавцу, чьё предложение вы приняли. Ваши отзывы видны на странице бизнеса вместе с именем.',
        'Render (США) — серверы и база данных Сервиса размещены в дата-центре компании Render в Германии (Франкфурт). Render обрабатывает данные только для их хранения и работы Сервиса.',
        'Eskiz (Узбекистан) — номер телефона, чтобы отправить код подтверждения по SMS.',
        'Telegram — если вы пользуетесь Telegram: подтверждение входа и уведомления.',
        'Anthropic (США) — для AI помощника: ваш текст и фотографии передаются сервису Claude компании Anthropic, чтобы подготовить ответ. Когда AI помощником пользуется владелец сервиса, ему также передаются его записи (время, услуга, автомобиль и комментарий клиента). Имена и номера телефонов из профилей и точное местоположение не передаются. Anthropic не использует эти данные для обучения своих моделей. Просим не писать в диалоге с AI свои персональные данные.',
        'OpenStreetMap — изображения карты на сайте загружаются с серверов OpenStreetMap, и они видят ваш IP-адрес.',
        'Государственные органы — только в случаях и порядке, установленных законом.',
      ],
    },
    {
      title: 'Где и сколько хранятся данные',
      items: [
        'Данные хранятся на серверах компании Render в Германии (Франкфурт). Если Сервис переедет на сервер в Узбекистане, этот раздел будет обновлён.',
        'Данные хранятся, пока существует ваш аккаунт. Если вы удалите аккаунт, они удаляются сразу, а из резервных копий — в течение 30 дней.',
        'Коды подтверждения устаревают за несколько минут и не хранятся в открытом виде. Номер и время запроса кода хранятся 2 дня для ограничения числа SMS, затем удаляются.',
        'Технические журналы хранятся в ограниченном объёме и удаляются автоматически.',
      ],
    },
    {
      title: 'Безопасность',
      items: [
        'Соединение с Сервисом шифруется по HTTPS.',
        'Паролей нет: вход подтверждается одноразовым SMS-кодом или через Telegram.',
        'Доступ к данным есть только у уполномоченных сотрудников, которые ведут Сервис.',
      ],
    },
    {
      title: 'Ваши права',
      items: [
        'Просматривать и исправлять свои данные — в разделе «Кабинет».',
        'В любой момент отключить доступ к местоположению, камере и галерее в настройках устройства.',
        'Удалить аккаунт и все данные — «Кабинет» → «Удалить аккаунт» или на странице {site}/delete-account.',
        'Узнать, как используются ваши данные, или подать жалобу — по контактам ниже, а также в уполномоченный государственный орган в сфере персональных данных.',
      ],
    },
    {
      title: 'Возрастное ограничение',
      paragraphs: [
        'Сервис предназначен для пользователей старше 18 лет. Если вы узнали, что к нам попали данные несовершеннолетнего, свяжитесь с нами — мы их удалим.',
      ],
    },
    {
      title: 'Изменения',
      paragraphs: [
        'Политика может обновляться. О существенных изменениях мы сообщим через Сервис; дата последнего обновления указана в начале страницы.',
      ],
    },
  ],
};

export function privacyPolicy(lang: Lang, site: string): PolicySection[] {
  const fill = (text: string) => text.split('{site}').join(site);
  const sections = TEXT[lang === 'ru' ? 'ru' : 'uz'];
  const write = lang === 'uz-Cyrl' ? (text: string) => latinToCyrillic(fill(text)) : fill;
  return sections.map((s) => ({
    title: write(s.title),
    paragraphs: s.paragraphs?.map(write),
    items: s.items?.map(write),
  }));
}
