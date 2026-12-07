/**
 * Car makes and models common in Uzbekistan. Aliases are phonetic Latin spellings and
 * Cyrillic forms; detection compares them after normalizeForSearch.
 */
export interface CarModel {
  slug: string;
  name: string;
  aliases: string[];
}

export interface CarMake {
  slug: string;
  name: string;
  aliases: string[];
  /** Shown first in pickers. */
  popular?: boolean;
  models: CarModel[];
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const m = (name: string, aliases: string[] = []): CarModel => ({ slug: slugify(name), name, aliases });

export const CAR_MAKES: readonly CarMake[] = [
  {
    slug: 'chevrolet',
    name: 'Chevrolet',
    aliases: ['shevrole', 'шевроле', 'chevy', 'шеви'],
    popular: true,
    models: [
      m('Cobalt', ['kobalt', 'кобальт', 'кобалт']),
      m('Nexia 3', ['neksiya 3', 'нексия 3', 'nexia3', 'neksiya3']),
      m('Gentra', ['jentra', 'джентра', 'жентра', 'гентра']),
      m('Lacetti', ['lachetti', 'лачетти', 'лачети', 'lasetti', 'ласетти']),
      m('Spark', ['спарк']),
      m('Matiz', ['матиз']),
      m('Damas', ['дамас']),
      m('Labo', ['лабо']),
      m('Malibu', ['малибу']),
      m('Malibu 2', ['малибу 2', 'malibu2']),
      m('Captiva', ['kaptiva', 'каптива']),
      m('Tracker', ['treker', 'трекер']),
      m('Tracker 2', ['treker 2', 'трекер 2']),
      m('Onix', ['oniks', 'оникс']),
      m('Equinox', ['ekvinoks', 'эквинокс']),
      m('Tahoe', ['taho', 'тахо']),
      m('Traverse', ['travers', 'траверс']),
      m('Orlando', ['орландо']),
      m('Epica', ['epika', 'эпика']),
      m('Monza', ['монза']),
      m('Trailblazer', ['treylbleyzer', 'трейлблейзер']),
      m('Cruze', ['kruz', 'круз']),
    ],
  },
  {
    slug: 'daewoo',
    name: 'Daewoo',
    aliases: ['deu', 'деу', 'daevoo', 'дэу'],
    popular: true,
    models: [
      m('Nexia', ['neksiya', 'нексия', 'neksia', 'nexia 1', 'neksiya 1']),
      m('Nexia 2', ['neksiya 2', 'нексия 2', 'nexia2']),
      m('Matiz', ['матиз']),
      m('Tico', ['tiko', 'тико']),
      m('Damas', ['дамас']),
      m('Lacetti', ['lachetti', 'лачетти']),
      m('Gentra', ['jentra', 'джентра']),
    ],
  },
  {
    slug: 'ravon',
    name: 'Ravon',
    aliases: ['равон'],
    models: [m('R2', ['р2']), m('R3', ['р3', 'nexia r3']), m('R4', ['р4']), m('Gentra', ['jentra', 'джентра'])],
  },
  {
    slug: 'byd',
    name: 'BYD',
    aliases: ['бид', 'бyd', 'bid', 'би вай ди'],
    popular: true,
    models: [
      m('Song Plus', ['song plyus', 'сонг плюс', 'song+']),
      m('Song Pro', ['сонг про']),
      m('Chazor', ['chazor', 'чазор']),
      m('Han', ['хан']),
      m('Seagull', ['sigal', 'сигал']),
      m('Yuan Plus', ['юань плюс', 'yuan+', 'atto 3']),
      m('Tang', ['танг']),
      m('Destroyer 05', ['destroyer', 'дестроер']),
      m('Qin Plus', ['цин плюс', 'chin plus']),
      m('Seal', ['сил']),
      m('Dolphin', ['dolfin', 'дельфин']),
    ],
  },
  {
    slug: 'kia',
    name: 'Kia',
    aliases: ['киа', 'kiya'],
    popular: true,
    models: [
      m('K5', ['к5']),
      m('Sportage', ['sportej', 'спортейдж', 'спортаж']),
      m('Seltos', ['селтос']),
      m('Sonet', ['сонет']),
      m('Carnival', ['karnaval', 'карнивал']),
      m('K8', ['к8']),
      m('Sorento', ['соренто']),
      m('Rio', ['рио']),
      m('Cerato', ['serato', 'серато', 'черато']),
      m('Optima', ['оптима']),
    ],
  },
  {
    slug: 'hyundai',
    name: 'Hyundai',
    aliases: ['xyundai', 'хендай', 'хундай', 'хёндэ', 'hundai', 'xundai'],
    popular: true,
    models: [
      m('Elantra', ['элантра']),
      m('Sonata', ['соната']),
      m('Tucson', ['tuson', 'туссан', 'туксон']),
      m('Santa Fe', ['santafe', 'санта фе']),
      m('Accent', ['aksent', 'акцент']),
      m('Creta', ['kreta', 'крета']),
      m('Palisade', ['palisad', 'палисад']),
      m('Staria', ['стария']),
      m('Solaris', ['солярис', 'solyaris']),
    ],
  },
  {
    slug: 'chery',
    name: 'Chery',
    aliases: ['cheri', 'чери'],
    models: [
      m('Tiggo 2 Pro', ['тигго 2']),
      m('Tiggo 4 Pro', ['тигго 4']),
      m('Tiggo 7 Pro', ['тигго 7']),
      m('Tiggo 8 Pro', ['тигго 8']),
      m('Arrizo 6 Pro', ['arrizo', 'арризо']),
    ],
  },
  {
    slug: 'haval',
    name: 'Haval',
    aliases: ['xaval', 'хавал', 'хавейл'],
    models: [m('Jolion', ['джолион', 'jolyon']), m('H6', ['х6']), m('Dargo', ['дарго']), m('M6', ['м6']), m('F7', ['ф7'])],
  },
  {
    slug: 'geely',
    name: 'Geely',
    aliases: ['jili', 'джили', 'жили'],
    models: [
      m('Coolray', ['kulrey', 'кулрей']),
      m('Monjaro', ['monjaro', 'монжаро', 'монджаро']),
      m('Atlas', ['атлас']),
      m('Emgrand', ['эмгранд']),
      m('Tugella', ['тугелла']),
    ],
  },
  {
    slug: 'changan',
    name: 'Changan',
    aliases: ['чанган', 'changan'],
    models: [
      m('CS35 Plus', ['cs35']),
      m('CS55 Plus', ['cs55']),
      m('UNI-K', ['uni k', 'юни к']),
      m('UNI-T', ['uni t', 'юни т']),
      m('UNI-V', ['uni v', 'юни в']),
      m('Eado Plus', ['eado', 'идо']),
      m('Alsvin', ['алсвин']),
    ],
  },
  {
    slug: 'jetour',
    name: 'Jetour',
    aliases: ['djetur', 'джетур', 'jetur'],
    models: [m('Dashing', ['дашинг']), m('X70 Plus', ['x70']), m('X90 Plus', ['x90']), m('T2', ['т2'])],
  },
  {
    slug: 'lada',
    name: 'Lada',
    aliases: ['лада', 'vaz', 'ваз', 'jiguli', 'жигули'],
    popular: true,
    models: [
      m('Vesta', ['веста']),
      m('Granta', ['гранта']),
      m('Largus', ['ларгус']),
      m('Niva', ['нива']),
      m('Niva Travel', ['нива тревел']),
      m('XRAY', ['iksrey', 'икс рей']),
      m('Priora', ['приора']),
      m('2107', ['семёрка', 'semyorka']),
    ],
  },
  {
    slug: 'toyota',
    name: 'Toyota',
    aliases: ['тойота', 'toyota'],
    popular: true,
    models: [
      m('Camry', ['kamri', 'камри']),
      m('Corolla', ['korolla', 'королла']),
      m('RAV4', ['rav 4', 'рав4', 'рав 4']),
      m('Land Cruiser', ['lend kruzer', 'ленд крузер', 'крузак']),
      m('Land Cruiser Prado', ['prado', 'прадо']),
      m('Hilux', ['xayluks', 'хайлюкс']),
      m('Highlander', ['xaylender', 'хайлендер']),
    ],
  },
  {
    slug: 'mercedes-benz',
    name: 'Mercedes-Benz',
    aliases: ['mersedes', 'мерседес', 'мерс', 'mers', 'benz'],
    models: [
      m('C-Class', ['c klass', 'с класс']),
      m('E-Class', ['e klass', 'е класс']),
      m('S-Class', ['s klass', 'с-класс']),
      m('GLC', []),
      m('GLE', []),
      m('Sprinter', ['спринтер']),
    ],
  },
  {
    slug: 'bmw',
    name: 'BMW',
    aliases: ['бмв', 'bemve'],
    models: [m('3 Series'), m('5 Series'), m('7 Series'), m('X3', ['х3']), m('X5', ['х5']), m('X7', ['х7'])],
  },
  {
    slug: 'lexus',
    name: 'Lexus',
    aliases: ['лексус', 'leksus'],
    models: [m('ES'), m('RX'), m('LX'), m('GX'), m('NX')],
  },
  {
    slug: 'volkswagen',
    name: 'Volkswagen',
    aliases: ['folksvagen', 'фольксваген', 'vw'],
    models: [m('Polo', ['поло']), m('Jetta', ['джетта']), m('Passat', ['пассат']), m('Tiguan', ['тигуан']), m('ID.4', ['id4']), m('ID.6', ['id6'])],
  },
  {
    slug: 'nissan',
    name: 'Nissan',
    aliases: ['ниссан', 'nisan'],
    models: [m('Almera', ['альмера']), m('X-Trail', ['ikstreyl', 'икстрейл']), m('Qashqai', ['кашкай']), m('Patrol', ['патрол'])],
  },
  {
    slug: 'mitsubishi',
    name: 'Mitsubishi',
    aliases: ['мицубиси', 'мицубиши', 'mitsubisi'],
    models: [m('Lancer', ['лансер']), m('Outlander', ['аутлендер']), m('Pajero', ['паджеро'])],
  },
  {
    slug: 'li-auto',
    name: 'Li Auto',
    aliases: ['li', 'ли авто', 'lixiang', 'li xiang'],
    models: [m('L6'), m('L7'), m('L9')],
  },
  {
    slug: 'zeekr',
    name: 'Zeekr',
    aliases: ['зикр', 'zikr'],
    models: [m('001'), m('7X'), m('009')],
  },
  {
    slug: 'tesla',
    name: 'Tesla',
    aliases: ['тесла'],
    models: [m('Model 3', ['модель 3']), m('Model Y', ['модель y', 'model u'])],
  },
  {
    slug: 'leapmotor',
    name: 'Leapmotor',
    aliases: ['липмотор'],
    models: [m('C10'), m('C11')],
  },
  {
    slug: 'hongqi',
    name: 'Hongqi',
    aliases: ['хунцы', 'хончи', 'hongchi'],
    models: [m('H5'), m('HS5'), m('E-HS9')],
  },
  {
    slug: 'tank',
    name: 'Tank',
    aliases: ['танк'],
    models: [m('300'), m('500')],
  },
  {
    slug: 'kaiyi',
    name: 'Kaiyi',
    aliases: ['кайи', 'kayi'],
    models: [m('X3 Pro'), m('E5')],
  },
  {
    slug: 'jac',
    name: 'JAC',
    aliases: ['джак', 'jak'],
    models: [m('J7'), m('JS4'), m('T8')],
  },
  {
    slug: 'isuzu',
    name: 'Isuzu',
    aliases: ['исузу'],
    models: [m('NPR'), m('NQR'), m('D-Max')],
  },
  {
    slug: 'other',
    name: 'Boshqa / Другое',
    aliases: [],
    models: [],
  },
];

export function findMake(slug: string | null | undefined): CarMake | undefined {
  return slug ? CAR_MAKES.find((mk) => mk.slug === slug) : undefined;
}

export function findModel(makeSlug: string | null | undefined, modelSlug: string | null | undefined): CarModel | undefined {
  if (!modelSlug) return undefined;
  return findMake(makeSlug)?.models.find((md) => md.slug === modelSlug);
}

/** "Chevrolet Cobalt 2021" from slugs; falls back gracefully when the slugs are unknown. */
export function carLabel(makeSlug?: string | null, modelSlug?: string | null, year?: number | null): string {
  const make = findMake(makeSlug);
  const model = findModel(makeSlug, modelSlug);
  return [make && make.slug !== 'other' ? make.name : undefined, model?.name ?? (modelSlug || undefined), year ?? undefined]
    .filter(Boolean)
    .join(' ');
}

export const CAR_YEAR_MIN = 1980;
export const CAR_YEAR_MAX = new Date().getFullYear() + 1;
