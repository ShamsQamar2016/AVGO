import type { Localized } from './localized';

export interface Category {
  slug: string;
  name: Localized;
  /** Icon key; each app maps it to its own icon component. */
  icon: string;
  /** Search keywords in any script; matched after normalizeForSearch. */
  keywords: string[];
}

export const PART_CATEGORIES: readonly Category[] = [
  {
    slug: 'engine',
    name: { uz: 'Dvigatel', ru: 'Двигатель' },
    icon: 'engine',
    keywords: ['dvigatel', 'двигатель', 'motor', 'мотор', 'porshen', 'поршень', 'klapan', 'клапан', 'remen', 'ремень', 'grm', 'грм', 'svecha', 'свеча', 'sham', 'прокладка', 'prokladka', 'tirsak', 'kolenval', 'коленвал', 'raspredval'],
  },
  {
    slug: 'brakes',
    name: { uz: 'Tormoz tizimi', ru: 'Тормозная система' },
    icon: 'brakes',
    keywords: ['tormoz', 'тормоз', 'kolodka', 'колодка', 'kolodk', 'колодк', 'support', 'суппорт', 'tormoz disk', 'тормозной диск', 'baraban', 'барабан'],
  },
  {
    slug: 'suspension',
    name: { uz: 'Yurish qismi (xodovoy)', ru: 'Подвеска (ходовая)' },
    icon: 'suspension',
    keywords: ['xodovoy', 'ходовая', 'ходовой', 'amortizator', 'амортизатор', 'rychag', 'рычаг', 'richag', 'sharovoy', 'шаровая', 'saylentblok', 'сайлентблок', 'stoyka', 'стойка', 'pruzhina', 'пружина', 'podshipnik', 'подшипник', 'stupitsa', 'ступица', 'granata', 'граната'],
  },
  {
    slug: 'steering',
    name: { uz: 'Rul boshqaruvi', ru: 'Рулевое управление' },
    icon: 'steering',
    keywords: ['rul', 'руль', 'рулевая', 'rulevoy', 'reyka', 'рейка', 'nakonechnik', 'наконечник', 'tyaga', 'тяга', 'gidrouchun', 'гидроусилитель', 'gur', 'гур'],
  },
  {
    slug: 'transmission',
    name: { uz: 'Uzatmalar qutisi (KPP)', ru: 'Трансмиссия (КПП)' },
    icon: 'transmission',
    keywords: ['kpp', 'кпп', 'karobka', 'коробка', 'stseplenie', 'сцепление', 'scheplenie', 'debriyaj', 'avtomat', 'автомат', 'variator', 'вариатор', 'privod', 'привод', 'shrus', 'шрус'],
  },
  {
    slug: 'electrical',
    name: { uz: 'Elektrika', ru: 'Электрика' },
    icon: 'electrical',
    keywords: ['elektr', 'электр', 'generator', 'генератор', 'starter', 'стартер', 'datchik', 'датчик', 'sim', 'провод', 'provod', 'rele', 'реле', 'predoxranitel', 'предохранитель', 'blok', 'блок управления'],
  },
  {
    slug: 'lighting',
    name: { uz: 'Faralar va chiroqlar', ru: 'Фары и освещение' },
    icon: 'lighting',
    keywords: ['fara', 'фара', 'chiroq', 'chiroğ', 'fonar', 'фонарь', 'lampa', 'лампа', 'tumanga qarshi', 'противотуманка', 'stop', 'стоп', 'povorot', 'поворотник', 'led', 'ксенон', 'ksenon'],
  },
  {
    slug: 'body',
    name: { uz: 'Kuzov qismlari', ru: 'Кузовные детали' },
    icon: 'body',
    keywords: ['kuzov', 'кузов', 'bamper', 'бампер', 'kapot', 'капот', 'eshik', 'дверь', 'dver', 'krilo', 'крыло', 'qanot', 'reshetka', 'решётка', 'решетка', 'bagajnik', 'багажник', 'porog', 'порог'],
  },
  {
    slug: 'interior',
    name: { uz: 'Salon', ru: 'Салон' },
    icon: 'interior',
    keywords: ['salon', 'салон', "o'rindiq", 'сиденье', 'sidenye', 'chexol', 'чехол', 'gilam', 'коврик', 'kovrik', 'torpeda', 'торпеда', 'panel', 'панель', 'magnitola', 'магнитола'],
  },
  {
    slug: 'filters',
    name: { uz: 'Filtrlar', ru: 'Фильтры' },
    icon: 'filters',
    keywords: ['filtr', 'фильтр', 'filter', 'moy filtri', 'масляный фильтр', 'havo filtri', 'воздушный фильтр', 'salon filtri', 'салонный фильтр'],
  },
  {
    slug: 'oils',
    name: { uz: 'Moylar va suyuqliklar', ru: 'Масла и жидкости' },
    icon: 'oils',
    keywords: ['moy', 'масло', 'maslo', 'antifriz', 'антифриз', 'tosol', 'тосол', 'tormoz suyuqligi', 'тормозная жидкость', 'suyuqlik', 'жидкость', 'yog'],
  },
  {
    slug: 'cooling',
    name: { uz: 'Sovutish tizimi', ru: 'Система охлаждения' },
    icon: 'cooling',
    keywords: ['radiator', 'радиатор', 'pompa', 'помпа', 'termostat', 'термостат', 'ventilyator', 'вентилятор', 'sovutish', 'охлаждение', 'patrubok', 'патрубок'],
  },
  {
    slug: 'exhaust',
    name: { uz: 'Chiqarish tizimi', ru: 'Выхлопная система' },
    icon: 'exhaust',
    keywords: ['glushitel', 'глушитель', 'katalizator', 'катализатор', 'vixlop', 'выхлоп', 'gofra', 'гофра', 'rezonator', 'резонатор'],
  },
  {
    slug: 'fuel',
    name: { uz: "Yoqilg'i tizimi", ru: 'Топливная система' },
    icon: 'fuel',
    keywords: ['benzonasos', 'бензонасос', 'forsunka', 'форсунка', 'injektor', 'инжектор', 'drossel', 'дроссель', 'yoqilgi', 'топливный', 'toplivniy', 'bak', 'бак'],
  },
  {
    slug: 'gas-equipment',
    name: { uz: 'Gaz uskunalari (metan/propan)', ru: 'Газовое оборудование (метан/пропан)' },
    icon: 'gas',
    keywords: ['metan', 'метан', 'propan', 'пропан', 'gaz', 'газ', 'ballon', 'баллон', 'gbo', 'гбо', 'reduktor', 'редуктор'],
  },
  {
    slug: 'tires-wheels',
    name: { uz: 'Shina va disklar', ru: 'Шины и диски' },
    icon: 'tires',
    keywords: ['shina', 'шина', 'balon', 'pokrishka', 'покрышка', 'disk', 'диск', 'kolesa', 'колесо', 'gildirak', 'g\'ildirak', 'rezina', 'резина', 'r13', 'r14', 'r15', 'r16', 'r17', 'r18'],
  },
  {
    slug: 'battery',
    name: { uz: 'Akkumulyatorlar', ru: 'Аккумуляторы' },
    icon: 'battery',
    keywords: ['akkumulyator', 'аккумулятор', 'akb', 'акб', 'batareya', 'батарея'],
  },
  {
    slug: 'ac',
    name: { uz: 'Konditsioner', ru: 'Кондиционер' },
    icon: 'ac',
    keywords: ['konditsioner', 'кондиционер', 'kondisioner', 'freon', 'фреон', 'kompressor', 'компрессор', 'pech', 'печка', 'pechka', 'isitgich'],
  },
  {
    slug: 'glass-mirrors',
    name: { uz: "Oyna va ko'zgular", ru: 'Стёкла и зеркала' },
    icon: 'glass',
    keywords: ['oyna', 'стекло', 'steklo', 'lobovoy', 'лобовое', 'ko\'zgu', 'зеркало', 'zerkalo', 'dvornik', 'дворник', 'shchetka'],
  },
  {
    slug: 'accessories',
    name: { uz: 'Aksessuarlar', ru: 'Аксессуары' },
    icon: 'accessories',
    keywords: ['aksessuar', 'аксессуар', 'videoregistrator', 'видеорегистратор', 'signalizatsiya', 'сигнализация', 'zaryadka', 'зарядка', 'kamera', 'камера', 'parktronik', 'парктроник'],
  },
  {
    slug: 'other',
    name: { uz: 'Boshqa', ru: 'Другое' },
    icon: 'other',
    keywords: [],
  },
];

export const SERVICE_CATEGORIES: readonly Category[] = [
  {
    slug: 'diagnostics',
    name: { uz: 'Kompyuter diagnostika', ru: 'Компьютерная диагностика' },
    icon: 'diagnostics',
    keywords: ['diagnostika', 'диагностика', 'kompyuter', 'компьютер', 'skaner', 'сканер', 'chek', 'check', 'xato', 'ошибка'],
  },
  {
    slug: 'oil-change',
    name: { uz: 'Moy almashtirish', ru: 'Замена масла' },
    icon: 'oils',
    keywords: ['moy almashtirish', 'замена масла', 'moy', 'масло', 'maslo'],
  },
  {
    slug: 'tire-service',
    name: { uz: 'Shinomontaj', ru: 'Шиномонтаж' },
    icon: 'tires',
    keywords: ['shinomontaj', 'шиномонтаж', 'vulkanizatsiya', 'вулканизация', 'balansirovka', 'балансировка', 'shina', 'шина', 'balon', 'prokol', 'прокол'],
  },
  {
    slug: 'car-wash',
    name: { uz: 'Avtomoyka', ru: 'Автомойка' },
    icon: 'wash',
    keywords: ['moyka', 'мойка', 'avtomoyka', 'автомойка', 'yuvish', 'мыть', 'chistka', 'химчистка', 'ximchistka'],
  },
  {
    slug: 'electrician',
    name: { uz: 'Avtoelektrik', ru: 'Автоэлектрик' },
    icon: 'electrical',
    keywords: ['elektrik', 'электрик', 'avtoelektrik', 'автоэлектрик', 'provodka', 'проводка', 'generator', 'генератор', 'starter', 'стартер', 'signalizatsiya'],
  },
  {
    slug: 'engine-repair',
    name: { uz: "Dvigatel ta'miri", ru: 'Ремонт двигателя' },
    icon: 'engine',
    keywords: ['dvigatel', 'двигатель', 'motor', 'мотор', 'kapital', 'капитальный', 'kapremont', 'капремонт', 'motorist', 'моторист'],
  },
  {
    slug: 'transmission-repair',
    name: { uz: "KPP ta'miri", ru: 'Ремонт КПП' },
    icon: 'transmission',
    keywords: ['kpp', 'кпп', 'karobka', 'коробка', 'avtomat', 'автомат', 'variator', 'вариатор', 'stseplenie', 'сцепление'],
  },
  {
    slug: 'suspension-repair',
    name: { uz: "Xodovoy ta'miri", ru: 'Ремонт ходовой' },
    icon: 'suspension',
    keywords: ['xodovoy', 'ходовая', 'ходовой', 'amortizator', 'амортизатор', 'podveska', 'подвеска', 'stuk', 'стук', 'taqillayapti'],
  },
  {
    slug: 'brake-service',
    name: { uz: "Tormoz ta'miri", ru: 'Ремонт тормозов' },
    icon: 'brakes',
    keywords: ['tormoz', 'тормоз', 'kolodka', 'колодка', 'skrip', 'скрип', 'gijirlash', 'g\'ijirlayapti'],
  },
  {
    slug: 'alignment',
    name: { uz: 'Razval-sxojdeniye', ru: 'Развал-схождение' },
    icon: 'steering',
    keywords: ['razval', 'развал', 'sxojdeniye', 'схождение', 'rul', 'руль', 'tortyapti', 'тянет'],
  },
  {
    slug: 'body-paint',
    name: { uz: "Kuzov ta'miri va bo'yoq", ru: 'Кузовной ремонт и покраска' },
    icon: 'paint',
    keywords: ['kuzov', 'кузов', "bo'yoq", 'покраска', 'pokraska', 'kraska', 'жестянка', 'jestyanka', 'rixtovka', 'рихтовка', 'payvand', 'сварка', 'svarka', 'chizilgan', 'царапина'],
  },
  {
    slug: 'ac-service',
    name: { uz: 'Konditsioner xizmati', ru: 'Обслуживание кондиционера' },
    icon: 'ac',
    keywords: ['konditsioner', 'кондиционер', 'freon', 'фреон', 'zapravka', 'заправка'],
  },
  {
    slug: 'gas-equipment',
    name: { uz: "Gaz uskunasi o'rnatish", ru: 'Установка газового оборудования' },
    icon: 'gas',
    keywords: ['metan', 'метан', 'propan', 'пропан', 'gaz', 'газ', 'gbo', 'гбо', 'ballon', 'баллон', 'probirovka', 'опрессовка'],
  },
  {
    slug: 'tinting',
    name: { uz: 'Tonirovka', ru: 'Тонировка' },
    icon: 'glass',
    keywords: ['tonirovka', 'тонировка', 'tonirovat', 'plyonka', 'плёнка', 'пленка'],
  },
  {
    slug: 'detailing',
    name: { uz: 'Detailing va polirovka', ru: 'Детейлинг и полировка' },
    icon: 'sparkle',
    keywords: ['detailing', 'детейлинг', 'polirovka', 'полировка', 'keramika', 'керамика', 'ximchistka', 'химчистка'],
  },
  {
    slug: 'glass',
    name: { uz: 'Avtooyna', ru: 'Автостекло' },
    icon: 'glass',
    keywords: ['oyna', 'стекло', 'lobovoy', 'лобовое', 'treshchina', 'трещина'],
  },
  {
    slug: 'towing',
    name: { uz: 'Evakuator', ru: 'Эвакуатор' },
    icon: 'towing',
    keywords: ['evakuator', 'эвакуатор', 'buksir', 'буксир', 'tortib', 'yo\'lda qoldi'],
  },
  {
    slug: 'other',
    name: { uz: 'Boshqa xizmatlar', ru: 'Другие услуги' },
    icon: 'other',
    keywords: [],
  },
];

export const PART_CATEGORY_SLUGS = PART_CATEGORIES.map((c) => c.slug) as [string, ...string[]];
export const SERVICE_CATEGORY_SLUGS = SERVICE_CATEGORIES.map((c) => c.slug) as [string, ...string[]];

export function findPartCategory(slug: string | null | undefined): Category | undefined {
  return slug ? PART_CATEGORIES.find((c) => c.slug === slug) : undefined;
}

export function findServiceCategory(slug: string | null | undefined): Category | undefined {
  return slug ? SERVICE_CATEGORIES.find((c) => c.slug === slug) : undefined;
}

/** Service categories shown first on the home screen. */
export const POPULAR_SERVICE_SLUGS = [
  'oil-change',
  'tire-service',
  'diagnostics',
  'car-wash',
  'electrician',
  'suspension-repair',
  'gas-equipment',
  'body-paint',
] as const;
